"""Per-topic Agentic Tutor service grounded in uploaded chunks and quiz weaknesses."""

import asyncio
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.ace_models import (
    AceDocument,
    AceDocumentChunk,
    AceQuestionResponse,
    AceQuizAttempt,
    AceSubject,
    AceTopic,
    AceTopicDocumentSource,
    AceTopicMastery,
    AceTutorSession,
)
from backend.app.services.ace.gemini_client import generate_structured_json, generate_text


class TutorTurnAI(BaseModel):
    tutor_message: str
    question: str


class TutorEvaluationAI(BaseModel):
    is_correct: bool
    understanding_score: int = Field(ge=0, le=100)
    misconception: str = ""
    feedback: str
    next_tutor_message: str = ""
    next_question: str = ""


async def _gather_topic_context(db: AsyncSession, user_id: str, topic: AceTopic) -> str:
    chunks_res = await db.execute(
        select(AceDocumentChunk)
        .where(AceDocumentChunk.topic_id == topic.id, AceDocumentChunk.user_id == user_id)
        .order_by(AceDocumentChunk.chunk_index)
        .limit(10)
    )
    chunks = list(chunks_res.scalars().all())
    if not chunks:
        src_res = await db.execute(
            select(AceTopicDocumentSource.document_id)
            .where(AceTopicDocumentSource.topic_id == topic.id, AceTopicDocumentSource.user_id == user_id)
        )
        doc_ids = list({r[0] for r in src_res.all()})
        if doc_ids:
            chunks_res = await db.execute(
                select(AceDocumentChunk)
                .where(AceDocumentChunk.document_id.in_(doc_ids), AceDocumentChunk.user_id == user_id)
                .limit(8)
            )
            chunks = list(chunks_res.scalars().all())
    return "\n\n".join(c.content for c in chunks)[:10000]


async def get_tutor_topics_overview(db: AsyncSession, user_id: str) -> Dict[str, Any]:
    docs_res = await db.execute(select(AceDocument).where(AceDocument.user_id == user_id))
    docs = list(docs_res.scalars().all())
    chunks_res = await db.execute(select(AceDocumentChunk.id).where(AceDocumentChunk.user_id == user_id))
    chunk_count = len(chunks_res.all())

    topics_res = await db.execute(select(AceTopic).where(AceTopic.user_id == user_id).order_by(AceTopic.sort_order))
    topics = list(topics_res.scalars().all())
    subj_res = await db.execute(select(AceSubject).where(AceSubject.user_id == user_id))
    subj_map = {s.id: s.name for s in subj_res.scalars().all()}

    attempts_res = await db.execute(
        select(AceQuizAttempt).where(AceQuizAttempt.user_id == user_id).order_by(AceQuizAttempt.created_at.desc())
    )
    attempts_by_topic: Dict[str, AceQuizAttempt] = {}
    for a in attempts_res.scalars().all():
        if a.topic_id and a.topic_id not in attempts_by_topic:
            attempts_by_topic[a.topic_id] = a

    sessions_res = await db.execute(
        select(AceTutorSession).where(AceTutorSession.user_id == user_id).order_by(AceTutorSession.updated_at.desc())
    )
    sessions_by_topic: Dict[str, AceTutorSession] = {}
    for s in sessions_res.scalars().all():
        if s.topic_id not in sessions_by_topic:
            sessions_by_topic[s.topic_id] = s

    mastery_res = await db.execute(select(AceTopicMastery).where(AceTopicMastery.user_id == user_id))
    mastery_by_topic = {m.topic_id: m for m in mastery_res.scalars().all() if m.topic_id}

    topic_items = []
    for t in topics:
        att = attempts_by_topic.get(t.id)
        sess = sessions_by_topic.get(t.id)
        mast = mastery_by_topic.get(t.id)
        weak_concepts = (mast.weak_prerequisites if mast else []) or []
        topic_items.append({
            "topic_id": t.id,
            "topic_name": t.title,
            "subject_name": subj_map.get(t.subject_id, "General"),
            "description": t.description or "",
            "difficulty": t.difficulty or "medium",
            "key_concepts": t.key_concepts or [],
            "latest_attempt_id": att.id if att else None,
            "latest_quiz_score": att.score if att else None,
            "active_session_id": sess.id if sess else None,
            "tutor_status": sess.status if sess else None,
            "current_concept": sess.current_concept if sess else None,
            "weak_concepts": weak_concepts,
        })

    return {
        "shared_document_count": len(docs),
        "shared_chunk_count": chunk_count,
        "shared_documents": [{"id": d.id, "file_name": d.file_name, "subject": d.subject} for d in docs],
        "topics": topic_items,
    }


