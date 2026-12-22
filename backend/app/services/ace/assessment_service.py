"""Server-side quiz generation, secure grading, and adaptive learning engine for ACE."""

import asyncio
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.ace_models import (
    AceDocumentChunk,
    AceLearningRecommendation,
    AceModule,
    AceQuestionResponse,
    AceQuizAttempt,
    AceQuizSession,
    AceQuizSessionQuestion,
    AceSubject,
    AceTopic,
    AceTopicDocumentSource,
    AceTopicMastery,
)
from backend.app.services.ace.gemini_client import generate_structured_json


class GeneratedQuestionAI(BaseModel):
    question: str
    type: str = Field(default="mcq", description="mcq, true_false, or application")
    options: List[str] = Field(default_factory=list)
    correct_answer: str
    explanation: str
    concept_tag: str = Field(default="Core Concept")


class QuizGenerationAI(BaseModel):
    questions: List[GeneratedQuestionAI] = Field(default_factory=list)


class AdaptiveRecommendationItemAI(BaseModel):
    action_type: str = Field(default="practice_quiz")
    title: str
    reason: str
    priority: int = 1


class AdaptiveAnalysisAI(BaseModel):
    weak_prerequisites: List[str] = Field(default_factory=list)
    recurring_mistake_pattern: str = ""
    recommended_difficulty: str = "medium"
    recommendations: List[AdaptiveRecommendationItemAI] = Field(default_factory=list)


async def _resolve_context(
    db: AsyncSession,
    user_id: str,
    mode: str,
    subject_id: Optional[str],
    module_id: Optional[str],
    topic_id: Optional[str],
) -> Dict[str, Any]:
    if mode == "topic":
        if not topic_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="topic_id is required for topic-wise tests.")
        topic = await db.get(AceTopic, topic_id)
        if not topic or topic.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topic not found.")
        subj = await db.get(AceSubject, topic.subject_id)
        subject_name = subj.name if subj else "General"

        chunks_res = await db.execute(
            select(AceDocumentChunk)
            .where(AceDocumentChunk.topic_id == topic.id, AceDocumentChunk.user_id == user_id)
            .order_by(AceDocumentChunk.chunk_index)
            .limit(12)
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
                    .order_by(AceDocumentChunk.chunk_index)
                    .limit(10)
                )
                chunks = list(chunks_res.scalars().all())

        return {
            "subject_id": topic.subject_id,
            "module_id": topic.module_id,
            "topic_id": topic.id,
            "subject_name": subject_name,
            "topic_title": topic.title,
            "key_concepts": topic.key_concepts or [],
            "chunks": chunks,
        }

    # Module mode
    if not module_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="module_id is required for module-wide tests.")
    mod = await db.get(AceModule, module_id)
    if not mod or mod.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Module not found.")
    subj = await db.get(AceSubject, mod.subject_id)
    subject_name = subj.name if subj else "General"
    topics_res = await db.execute(select(AceTopic).where(AceTopic.module_id == mod.id, AceTopic.user_id == user_id))
    topics = list(topics_res.scalars().all())
    topic_ids = [t.id for t in topics]
    chunks: List[AceDocumentChunk] = []
    if topic_ids:
        chunks_res = await db.execute(
            select(AceDocumentChunk)
            .where(AceDocumentChunk.topic_id.in_(topic_ids), AceDocumentChunk.user_id == user_id)
            .limit(14)
        )
        chunks = list(chunks_res.scalars().all())
    concepts: List[str] = []
    for t in topics:
        concepts.extend(t.key_concepts or [])
    return {
        "subject_id": mod.subject_id,
        "module_id": mod.id,
        "topic_id": None,
        "subject_name": subject_name,
        "topic_title": mod.title,
        "key_concepts": list(dict.fromkeys(concepts))[:12],
        "chunks": chunks,
    }


