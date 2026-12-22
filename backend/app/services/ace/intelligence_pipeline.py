"""Multi-document Gemini intelligence pipeline: hierarchy detection, topic summaries, flashcards, and knowledge graph."""

import asyncio
import hashlib
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import AsyncSessionLocal
from backend.app.models.ace_models import (
    AceDocument,
    AceDocumentChunk,
    AceKnowledgeEdge,
    AceModule,
    AceProcessingJob,
    AceSubject,
    AceTopic,
    AceTopicDocumentSource,
    AceTopicSummary,
)
from backend.app.services.ace.gemini_client import generate_structured_json
from backend.app.services.ace.schemas import (
    KnowledgeGraphAI,
    LearningHierarchyAI,
    TopicLearningContentAI,
)

HIERARCHY_SYSTEM_INSTRUCTION = """You are an expert curriculum architect.
You will receive extracted text chunks from multiple uploaded study documents.
Each chunk includes its exact document_id, document_name, and page or slide number.

Classification Rules:
1. Analyze the actual extracted content across ALL documents collectively—not just filenames.
2. Identify overarching academic/domain Subject(s). Do NOT force unrelated subjects into one subject.
3. Preserve module numbering and structure when present in the notes; if no module structure exists, group related topics logically.
4. Identify canonical Topics, subtopics, and key_concepts. Do NOT invent unsupported topics.
5. Detect overlapping information across documents and MERGE them into a single canonical Topic while preserving ALL contributing `sources` (`document_id`, `document_name`, `page_numbers`, `slide_numbers`, `relevance_note`). Never invent document IDs or page/slide numbers."""

TOPIC_THEORY_SYSTEM_INSTRUCTION = """You are an expert university educator writing a complete, self-contained learning page for a single topic, grounded strictly in the provided topic-specific source excerpts.

Requirements:
- Cover: topic_overview, simple_explanation, formal_definition, types_and_classifications, working_mechanism, step_by_step_explanation, examples, real_world_applications, advantages, limitations, important_points, key_terminology.
- Also generate 5 to 8 high-yield `flashcards` (front question/prompt, back concise answer, difficulty easy/medium/hard, concept_tag).
- Also generate 3 to 5 `quiz_questions` (each with `question`, 4 `options`, `correct_answer` matching one option, `explanation`, `concept_tag`, `difficulty`).
- Preserve technical terminology without oversimplifying core concepts, and avoid repeating the same explanation across sections.
- Set diagram_description ONLY if a diagram/figure is actually described in the provided source text; otherwise null.
- Never invent facts or claim a source contains information it does not. If you add brief helpful context beyond the uploaded notes, place it strictly in `general_ai_notes`."""

MAX_CHARS_PER_AI_BATCH = 12000
WHITESPACE_RE = re.compile(r"\s+")


def _normalize_name(name: str) -> str:
    return WHITESPACE_RE.sub(" ", name.strip())


def compute_fingerprint(document_ids: List[str]) -> str:
    joined = "|".join(sorted(document_ids))
    return hashlib.sha256(joined.encode("utf-8")).hexdigest()[:16]


def _build_chunk_batches(
    documents: List[AceDocument],
    chunks: List[AceDocumentChunk],
    max_chars_per_batch: int = MAX_CHARS_PER_AI_BATCH,
) -> List[str]:
    doc_map = {d.id: d for d in documents}
    entries: List[str] = []

    if chunks:
        for ch in chunks:
            doc = doc_map.get(ch.document_id)
            doc_name = (doc.file_name or doc.title) if doc else ch.document_id
            ref_parts = [f"document_id={ch.document_id}", f"document_name={doc_name}"]
            if ch.source_page is not None:
                ref_parts.append(f"page={ch.source_page}")
            if ch.source_slide is not None:
                ref_parts.append(f"slide={ch.source_slide}")
            section = (ch.metadata_json or {}).get("section_label")
            if section:
                ref_parts.append(f"section={section}")
            entries.append(f"[{', '.join(ref_parts)}]\n{ch.content}\n")
    else:
        for doc_id, doc in doc_map.items():
            if doc.raw_text:
                doc_name = doc.file_name or doc.title or doc_id
                entries.append(f"[document_id={doc_id}, document_name={doc_name}]\n{doc.raw_text}\n")

    batches: List[str] = []
    current_parts: List[str] = []
    current_len = 0
    header = (
        "Analyze these study document chunks and organize them into Subjects -> Modules -> Topics "
        "(with subtopics, key_concepts, and exact source citations):\n\n"
    )
    for entry in entries:
        if current_parts and current_len + len(entry) > max_chars_per_batch:
            batches.append(header + "\n".join(current_parts))
            current_parts = [entry]
            current_len = len(entry)
        else:
            current_parts.append(entry)
            current_len += len(entry)
    if current_parts:
        batches.append(header + "\n".join(current_parts))
    return batches