def _serialize_session(sess: AceTutorSession, topic: AceTopic, subj_name: str) -> Dict[str, Any]:
    return {
        "session_id": sess.id,
        "topic_id": sess.topic_id,
        "topic_name": topic.title,
        "subject_name": subj_name,
        "attempt_id": sess.attempt_id,
        "status": sess.status,
        "current_concept": sess.current_concept,
        "concept_queue": sess.concept_queue or [],
        "concept_progress": sess.concept_progress or {},
        "history": sess.history or [],
        "failed_questions": sess.failed_questions or [],
    }


async def get_topic_tutor_session(
    db: AsyncSession,
    user_id: str,
    topic_id: str,
    attempt_id: Optional[str] = None,
) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id)
    if not topic or topic.user_id != user_id:
        raise HTTPException(status_code=404, detail="Topic not found.")
    subj = await db.get(AceSubject, topic.subject_id)
    subj_name = subj.name if subj else "General"

    sess_res = await db.execute(
        select(AceTutorSession)
        .where(AceTutorSession.topic_id == topic_id, AceTutorSession.user_id == user_id)
        .order_by(AceTutorSession.updated_at.desc())
        .limit(1)
    )
    sess = sess_res.scalars().first()
    if sess:
        return _serialize_session(sess, topic, subj_name)

    # Return readiness preview
    failed_questions = []
    if attempt_id:
        resp_res = await db.execute(
            select(AceQuestionResponse).where(
                AceQuestionResponse.attempt_id == attempt_id,
                AceQuestionResponse.user_id == user_id,
                AceQuestionResponse.is_correct == False,
            )
        )
        for r in resp_res.scalars().all():
            failed_questions.append({
                "question": r.question_text,
                "concept": r.concept_tag or topic.title,
                "student_answer": r.user_answer,
                "correct_answer": r.correct_answer,
            })

    return {
        "session_id": None,
        "topic_id": topic.id,
        "topic_name": topic.title,
        "subject_name": subj_name,
        "status": "not_started",
        "key_concepts": topic.key_concepts or [],
        "failed_questions": failed_questions,
    }


async def start_topic_tutor(
    db: AsyncSession,
    user_id: str,
    topic_id: str,
    attempt_id: Optional[str] = None,
    force_new: bool = False,
    practice_all_concepts: bool = False,
) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id)
    if not topic or topic.user_id != user_id:
        raise HTTPException(status_code=404, detail="Topic not found.")
    subj = await db.get(AceSubject, topic.subject_id)
    subj_name = subj.name if subj else "General"

    if not force_new:
        existing_res = await db.execute(
            select(AceTutorSession)
            .where(AceTutorSession.topic_id == topic_id, AceTutorSession.user_id == user_id, AceTutorSession.status == "active")
            .order_by(AceTutorSession.updated_at.desc())
            .limit(1)
        )
        existing = existing_res.scalars().first()
        if existing:
            return _serialize_session(existing, topic, subj_name)

    failed_questions: List[Dict[str, str]] = []
    weak_concepts: List[str] = []
    if attempt_id:
        resp_res = await db.execute(
            select(AceQuestionResponse).where(
                AceQuestionResponse.attempt_id == attempt_id,
                AceQuestionResponse.user_id == user_id,
                AceQuestionResponse.is_correct == False,
            )
        )
        for r in resp_res.scalars().all():
            c = r.concept_tag or topic.title
            if c not in weak_concepts:
                weak_concepts.append(c)
            failed_questions.append({
                "question": r.question_text,
                "concept": c,
                "student_answer": r.user_answer,
                "correct_answer": r.correct_answer,
            })

    all_concepts = list(topic.key_concepts or []) or [topic.title]
    queue = all_concepts if (practice_all_concepts or not weak_concepts) else weak_concepts
    queue = queue[:6]

    progress = {
        c: {
            "concept": c,
            "initial_accuracy": 0 if c in weak_concepts else 50,
            "attempts": 0,
            "mastery_score": 0 if c in weak_concepts else 50,
            "latest_score": 0,
            "consecutive_passes": 0,
            "status": "learning",
            "last_misconception": "",
        }
        for c in queue
    }

    current_concept = queue[0]
    context_text = await _gather_topic_context(db, user_id, topic)

    prompt = (
        f"You are an encouraging Socratic AI Tutor teaching '{topic.title}' ({subj_name}).\n"
        f"Focus Concept: {current_concept}\n"
        f"Uploaded Notes Context:\n{context_text}\n\n"
        "Provide a concise, intuitive explanation of the focus concept grounded in the notes, and ask ONE check-for-understanding question."
    )
    turn_ai, _ = await asyncio.to_thread(generate_structured_json, prompt, TutorTurnAI)

    history = [
        {
            "type": "tutor_turn",
            "concept": current_concept,
            "tutor_message": turn_ai.tutor_message,
            "question": turn_ai.question,
        }
    ]

    sess = AceTutorSession(
        user_id=user_id,
        topic_id=topic.id,
        attempt_id=attempt_id,
        status="active",
        current_concept=current_concept,
        concept_queue=queue,
        concept_progress=progress,
        history=history,
        failed_questions=failed_questions,
    )
    db.add(sess)
    await db.commit()
    await db.refresh(sess)
    return _serialize_session(sess, topic, subj_name)