async def generate_quiz_session(
    db: AsyncSession,
    user_id: str,
    mode: str = "topic",
    subject_id: Optional[str] = None,
    module_id: Optional[str] = None,
    topic_id: Optional[str] = None,
    difficulty: Optional[str] = None,
    count: int = 5,
    question_types: Optional[List[str]] = None,
) -> Dict[str, Any]:
    ctx = await _resolve_context(db, user_id, mode, subject_id, module_id, topic_id)
    diff = difficulty if difficulty in ("easy", "medium", "hard") else "medium"
    qtypes = ", ".join(question_types) if question_types else "mcq, true_false, application"
    excerpt_text = "\n\n".join(ch.content for ch in ctx["chunks"])[:14000]
    if not excerpt_text:
        excerpt_text = f"Subject: {ctx['subject_name']}\nTopic: {ctx['topic_title']}\nConcepts: {', '.join(ctx['key_concepts'])}"

    prompt = (
        f"Generate exactly {count} assessment questions for:\n"
        f"Subject: {ctx['subject_name']}\nTopic/Module: {ctx['topic_title']}\n"
        f"Difficulty: {diff}\nAllowed question types: {qtypes}\n"
        f"Key Concepts: {', '.join(ctx['key_concepts'])}\n\n"
        f"Rules:\n"
        f"- For 'mcq' and 'application': provide 4 distinct options and set `correct_answer` to the exact option string.\n"
        f"- For 'true_false': options must be ['True', 'False'] and `correct_answer` must be 'True' or 'False'.\n"
        f"- Include a clear `explanation` and a short `concept_tag` for each question.\n\n"
        f"Source Material:\n{excerpt_text}"
    )

    quiz_ai, _ = await asyncio.to_thread(generate_structured_json, prompt, QuizGenerationAI)
    questions_ai = quiz_ai.questions[:count]
    if not questions_ai:
        raise HTTPException(status_code=500, detail="Gemini could not generate questions for this topic.")

    session = AceQuizSession(
        user_id=user_id,
        mode=mode,
        subject_id=ctx["subject_id"],
        module_id=ctx["module_id"],
        topic_id=ctx["topic_id"],
        subject_name=ctx["subject_name"],
        topic_title=ctx["topic_title"],
        difficulty=diff,
        status="in_progress",
    )
    db.add(session)
    await db.flush()

    sanitized_questions = []
    for idx, q in enumerate(questions_ai):
        q_row = AceQuizSessionQuestion(
            session_id=session.id,
            user_id=user_id,
            question_index=idx,
            question_text=q.question,
            question_type=q.type,
            options=q.options,
            correct_answer=q.correct_answer,
            explanation=q.explanation,
            concept_tag=q.concept_tag or "Core Concept",
            topic_id=ctx["topic_id"],
        )
        db.add(q_row)
        await db.flush()
        sanitized_questions.append({
            "id": q_row.id,
            "question_index": idx,
            "type": q.type,
            "question": q.question,
            "options": q.options,
            "concept_tag": q_row.concept_tag,
        })

    await db.commit()
    return {
        "session_id": session.id,
        "mode": mode,
        "subject_id": ctx["subject_id"],
        "module_id": ctx["module_id"],
        "topic_id": ctx["topic_id"],
        "subject_name": ctx["subject_name"],
        "topic_title": ctx["topic_title"],
        "difficulty": diff,
        "questions": sanitized_questions,
    }