async def _update_job(
    db: AsyncSession,
    job_id: str,
    status: str,
    stage: str,
    progress: int,
    error_message: Optional[str] = None,
    completed: bool = False,
) -> None:
    job = await db.get(AceProcessingJob, job_id)
    if not job:
        return
    job.status = status
    job.stage = stage
    job.progress = progress
    job.updated_at = datetime.utcnow()
    if error_message is not None:
        job.error_message = error_message
    if completed:
        job.completed_at = datetime.utcnow()
    await db.commit()


async def generate_topic_learning_content(
    db: AsyncSession,
    user_id: str,
    topic_id: str,
    force_regenerate: bool = False,
) -> Optional[AceTopicSummary]:
    topic = await db.get(AceTopic, topic_id)
    if not topic or topic.user_id != user_id:
        return None

    existing_res = await db.execute(
        select(AceTopicSummary).where(AceTopicSummary.topic_id == topic_id, AceTopicSummary.user_id == user_id)
    )
    existing = existing_res.scalars().first()
    if existing and not force_regenerate:
        return existing

    # Gather topic-mapped chunks (or fallback to chunks from linked documents)
    chunks_res = await db.execute(
        select(AceDocumentChunk)
        .where(AceDocumentChunk.topic_id == topic_id, AceDocumentChunk.user_id == user_id)
        .order_by(AceDocumentChunk.chunk_index)
        .limit(18)
    )
    chunks = list(chunks_res.scalars().all())

    if not chunks:
        src_res = await db.execute(
            select(AceTopicDocumentSource.document_id)
            .where(AceTopicDocumentSource.topic_id == topic_id, AceTopicDocumentSource.user_id == user_id)
        )
        doc_ids = list({r[0] for r in src_res.all()})
        if doc_ids:
            chunks_res = await db.execute(
                select(AceDocumentChunk)
                .where(AceDocumentChunk.document_id.in_(doc_ids), AceDocumentChunk.user_id == user_id)
                .order_by(AceDocumentChunk.chunk_index)
                .limit(12)
            )
            chunks = list(chunks_res.scalars().all())

    excerpts = []
    for ch in chunks:
        loc = []
        if ch.source_page:
            loc.append(f"Page {ch.source_page}")
        if ch.source_slide:
            loc.append(f"Slide {ch.source_slide}")
        excerpts.append(f"[{' / '.join(loc) or 'Excerpt'}]\n{ch.content}")

    source_text = "\n\n".join(excerpts)[:18000]
    if not source_text:
        source_text = f"Topic: {topic.title}\nDescription: {topic.description or ''}\nKey concepts: {', '.join(topic.key_concepts or [])}"

    prompt = (
        f"Topic Title: {topic.title}\n"
        f"Description: {topic.description or ''}\n"
        f"Subtopics: {', '.join(topic.subtopics or [])}\n"
        f"Key Concepts: {', '.join(topic.key_concepts or [])}\n\n"
        f"Source Excerpts:\n{source_text}"
    )

    content_ai, model_used = await asyncio.to_thread(
        generate_structured_json,
        prompt,
        TopicLearningContentAI,
        TOPIC_THEORY_SYSTEM_INSTRUCTION,
    )

    content_dict = content_ai.model_dump()
    flashcards_list = content_dict.pop("flashcards", [])
    quiz_list = content_dict.pop("quiz_questions", [])

    if existing:
        existing.title = topic.title
        existing.summary_text = content_ai.topic_overview
        existing.content = content_dict
        existing.flashcards = flashcards_list
        existing.quiz_questions = quiz_list
        existing.generation_model = model_used
        existing.version = (existing.version or 1) + 1
        existing.updated_at = datetime.utcnow()
        await db.commit()
        await db.refresh(existing)
        return existing

    summary = AceTopicSummary(
        user_id=user_id,
        subject_id=topic.subject_id,
        module_id=topic.module_id,
        topic_id=topic.id,
        title=topic.title,
        summary_text=content_ai.topic_overview,
        content=content_dict,
        flashcards=flashcards_list,
        quiz_questions=quiz_list,
        generation_model=model_used,
        version=1,
        status="published",
    )
    db.add(summary)
    await db.commit()
    await db.refresh(summary)
    return summary