async def submit_topic_answer(
    db: AsyncSession,
    user_id: str,
    session_id: str,
    student_answer: str,
) -> Dict[str, Any]:
    sess = await db.get(AceTutorSession, session_id)
    if not sess or sess.user_id != user_id:
        raise HTTPException(status_code=404, detail="Tutor session not found.")
    topic = await db.get(AceTopic, sess.topic_id)
    subj = await db.get(AceSubject, topic.subject_id) if topic else None
    subj_name = subj.name if subj else "General"

    concept = sess.current_concept or (topic.title if topic else "Concept")
    last_question = ""
    for item in reversed(sess.history or []):
        if item.get("type") == "tutor_turn" and item.get("question"):
            last_question = item["question"]
            break

    context_text = await _gather_topic_context(db, user_id, topic) if topic else ""
    queue = list(sess.concept_queue or [concept])
    progress = dict(sess.concept_progress or {})
    c_prog = dict(progress.get(concept, {
        "concept": concept,
        "initial_accuracy": 40,
        "attempts": 0,
        "mastery_score": 40,
        "latest_score": 0,
        "consecutive_passes": 0,
        "status": "learning",
        "last_misconception": "",
    }))

    eval_prompt = (
        f"Topic: {topic.title if topic else ''}\nConcept: {concept}\n"
        f"Question asked: {last_question}\n"
        f"Student Answer: {student_answer}\n\n"
        f"Reference Notes:\n{context_text[:6000]}\n\n"
        "Evaluate the student's answer (0-100), identify any misconception, give concise feedback, "
        "and provide a follow-up explanation + next question."
    )
    eval_ai, _ = await asyncio.to_thread(generate_structured_json, eval_prompt, TutorEvaluationAI)

    c_prog["attempts"] += 1
    c_prog["latest_score"] = eval_ai.understanding_score
    c_prog["mastery_score"] = round((c_prog["mastery_score"] * 0.4) + (eval_ai.understanding_score * 0.6))
    c_prog["last_misconception"] = eval_ai.misconception
    if eval_ai.understanding_score >= 70:
        c_prog["consecutive_passes"] += 1
    else:
        c_prog["consecutive_passes"] = 0

    mastered_now = c_prog["mastery_score"] >= 75 or c_prog["consecutive_passes"] >= 2
    if mastered_now:
        c_prog["status"] = "mastered"
    progress[concept] = c_prog

    history = list(sess.history or [])
    history.append({
        "type": "student_answer",
        "concept": concept,
        "student_answer": student_answer,
        "evaluation": {
            "is_correct": eval_ai.is_correct,
            "understanding_score": eval_ai.understanding_score,
            "misconception": eval_ai.misconception,
            "feedback": eval_ai.feedback,
        },
        "mastery_score": c_prog["mastery_score"],
        "concept_status": c_prog["status"],
    })

    # Advance concept if mastered
    next_concept = concept
    if mastered_now:
        remaining = [c for c in queue if progress.get(c, {}).get("status") != "mastered"]
        if remaining:
            next_concept = remaining[0]
            sess.current_concept = next_concept
            history.append({
                "type": "tutor_turn",
                "concept": next_concept,
                "tutor_message": eval_ai.next_tutor_message or f"Great job mastering {concept}! Let's move on to {next_concept}.",
                "question": eval_ai.next_question or f"How would you explain {next_concept} in your own words?",
            })
        else:
            sess.status = "completed"
            history.append({"type": "session_completed"})
    else:
        history.append({
            "type": "tutor_turn",
            "concept": concept,
            "tutor_message": eval_ai.next_tutor_message or eval_ai.feedback,
            "question": eval_ai.next_question or f"Can you refine your explanation of {concept}?",
        })

    sess.concept_progress = progress
    sess.history = history
    sess.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(sess)
    return _serialize_session(sess, topic, subj_name)