async def submit_quiz_session(
    db: AsyncSession,
    user_id: str,
    session_id: str,
    answers: List[Dict[str, Any]],
    time_spent_seconds: int = 0,
) -> Dict[str, Any]:
    session = await db.get(AceQuizSession, session_id)
    if not session or session.user_id != user_id:
        raise HTTPException(status_code=404, detail="Quiz session not found.")

    q_res = await db.execute(
        select(AceQuizSessionQuestion)
        .where(AceQuizSessionQuestion.session_id == session_id, AceQuizSessionQuestion.user_id == user_id)
        .order_by(AceQuizSessionQuestion.question_index)
    )
    q_rows = list(q_res.scalars().all())
    ans_map = {str(a["question_id"]): a for a in answers}

    correct_count = 0
    concept_stats: Dict[str, Dict[str, int]] = {}
    graded_questions: List[Dict[str, Any]] = []

    attempt = AceQuizAttempt(
        user_id=user_id,
        session_id=session.id,
        subject_id=session.subject_id,
        module_id=session.module_id,
        topic_id=session.topic_id,
        subject=session.subject_name,
        topic=session.topic_title,
        difficulty=session.difficulty,
        score=0,
        total_questions=len(q_rows),
        xp_earned=0,
        time_spent_seconds=time_spent_seconds,
    )
    db.add(attempt)
    await db.flush()

    for q in q_rows:
        submitted = ans_map.get(q.id, {})
        user_ans = str(submitted.get("selected_answer", "")).strip()
        is_correct = user_ans.lower() == (q.correct_answer or "").strip().lower()
        if is_correct:
            correct_count += 1
        tag = q.concept_tag or "Core Concept"
        stat = concept_stats.setdefault(tag, {"correct": 0, "total": 0})
        stat["total"] += 1
        if is_correct:
            stat["correct"] += 1

        db.add(
            AceQuestionResponse(
                attempt_id=attempt.id,
                user_id=user_id,
                session_question_id=q.id,
                topic_id=q.topic_id,
                concept_tag=tag,
                subject=session.subject_name,
                topic=session.topic_title,
                question_text=q.question_text,
                question_type=q.question_type,
                user_answer=user_ans,
                correct_answer=q.correct_answer,
                is_correct=is_correct,
                response_time_ms=int(submitted.get("response_time_ms", 0)),
                explanation=q.explanation,
            )
        )
        graded_questions.append({
            "question_id": q.id,
            "question_text": q.question_text,
            "question_type": q.question_type,
            "user_answer": user_ans,
            "correct_answer": q.correct_answer,
            "is_correct": is_correct,
            "explanation": q.explanation or "",
            "concept_tag": tag,
        })

    total = max(len(q_rows), 1)
    score_percent = round((correct_count / total) * 100)
    xp_earned = correct_count * 15 + (20 if score_percent >= 80 else 0)
    attempt.score = score_percent
    attempt.xp_earned = xp_earned

    session.status = "submitted"
    session.submitted_at = datetime.utcnow()

    # Concept breakdown
    strong_concepts, weak_concepts, concept_breakdown = [], [], []
    for tag, st in concept_stats.items():
        acc = round((st["correct"] / max(st["total"], 1)) * 100)
        status_label = "strong" if acc >= 75 else "weak"
        if acc >= 75:
            strong_concepts.append(tag)
        else:
            weak_concepts.append(tag)
        concept_breakdown.append({
            "concept": tag,
            "correct": st["correct"],
            "total": st["total"],
            "accuracy": acc,
            "status": status_label,
        })

    # Update TopicMastery
    mastery_status = "mastered" if score_percent >= 80 else ("learning" if score_percent >= 50 else "weak")
    recommended_diff = "hard" if score_percent >= 85 else ("medium" if score_percent >= 55 else "easy")

    m_res = await db.execute(
        select(AceTopicMastery).where(
            AceTopicMastery.user_id == user_id,
            AceTopicMastery.subject == session.subject_name,
            AceTopicMastery.topic == session.topic_title,
        )
    )
    mastery = m_res.scalars().first()
    if mastery:
        mastery.attempts_count += 1
        mastery.correct_count += correct_count
        mastery.mastery_score = round((mastery.mastery_score * 0.4) + (score_percent * 0.6), 1)
        mastery.status = "mastered" if mastery.mastery_score >= 80 else ("learning" if mastery.mastery_score >= 50 else "weak")
        mastery.weak_prerequisites = weak_concepts
        mastery.recommended_difficulty = recommended_diff
        mastery.last_practiced_at = datetime.utcnow()
    else:
        mastery = AceTopicMastery(
            user_id=user_id,
            subject_id=session.subject_id,
            topic_id=session.topic_id,
            subject=session.subject_name,
            topic=session.topic_title,
            mastery_score=float(score_percent),
            attempts_count=1,
            correct_count=correct_count,
            status=mastery_status,
            weak_prerequisites=weak_concepts,
            recommended_difficulty=recommended_diff,
            last_practiced_at=datetime.utcnow(),
        )
        db.add(mastery)

    # Adaptive AI insights
    ai_insights: Dict[str, Any] = {
        "weak_prerequisites": weak_concepts,
        "recurring_mistake_pattern": "Review missed concepts and retry." if weak_concepts else "Strong grasp across all tested concepts.",
        "recommended_difficulty": recommended_diff,
        "recommendations": [],
    }
    try:
        analysis_prompt = (
            f"Student scored {score_percent}% on '{session.topic_title}' ({session.subject_name}).\n"
            f"Strong concepts: {', '.join(strong_concepts) or 'None'}\n"
            f"Weak concepts: {', '.join(weak_concepts) or 'None'}\n"
            "Provide concise adaptive recommendations."
        )
        analysis_ai, _ = await asyncio.to_thread(generate_structured_json, analysis_prompt, AdaptiveAnalysisAI)
        ai_insights = analysis_ai.model_dump()
        await db.execute(
            delete(AceLearningRecommendation).where(
                AceLearningRecommendation.user_id == user_id,
                AceLearningRecommendation.topic == session.topic_title,
            )
        )
        for rec in analysis_ai.recommendations[:3]:
            db.add(
                AceLearningRecommendation(
                    user_id=user_id,
                    subject=session.subject_name,
                    topic=session.topic_title,
                    action_type=rec.action_type,
                    title=rec.title,
                    reason=rec.reason,
                    priority=rec.priority,
                )
            )
    except Exception:
        pass

    attempt.ai_insights = ai_insights
    await db.commit()

    return {
        "attempt_id": attempt.id,
        "session_id": session.id,
        "topic_id": session.topic_id,
        "subject_name": session.subject_name,
        "topic_title": session.topic_title,
        "score_percent": score_percent,
        "correct_count": correct_count,
        "total_questions": len(q_rows),
        "xp_earned": xp_earned,
        "mastery_score": mastery.mastery_score,
        "mastery_status": mastery.status,
        "recommended_difficulty": recommended_diff,
        "strong_concepts": strong_concepts,
        "weak_concepts": weak_concepts,
        "concept_breakdown": concept_breakdown,
        "ai_insights": ai_insights,
        "questions": graded_questions,
    }