async def build_and_save_knowledge_edges(db: AsyncSession, user_id: str) -> List[AceKnowledgeEdge]:
    topics_res = await db.execute(
        select(AceTopic).where(AceTopic.user_id == user_id).order_by(AceTopic.sort_order, AceTopic.title)
    )
    topics = list(topics_res.scalars().all())
    if len(topics) < 2:
        return []

    valid_ids = {t.id for t in topics}
    topic_lines = [
        f"- id={t.id} | title={t.title} | module_id={t.module_id} | order={t.sort_order} | concepts=[{', '.join((t.key_concepts or [])[:5])}]"
        for t in topics[:40]
    ]

    edges_to_save: List[Dict[str, str]] = []
    try:
        prompt = (
            "Analyze these study topics extracted from the student's uploaded materials and create a connected Knowledge Network.\n"
            "Return meaningful directed edges using ONLY the exact topic IDs provided:\n"
            "- prerequisite_of: source_topic_id is foundational and should be learned before target_topic_id.\n"
            "- relates_to: two topics share concepts or complement each other across modules/files.\n"
            "- applied_in: source_topic_id theory is applied practically in target_topic_id.\n"
            "Avoid self-loops and duplicate edges.\n\n"
            "Topics:\n" + "\n".join(topic_lines)
        )
        graph_ai, _ = await asyncio.to_thread(
            generate_structured_json,
            prompt,
            KnowledgeGraphAI,
        )
        seen = set()
        for e in graph_ai.edges:
            if e.source_topic_id in valid_ids and e.target_topic_id in valid_ids and e.source_topic_id != e.target_topic_id:
                rel = e.relation_type if e.relation_type in ("prerequisite_of", "relates_to", "applied_in") else "relates_to"
                key = (e.source_topic_id, e.target_topic_id, rel)
                if key not in seen:
                    seen.add(key)
                    edges_to_save.append({
                        "source_topic_id": e.source_topic_id,
                        "target_topic_id": e.target_topic_id,
                        "relation_type": rel,
                        "reason": e.reason or f"{rel.replace('_', ' ')} connection",
                    })
    except Exception:
        pass

    # Deterministic sequential fallback if Gemini returned no edges
    if not edges_to_save:
        by_module: Dict[str, List[AceTopic]] = {}
        for t in topics:
            by_module.setdefault(t.module_id or t.subject_id, []).append(t)
        for mod_topics in by_module.values():
            ordered = sorted(mod_topics, key=lambda x: (x.sort_order or 0, x.title))
            for i in range(len(ordered) - 1):
                edges_to_save.append({
                    "source_topic_id": ordered[i].id,
                    "target_topic_id": ordered[i + 1].id,
                    "relation_type": "prerequisite_of",
                    "reason": f"'{ordered[i].title}' introduces foundational concepts for '{ordered[i + 1].title}'.",
                })

    await db.execute(delete(AceKnowledgeEdge).where(AceKnowledgeEdge.user_id == user_id))
    created: List[AceKnowledgeEdge] = []
    for item in edges_to_save:
        edge = AceKnowledgeEdge(user_id=user_id, **item)
        db.add(edge)
        created.append(edge)
    await db.commit()
    return created