async def ask_topic_clarification(
    db: AsyncSession,
    user_id: str,
    topic_id: Optional[str],
    session_id: Optional[str],
    message: str,
    history: List[Dict[str, Any]],
) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id) if topic_id else None
    if topic and topic.user_id != user_id:
        topic = None

    sources: List[Dict[str, Any]] = []
    context_text = ""
    if topic:
        context_text = await _gather_topic_context(db, user_id, topic)
        src_res = await db.execute(
            select(AceTopicDocumentSource).where(
                AceTopicDocumentSource.topic_id == topic.id,
                AceTopicDocumentSource.user_id == user_id,
            )
        )
        src_rows = list(src_res.scalars().all())
        doc_ids = list({s.document_id for s in src_rows})
        doc_map: Dict[str, str] = {}
        if doc_ids:
            d_res = await db.execute(select(AceDocument).where(AceDocument.id.in_(doc_ids)))
            doc_map = {d.id: d.file_name for d in d_res.scalars().all()}
        for s in src_rows[:5]:
            sources.append({
                "document_id": s.document_id,
                "document_name": doc_map.get(s.document_id, "Document"),
                "source_page": s.source_page,
                "source_slide": s.source_slide,
            })
    else:
        chunks_res = await db.execute(
            select(AceDocumentChunk).where(AceDocumentChunk.user_id == user_id).limit(10)
        )
        context_text = "\n\n".join(c.content for c in chunks_res.scalars().all())[:10000]

    docs_res = await db.execute(select(AceDocument.id).where(AceDocument.user_id == user_id))
    doc_count = len(docs_res.all())

    prompt = (
        f"Topic: {topic.title if topic else 'General Study'}\n"
        f"Uploaded Study Material:\n{context_text}\n\n"
        f"Student Doubt: {message}\n\n"
        "Answer clearly and concisely, grounded in the uploaded material when relevant."
    )
    reply, model_used = await asyncio.to_thread(generate_text, prompt)

    if session_id:
        sess = await db.get(AceTutorSession, session_id)
        if sess and sess.user_id == user_id:
            h = list(sess.history or [])
            h.append({"type": "clarify_user", "content": message})
            h.append({"type": "clarify_tutor", "content": reply, "from_uploaded_material": bool(context_text)})
            sess.history = h
            await db.commit()

    return {
        "reply": reply,
        "from_uploaded_material": bool(context_text),
        "model_used": model_used,
        "topic_id": topic.id if topic else None,
        "topic_name": topic.title if topic else "General",
        "topic_title": topic.title if topic else "General",
        "shared_document_count": doc_count,
        "sources": sources,
    }


async def get_session_report(db: AsyncSession, user_id: str, session_id: str) -> Dict[str, Any]:
    sess = await db.get(AceTutorSession, session_id)
    if not sess or sess.user_id != user_id:
        raise HTTPException(status_code=404, detail="Tutor session not found.")
    topic = await db.get(AceTopic, sess.topic_id)
    progress = sess.concept_progress or {}
    concepts = []
    for name, st in progress.items():
        init_acc = st.get("initial_accuracy", 0)
        mast = st.get("mastery_score", 0)
        concepts.append({
            "concept": name,
            "initial_accuracy": init_acc,
            "mastery_score": mast,
            "improvement": mast - init_acc,
            "attempts": st.get("attempts", 0),
            "status": st.get("status", "learning"),
        })
    n = max(len(concepts), 1)
    return {
        "session_id": sess.id,
        "topic": topic.title if topic else "",
        "topic_name": topic.title if topic else "",
        "average_initial_accuracy": round(sum(c["initial_accuracy"] for c in concepts) / n),
        "average_mastery": round(sum(c["mastery_score"] for c in concepts) / n),
        "average_improvement": round(sum(c["improvement"] for c in concepts) / n),
        "total_concepts": len(concepts),
        "mastered_count": sum(1 for c in concepts if c["status"] == "mastered"),
        "total_attempts": sum(c["attempts"] for c in concepts),
        "completed": sess.status == "completed",
        "concepts": concepts,
    }