async def get_assessment_result(db: AsyncSession, user_id: str, attempt_id: str) -> Dict[str, Any]:
    attempt = await db.get(AceQuizAttempt, attempt_id)
    if not attempt or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail="Assessment result not found.")

    resp_res = await db.execute(
        select(AceQuestionResponse).where(AceQuestionResponse.attempt_id == attempt.id)
    )
    responses = list(resp_res.scalars().all())
    correct_count = sum(1 for r in responses if r.is_correct)
    concept_stats: Dict[str, Dict[str, int]] = {}
    questions = []
    for r in responses:
        tag = r.concept_tag or "Core Concept"
        st = concept_stats.setdefault(tag, {"correct": 0, "total": 0})
        st["total"] += 1
        if r.is_correct:
            st["correct"] += 1
        questions.append({
            "question_id": r.session_question_id or r.id,
            "question_text": r.question_text,
            "question_type": r.question_type,
            "user_answer": r.user_answer,
            "correct_answer": r.correct_answer,
            "is_correct": r.is_correct,
            "explanation": r.explanation or "",
            "concept_tag": tag,
        })

    strong_concepts, weak_concepts, concept_breakdown = [], [], []
    for tag, st in concept_stats.items():
        acc = round((st["correct"] / max(st["total"], 1)) * 100)
        if acc >= 75:
            strong_concepts.append(tag)
        else:
            weak_concepts.append(tag)
        concept_breakdown.append({
            "concept": tag,
            "correct": st["correct"],
            "total": st["total"],
            "accuracy": acc,
            "status": "strong" if acc >= 75 else "weak",
        })

    return {
        "attempt_id": attempt.id,
        "session_id": attempt.session_id,
        "topic_id": attempt.topic_id,
        "subject_name": attempt.subject,
        "topic_title": attempt.topic,
        "score_percent": attempt.score,
        "correct_count": correct_count,
        "total_questions": attempt.total_questions,
        "xp_earned": attempt.xp_earned,
        "strong_concepts": strong_concepts,
        "weak_concepts": weak_concepts,
        "concept_breakdown": concept_breakdown,
        "ai_insights": attempt.ai_insights or {},
        "questions": questions,
    }


async def get_adaptive_insights(db: AsyncSession, user_id: str) -> Dict[str, Any]:
    m_res = await db.execute(
        select(AceTopicMastery).where(AceTopicMastery.user_id == user_id).order_by(AceTopicMastery.updated_at.desc())
    )
    r_res = await db.execute(
        select(AceLearningRecommendation).where(AceLearningRecommendation.user_id == user_id).order_by(AceLearningRecommendation.priority)
    )
    a_res = await db.execute(
        select(AceQuizAttempt).where(AceQuizAttempt.user_id == user_id).order_by(AceQuizAttempt.created_at.desc()).limit(25)
    )
    return {
        "mastery": [
            {
                "id": m.id,
                "subject_id": m.subject_id,
                "topic_id": m.topic_id,
                "subject": m.subject,
                "topic": m.topic,
                "mastery_score": m.mastery_score,
                "attempts_count": m.attempts_count,
                "correct_count": m.correct_count,
                "status": m.status,
                "weak_prerequisites": m.weak_prerequisites or [],
                "recommended_difficulty": m.recommended_difficulty,
            }
            for m in m_res.scalars().all()
        ],
        "recommendations": [
            {
                "id": r.id,
                "subject": r.subject,
                "topic": r.topic,
                "action_type": r.action_type,
                "title": r.title,
                "reason": r.reason,
                "priority": r.priority,
            }
            for r in r_res.scalars().all()
        ],
        "attempts": [
            {
                "id": a.id,
                "topic_id": a.topic_id,
                "subject": a.subject,
                "topic": a.topic,
                "score": a.score,
                "total_questions": a.total_questions,
                "difficulty": a.difficulty,
                "xp_earned": a.xp_earned,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in a_res.scalars().all()
        ],
    }