async def run_intelligence_pipeline(job_id: str, user_id: str, document_ids: List[str]) -> Dict[str, Any]:
    async with AsyncSessionLocal() as db:
        try:
            await _update_job(db, job_id, "processing", "loading_chunks", 15)

            docs_res = await db.execute(
                select(AceDocument).where(AceDocument.id.in_(document_ids), AceDocument.user_id == user_id)
            )
            documents = list(docs_res.scalars().all())
            if not documents:
                await _update_job(db, job_id, "failed", "loading_chunks", 15, error_message="No documents found.", completed=True)
                return {"job_id": job_id, "status": "failed"}

            chunks_res = await db.execute(
                select(AceDocumentChunk)
                .where(AceDocumentChunk.document_id.in_(document_ids), AceDocumentChunk.user_id == user_id)
                .order_by(AceDocumentChunk.document_id, AceDocumentChunk.chunk_index)
            )
            chunks = list(chunks_res.scalars().all())

            await _update_job(db, job_id, "processing", "analyzing_hierarchy", 30)
            batches = _build_chunk_batches(documents, chunks)

            all_subjects: List[Any] = []
            for batch_prompt in batches:
                hierarchy, _ = await asyncio.to_thread(
                    generate_structured_json,
                    batch_prompt,
                    LearningHierarchyAI,
                    HIERARCHY_SYSTEM_INSTRUCTION,
                )
                all_subjects.extend(hierarchy.subjects)

            await _update_job(db, job_id, "processing", "saving_structure", 55)

            created_topic_ids: List[str] = []
            # Persist Subjects -> Modules -> Topics
            for s_idx, subj_ai in enumerate(all_subjects, start=1):
                s_name = _normalize_name(subj_ai.subject_title or "General")
                subj_res = await db.execute(
                    select(AceSubject).where(AceSubject.user_id == user_id, AceSubject.name == s_name)
                )
                subj = subj_res.scalars().first()
                if not subj:
                    subj = AceSubject(
                        user_id=user_id,
                        name=s_name,
                        description=subj_ai.description or "",
                        status="ready",
                        sort_order=s_idx,
                    )
                    db.add(subj)
                    await db.flush()

                for m_idx, mod_ai in enumerate(subj_ai.modules, start=1):
                    m_title = _normalize_name(mod_ai.module_title or f"Module {m_idx}")
                    mod_res = await db.execute(
                        select(AceModule).where(
                            AceModule.user_id == user_id,
                            AceModule.subject_id == subj.id,
                            AceModule.title == m_title,
                        )
                    )
                    mod = mod_res.scalars().first()
                    if not mod:
                        mod = AceModule(
                            user_id=user_id,
                            subject_id=subj.id,
                            title=m_title,
                            description=mod_ai.description or "",
                            sort_order=mod_ai.order_index or m_idx,
                        )
                        db.add(mod)
                        await db.flush()

                    for t_idx, top_ai in enumerate(mod_ai.topics, start=1):
                        t_title = _normalize_name(top_ai.topic_title)
                        top_res = await db.execute(
                            select(AceTopic).where(
                                AceTopic.user_id == user_id,
                                AceTopic.subject_id == subj.id,
                                AceTopic.title == t_title,
                            )
                        )
                        topic = top_res.scalars().first()
                        if not topic:
                            topic = AceTopic(
                                user_id=user_id,
                                subject_id=subj.id,
                                module_id=mod.id,
                                title=t_title,
                                description=top_ai.short_description or "",
                                sort_order=t_idx,
                                difficulty=top_ai.difficulty if top_ai.difficulty in ("easy", "medium", "hard") else "medium",
                                key_concepts=top_ai.key_concepts or [],
                                subtopics=top_ai.subtopics or [],
                            )
                            db.add(topic)
                            await db.flush()
                        created_topic_ids.append(topic.id)

                        # Map sources & chunks
                        valid_doc_ids = {d.id for d in documents}
                        for src in top_ai.sources or []:
                            if src.document_id not in valid_doc_ids:
                                continue
                            pages = src.page_numbers or [None]
                            for pg in pages[:5]:
                                matching_chunk = next(
                                    (c for c in chunks if c.document_id == src.document_id and (pg is None or c.source_page == pg)),
                                    None,
                                )
                                if matching_chunk:
                                    matching_chunk.topic_id = topic.id
                                    matching_chunk.module_id = mod.id
                                    matching_chunk.subject_id = subj.id
                                db.add(
                                    AceTopicDocumentSource(
                                        user_id=user_id,
                                        topic_id=topic.id,
                                        document_id=src.document_id,
                                        chunk_id=matching_chunk.id if matching_chunk else None,
                                        source_page=pg,
                                        excerpt=src.relevance_note or "",
                                    )
                                )

            await db.commit()

            # Generate summaries + flashcards for created topics
            await _update_job(db, job_id, "processing", "generating_summaries", 70)
            unique_topic_ids = list(dict.fromkeys(created_topic_ids))
            for idx, tid in enumerate(unique_topic_ids):
                try:
                    await generate_topic_learning_content(db, user_id, tid, force_regenerate=False)
                except Exception:
                    pass
                pct = 70 + int(((idx + 1) / max(len(unique_topic_ids), 1)) * 20)
                await _update_job(db, job_id, "processing", "generating_summaries", min(pct, 90))

            # Build knowledge graph edges
            await _update_job(db, job_id, "processing", "building_knowledge_graph", 92)
            await build_and_save_knowledge_edges(db, user_id)

            # Mark documents as processed
            await db.execute(
                update(AceDocument)
                .where(AceDocument.id.in_(document_ids), AceDocument.user_id == user_id)
                .values(status="processed", processing_job_id=job_id)
            )
            await db.commit()

            await _update_job(db, job_id, "completed", "completed", 100, completed=True)
            return {"job_id": job_id, "status": "completed", "topics_created": len(unique_topic_ids)}

        except Exception as exc:
            await _update_job(db, job_id, "failed", "error", 100, error_message=str(exc), completed=True)
            return {"job_id": job_id, "status": "failed", "error": str(exc)}
