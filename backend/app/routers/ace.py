"""Unified ACE (Document Intelligence, Learning Space, Knowledge Network, Assessments, Tutor, Diagrams) router."""

import json
import os
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user
from backend.app.models.ace_models import (
    AceDocument,
    AceDocumentChunk,
    AceModule,
    AceProcessingJob,
    AceQuizAttempt,
    AceQuizSessionQuestion,
    AceSubject,
    AceTopic,
    AceTopicDocumentSource,
    AceTopicMastery,
    AceTopicSummary,
)
from backend.app.models.user import User
from backend.app.services.ace.assessment_service import (
    generate_quiz_session,
    get_adaptive_insights,
    get_assessment_result,
    submit_quiz_session,
)
from backend.app.services.ace.chunker import chunk_segments
from backend.app.services.ace.diagram_service import (
    evaluate_diagram,
    get_diagram_topics,
    get_module_diagrams,
)
from backend.app.services.ace.extractors.base import ExtractionError
from backend.app.services.ace.extractors.dispatcher import extract_document, get_file_category
from backend.app.services.ace.intelligence_pipeline import (
    compute_fingerprint,
    generate_topic_learning_content,
    run_intelligence_pipeline,
)
from backend.app.services.ace.knowledge_network_service import get_knowledge_network
from backend.app.services.ace.security_scanner import (
    sanitize_and_check_text_for_injection,
    scan_document_bytes,
    validate_filename_security,
)
from backend.app.services.ace.tutor_service import (
    ask_topic_clarification,
    get_session_report,
    get_topic_tutor_session,
    get_tutor_topics_overview,
    start_topic_tutor,
    submit_topic_answer,
)

router = APIRouter(tags=["ACE Study Intelligence"])

UPLOAD_DIR = (
    Path(tempfile.gettempdir()) / "ace_uploads"
    if os.getenv("VERCEL")
    else Path(__file__).resolve().parent.parent.parent / "uploads" / "ace"
)
try:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
except OSError:
    UPLOAD_DIR = Path(tempfile.gettempdir()) / "ace_uploads"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. Documents (Upload, Extract, Chunk, Inspect, Delete)
# ---------------------------------------------------------------------------

def _serialize_doc(doc: AceDocument) -> Dict[str, Any]:
    return {
        "id": doc.id,
        "user_id": doc.user_id,
        "title": doc.title,
        "subject": doc.subject,
        "file_name": doc.file_name,
        "file_type": doc.file_type,
        "file_size": doc.file_size,
        "status": doc.status,
        "extraction_status": doc.extraction_status,
        "processing_job_id": doc.processing_job_id,
        "metadata": doc.metadata_json or {},
        "created_at": doc.created_at.isoformat() if doc.created_at else None,
    }


@router.get("/api/documents")
async def list_documents(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    res = await db.execute(
        select(AceDocument).where(AceDocument.user_id == user.id).order_by(AceDocument.created_at.desc())
    )
    return {"documents": [_serialize_doc(d) for d in res.scalars().all()]}


@router.post("/api/documents/upload", status_code=status.HTTP_201_CREATED)
async def upload_documents(
    files: List[UploadFile] = File(...),
    subject: str = Form("General"),
    instruction: Optional[str] = Form(None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    if not files:
        raise HTTPException(status_code=400, detail="At least one file must be provided.")

    ok_subj, reason_subj = sanitize_and_check_text_for_injection(subject)
    if not ok_subj:
        raise HTTPException(status_code=400, detail=reason_subj)

    uploaded_records: List[Dict[str, Any]] = []
    for upload in files:
        safe_name = os.path.basename(upload.filename or "document.pdf")
        ok_name, reason_name = validate_filename_security(safe_name)
        if not ok_name:
            raise HTTPException(status_code=400, detail=reason_name)

        file_bytes = await upload.read()
        ok_scan, reason_scan = scan_document_bytes(file_bytes, safe_name)
        if not ok_scan:
            raise HTTPException(status_code=400, detail=f"Security check failed for '{safe_name}': {reason_scan}")

        try:
            file_category = get_file_category(safe_name)
        except ExtractionError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        doc_id = str(uuid4())
        user_dir = UPLOAD_DIR / user.id
        user_dir.mkdir(parents=True, exist_ok=True)
        local_path = user_dir / f"{doc_id}_{safe_name}"
        local_path.write_bytes(file_bytes)

        try:
            extraction = extract_document(safe_name, file_bytes)
            segments = extraction.segments
            extracted_segments = [s for s in segments if s.status == "extracted" and s.text.strip()]
            chunks = chunk_segments(extracted_segments)
            raw_text = "\n\n".join(
                f"[{seg.section_label or ('Slide ' + str(seg.slide_number) if seg.slide_number else 'Page ' + str(seg.page_number or 1))}]\n{seg.text}"
                for seg in extracted_segments
            )
            extraction_detail_status = extraction.extraction_status
            extraction_status = "failed" if extraction_detail_status == "failed" else "completed"
            doc_status = "failed" if extraction_detail_status == "failed" else "ready"
            extraction_warnings = extraction.warnings
            empty_pages = extraction.empty_pages
            empty_slides = extraction.empty_slides
            extraction_methods = sorted({s.extraction_method for s in segments if s.extraction_method != "none"})
            extraction_error = "; ".join(extraction_warnings) if extraction_detail_status == "failed" else None
        except ExtractionError as exc:
            segments, chunks, raw_text = [], [], ""
            extraction_detail_status = "failed"
            extraction_status = "failed"
            doc_status = "failed"
            extraction_warnings = [str(exc)]
            empty_pages, empty_slides, extraction_methods = [], [], []
            extraction_error = str(exc)

        pages = {s.page_number for s in segments if s.page_number is not None}
        slides = {s.slide_number for s in segments if s.slide_number is not None}

        doc = AceDocument(
            id=doc_id,
            user_id=user.id,
            title=Path(safe_name).stem,
            subject=subject.strip() or "General",
            file_name=safe_name,
            file_type=file_category,
            storage_path=str(local_path),
            mime_type=upload.content_type or "application/octet-stream",
            file_size=len(file_bytes),
            raw_text=raw_text,
            instruction=instruction,
            status=doc_status,
            extraction_status=extraction_status,
            metadata_json={
                "page_count": len(pages),
                "slide_count": len(slides),
                "chunk_count": len(chunks),
                "extraction_detail_status": extraction_detail_status,
                "extraction_methods": extraction_methods,
                "empty_pages": empty_pages,
                "empty_slides": empty_slides,
                "warnings": extraction_warnings,
                "extraction_error": extraction_error,
            },
        )
        db.add(doc)
        await db.flush()

        for ch in chunks:
            db.add(
                AceDocumentChunk(
                    document_id=doc.id,
                    user_id=user.id,
                    subject=doc.subject,
                    content=ch.content,
                    chunk_index=ch.chunk_index,
                    source_page=ch.page_number,
                    source_slide=ch.slide_number,
                    metadata_json={
                        "section_label": ch.section_label,
                        "token_estimate": ch.token_estimate,
                    },
                )
            )

        await db.commit()
        await db.refresh(doc)
        uploaded_records.append(_serialize_doc(doc))

    return {"uploaded_count": len(uploaded_records), "documents": uploaded_records}


@router.get("/api/documents/{document_id}")
async def get_document(
    document_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    doc = await db.get(AceDocument, document_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=404, detail="Document not found.")
    chunks_res = await db.execute(
        select(AceDocumentChunk)
        .where(AceDocumentChunk.document_id == doc.id, AceDocumentChunk.user_id == user.id)
        .order_by(AceDocumentChunk.chunk_index)
    )
    chunks = [
        {
            "id": ch.id,
            "chunk_index": ch.chunk_index,
            "content": ch.content,
            "source_page": ch.source_page,
            "source_slide": ch.source_slide,
            "metadata": ch.metadata_json or {},
        }
        for ch in chunks_res.scalars().all()
    ]
    return {"document": _serialize_doc(doc), "signed_url": None, "chunks": chunks}


@router.delete("/api/documents/{document_id}")
async def delete_document(
    document_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    doc = await db.get(AceDocument, document_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=404, detail="Document not found.")
    file_name = doc.file_name
    if doc.storage_path and os.path.exists(doc.storage_path):
        try:
            os.remove(doc.storage_path)
        except OSError:
            pass
    await db.delete(doc)
    await db.commit()
    return {"deleted": True, "document_id": document_id, "file_name": file_name}


@router.get("/api/documents/{document_id}/learning")
async def get_document_learning(
    document_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    doc = await db.get(AceDocument, document_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=404, detail="Document not found.")
    src_res = await db.execute(
        select(AceTopicDocumentSource.topic_id).where(
            AceTopicDocumentSource.document_id == doc.id,
            AceTopicDocumentSource.user_id == user.id,
        )
    )
    topic_ids = list({r[0] for r in src_res.all()})
    topics = []
    if topic_ids:
        t_res = await db.execute(select(AceTopic).where(AceTopic.id.in_(topic_ids)))
        topics = [
            {"id": t.id, "title": t.title, "description": t.description, "difficulty": t.difficulty}
            for t in t_res.scalars().all()
        ]
    return {
        "document": {"id": doc.id, "title": doc.title, "file_name": doc.file_name, "file_type": doc.file_type, "subject": doc.subject},
        "topics": topics,
        "modules": [],
        "subjects": [],
    }


# ---------------------------------------------------------------------------
# 2. Processing Jobs (Gemini AI Pipeline)
# ---------------------------------------------------------------------------

class ProcessJobRequest(BaseModel):
    document_ids: Optional[List[str]] = None
    run_async: bool = True


@router.post("/api/jobs/process", status_code=status.HTTP_202_ACCEPTED)
async def start_processing_job(
    payload: ProcessJobRequest,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    if payload.document_ids:
        doc_ids = payload.document_ids
    else:
        docs_res = await db.execute(
            select(AceDocument.id).where(AceDocument.user_id == user.id, AceDocument.extraction_status == "completed")
        )
        doc_ids = [r[0] for r in docs_res.all()]

    if not doc_ids:
        raise HTTPException(status_code=400, detail="No extracted documents found to analyze.")

    fp = compute_fingerprint(doc_ids)
    active_res = await db.execute(
        select(AceProcessingJob)
        .where(AceProcessingJob.user_id == user.id, AceProcessingJob.status.in_(["queued", "processing"]))
        .order_by(AceProcessingJob.created_at.desc())
        .limit(5)
    )
    for existing in active_res.scalars().all():
        if (existing.metadata_json or {}).get("fingerprint") == fp:
            return {
                "job_id": existing.id,
                "status": existing.status,
                "stage": existing.stage,
                "progress": existing.progress,
                "document_ids": doc_ids,
                "deduplicated": True,
            }

    job = AceProcessingJob(
        user_id=user.id,
        status="queued",
        stage="upload",
        progress=0,
        metadata_json={"document_ids": doc_ids, "fingerprint": fp},
        started_at=datetime.utcnow(),
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)

    if payload.run_async:
        background_tasks.add_task(run_intelligence_pipeline, job.id, user.id, doc_ids)
        return {
            "job_id": job.id,
            "status": job.status,
            "stage": job.stage,
            "progress": job.progress,
            "document_ids": doc_ids,
        }

    return await run_intelligence_pipeline(job.id, user.id, doc_ids)


@router.get("/api/jobs/{job_id}")
async def get_job_status(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    job = await db.get(AceProcessingJob, job_id)
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=404, detail="Processing job not found.")
    return {
        "job": {
            "id": job.id,
            "status": job.status,
            "stage": job.stage,
            "progress": job.progress,
            "error_message": job.error_message,
            "metadata": job.metadata_json or {},
        }
    }


@router.post("/api/jobs/{job_id}/retry")
async def retry_job(
    job_id: str,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    job = await db.get(AceProcessingJob, job_id)
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=404, detail="Processing job not found.")
    doc_ids = (job.metadata_json or {}).get("document_ids") or []
    job.status = "queued"
    job.stage = "retrying"
    job.progress = 0
    job.error_message = None
    await db.commit()
    background_tasks.add_task(run_intelligence_pipeline, job.id, user.id, doc_ids)
    return {"job_id": job.id, "status": "queued", "progress": 0}


@router.post("/api/jobs/{job_id}/cancel")
async def cancel_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    job = await db.get(AceProcessingJob, job_id)
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=404, detail="Processing job not found.")
    job.status = "failed"
    job.stage = "cancelled"
    job.error_message = "Cancelled by user."
    await db.commit()
    return {"job_id": job.id, "status": job.status, "stage": job.stage}


# ---------------------------------------------------------------------------
# 3. Learning Space (Subjects -> Modules -> Topics -> Summaries & Flashcards)
# ---------------------------------------------------------------------------

@router.get("/api/learning-space")
async def get_learning_space(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    subjects = list((await db.execute(select(AceSubject).where(AceSubject.user_id == user.id).order_by(AceSubject.sort_order))).scalars().all())
    modules = list((await db.execute(select(AceModule).where(AceModule.user_id == user.id))).scalars().all())
    topics = list((await db.execute(select(AceTopic).where(AceTopic.user_id == user.id))).scalars().all())

    mods_by_subj: Dict[str, int] = {}
    for m in modules:
        mods_by_subj[m.subject_id] = mods_by_subj.get(m.subject_id, 0) + 1
    topics_by_subj: Dict[str, List[str]] = {}
    for t in topics:
        topics_by_subj.setdefault(t.subject_id, []).append(t.id)

    return {
        "subjects": [
            {
                "id": s.id,
                "name": s.name,
                "description": s.description,
                "module_count": mods_by_subj.get(s.id, 0),
                "topic_count": len(topics_by_subj.get(s.id, [])),
                "topic_ids": topics_by_subj.get(s.id, []),
            }
            for s in subjects
        ]
    }


@router.get("/api/learning-space/subjects/{subject_id}")
async def get_subject_modules(subject_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    subj = await db.get(AceSubject, subject_id)
    if not subj or subj.user_id != user.id:
        raise HTTPException(status_code=404, detail="Subject not found.")
    modules = list((await db.execute(select(AceModule).where(AceModule.subject_id == subject_id, AceModule.user_id == user.id).order_by(AceModule.sort_order))).scalars().all())
    topics = list((await db.execute(select(AceTopic).where(AceTopic.subject_id == subject_id, AceTopic.user_id == user.id))).scalars().all())

    topics_by_mod: Dict[str, List[str]] = {}
    direct_topics = []
    for t in topics:
        if t.module_id:
            topics_by_mod.setdefault(t.module_id, []).append(t.id)
        else:
            direct_topics.append({"id": t.id, "title": t.title, "description": t.description, "difficulty": t.difficulty})

    return {
        "subject": {"id": subj.id, "name": subj.name, "description": subj.description},
        "modules": [
            {
                "id": m.id,
                "title": m.title,
                "description": m.description,
                "topic_count": len(topics_by_mod.get(m.id, [])),
                "topic_ids": topics_by_mod.get(m.id, []),
            }
            for m in modules
        ],
        "direct_topics": direct_topics,
    }


@router.get("/api/learning-space/modules/{module_id}")
async def get_module_topics(module_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    mod = await db.get(AceModule, module_id)
    if not mod or mod.user_id != user.id:
        raise HTTPException(status_code=404, detail="Module not found.")
    subj = await db.get(AceSubject, mod.subject_id)
    topics = list((await db.execute(select(AceTopic).where(AceTopic.module_id == module_id, AceTopic.user_id == user.id).order_by(AceTopic.sort_order))).scalars().all())
    return {
        "subject": {"id": subj.id, "name": subj.name} if subj else None,
        "module": {"id": mod.id, "title": mod.title, "description": mod.description},
        "topics": [
            {
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "difficulty": t.difficulty,
                "key_concepts": t.key_concepts or [],
                "is_completed": t.is_completed,
            }
            for t in topics
        ],
    }


@router.get("/api/learning-space/topics/{topic_id}")
async def get_topic_learning_page(topic_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id)
    if not topic or topic.user_id != user.id:
        raise HTTPException(status_code=404, detail="Topic not found.")
    subj = await db.get(AceSubject, topic.subject_id)
    mod = await db.get(AceModule, topic.module_id) if topic.module_id else None

    summary = await generate_topic_learning_content(db, user.id, topic.id, force_regenerate=False)
    src_res = await db.execute(
        select(AceTopicDocumentSource).where(AceTopicDocumentSource.topic_id == topic.id, AceTopicDocumentSource.user_id == user.id)
    )
    srcs = list(src_res.scalars().all())
    doc_ids = list({s.document_id for s in srcs})
    doc_names: Dict[str, str] = {}
    if doc_ids:
        d_res = await db.execute(select(AceDocument).where(AceDocument.id.in_(doc_ids)))
        doc_names = {d.id: d.file_name for d in d_res.scalars().all()}

    sibling_res = await db.execute(
        select(AceTopic.id)
        .where(AceTopic.subject_id == topic.subject_id, AceTopic.user_id == user.id)
        .order_by(AceTopic.sort_order, AceTopic.title)
    )
    sibling_ids = [r[0] for r in sibling_res.all()]
    idx = sibling_ids.index(topic.id) if topic.id in sibling_ids else -1

    return {
        "subject": {"id": subj.id, "name": subj.name} if subj else None,
        "module": {"id": mod.id, "title": mod.title} if mod else None,
        "topic": {
            "id": topic.id,
            "title": topic.title,
            "description": topic.description,
            "difficulty": topic.difficulty,
            "key_concepts": topic.key_concepts or [],
            "subtopics": topic.subtopics or [],
            "completed_subtopics": topic.completed_subtopics or [],
            "is_completed": topic.is_completed,
        },
        "summary": {
            "id": summary.id,
            "title": summary.title,
            "summary_text": summary.summary_text,
            "content": summary.content,
            "flashcards": summary.flashcards or [],
            "generation_model": summary.generation_model,
        } if summary else None,
        "sources": [
            {
                "document_id": s.document_id,
                "document_name": doc_names.get(s.document_id, "Document"),
                "source_page": s.source_page,
                "source_slide": s.source_slide,
                "excerpt": s.excerpt,
            }
            for s in srcs
        ],
        "prev_topic_id": sibling_ids[idx - 1] if idx > 0 else None,
        "next_topic_id": sibling_ids[idx + 1] if 0 <= idx < len(sibling_ids) - 1 else None,
        "completed": topic.is_completed,
    }


@router.post("/api/topics/{topic_id}/generate-learning-content")
async def regenerate_topic_content(topic_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    await generate_topic_learning_content(db, user.id, topic_id, force_regenerate=True)
    return await get_topic_learning_page(topic_id, user, db)


class SubtopicProgressPayload(BaseModel):
    completed_subtopics: List[str] = Field(default_factory=list)


@router.post("/api/topics/{topic_id}/subtopics/progress")
async def update_subtopic_progress(
    topic_id: str,
    payload: SubtopicProgressPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id)
    if not topic or topic.user_id != user.id:
        raise HTTPException(status_code=404, detail="Topic not found.")
    topic.completed_subtopics = payload.completed_subtopics
    await db.commit()
    total = len(topic.subtopics or [])
    done = len(payload.completed_subtopics)
    return {
        "topic_id": topic.id,
        "completed_subtopics": payload.completed_subtopics,
        "completed_count": done,
        "total_count": total,
        "progress_percent": round((done / total) * 100) if total else 0,
    }


@router.post("/api/topics/{topic_id}/complete")
async def mark_topic_complete(topic_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id)
    if not topic or topic.user_id != user.id:
        raise HTTPException(status_code=404, detail="Topic not found.")
    topic.is_completed = True
    await db.commit()
    return {"topic_id": topic.id, "status": "completed"}


# ---------------------------------------------------------------------------
# 4. Assessments & Adaptive Insights + Study Studio Flashcards/Summaries
# ---------------------------------------------------------------------------

@router.get("/api/ace/studio-data")
async def get_studio_data(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    """Return all generated topic summaries, flashcards, and mastery for Study Studio."""
    topics = list((await db.execute(select(AceTopic).where(AceTopic.user_id == user.id).order_by(AceTopic.sort_order))).scalars().all())
    summaries = list((await db.execute(select(AceTopicSummary).where(AceTopicSummary.user_id == user.id))).scalars().all())
    subjects = list((await db.execute(select(AceSubject).where(AceSubject.user_id == user.id))).scalars().all())
    masteries = list((await db.execute(select(AceTopicMastery).where(AceTopicMastery.user_id == user.id))).scalars().all())

    subj_map = {s.id: s.name for s in subjects}
    sum_by_topic = {s.topic_id: s for s in summaries}
    mast_by_topic = {m.topic_id: m.mastery_score for m in masteries if m.topic_id}

    topic_cards = []
    all_flashcards = []
    for t in topics:
        s = sum_by_topic.get(t.id)
        content = (s.content if s else {}) or {}
        flashcards = (s.flashcards if s else []) or []
        for idx, fc in enumerate(flashcards):
            all_flashcards.append({
                "id": f"{t.id}-fc-{idx}",
                "topic_id": t.id,
                "unit": t.title,
                "subject": subj_map.get(t.subject_id, "General"),
                "front": fc.get("front", ""),
                "back": fc.get("back", ""),
                "difficulty": fc.get("difficulty", "medium"),
                "concept_tag": fc.get("concept_tag", t.title),
            })
        topic_cards.append({
            "id": t.id,
            "title": t.title,
            "unit": subj_map.get(t.subject_id, "General"),
            "difficulty": t.difficulty or "medium",
            "mastery": mast_by_topic.get(t.id, 100 if t.is_completed else 0),
            "summary": (s.summary_text if s else t.description) or "",
            "important_points": content.get("important_points", []),
            "key_concepts": t.key_concepts or [],
            "content": content,
        })

    return {"topics": topic_cards, "flashcards": all_flashcards}


class GenerateAssessmentRequest(BaseModel):
    mode: str = "topic"
    subject_id: Optional[str] = None
    module_id: Optional[str] = None
    topic_id: Optional[str] = None
    difficulty: Optional[str] = None
    count: int = Field(default=5, ge=1, le=15)
    question_types: Optional[List[str]] = None


class AnswerSubmissionItem(BaseModel):
    question_id: str
    selected_answer: str
    response_time_ms: int = 0


class SubmitAssessmentRequest(BaseModel):
    session_id: str
    time_spent_seconds: int = 0
    answers: List[AnswerSubmissionItem]


@router.post("/api/assessments/generate")
async def create_assessment(
    payload: GenerateAssessmentRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    return await generate_quiz_session(
        db=db,
        user_id=user.id,
        mode=payload.mode,
        subject_id=payload.subject_id,
        module_id=payload.module_id,
        topic_id=payload.topic_id,
        difficulty=payload.difficulty,
        count=payload.count,
        question_types=payload.question_types,
    )


@router.post("/api/assessments/submit")
async def submit_assessment(
    payload: SubmitAssessmentRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    return await submit_quiz_session(
        db=db,
        user_id=user.id,
        session_id=payload.session_id,
        answers=[a.model_dump() for a in payload.answers],
        time_spent_seconds=payload.time_spent_seconds,
    )


@router.get("/api/assessments/results/{attempt_id}")
async def get_result(
    attempt_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    return await get_assessment_result(db, user.id, attempt_id)


@router.get("/api/adaptive/insights")
async def adaptive_insights(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await get_adaptive_insights(db, user.id)


@router.get("/api/ace/exam-quiz")
async def get_saved_exam_quiz(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    """Return all quiz questions already generated and saved in the database across all uploaded PDFs (no PDF re-analysis)."""
    subjects = {s.id: s.name for s in (await db.execute(select(AceSubject).where(AceSubject.user_id == user.id))).scalars().all()}
    topics = {t.id: t for t in (await db.execute(select(AceTopic).where(AceTopic.user_id == user.id))).scalars().all()}
    summaries = list((await db.execute(select(AceTopicSummary).where(AceTopicSummary.user_id == user.id))).scalars().all())
    session_qs = list((await db.execute(select(AceQuizSessionQuestion).where(AceQuizSessionQuestion.user_id == user.id))).scalars().all())

    questions: List[Dict[str, Any]] = []
    seen_texts = set()

    for s in summaries:
        topic = topics.get(s.topic_id)
        subj_name = subjects.get(s.subject_id, "General")
        for idx, q in enumerate(s.quiz_questions or []):
            q_text = (q.get("question") or "").strip()
            if not q_text or q_text.lower() in seen_texts:
                continue
            seen_texts.add(q_text.lower())
            questions.append({
                "id": f"sum-{s.id}-{idx}",
                "topic_id": s.topic_id,
                "topic_title": topic.title if topic else s.title,
                "subject_name": subj_name,
                "question": q_text,
                "options": q.get("options") or [],
                "correct_answer": q.get("correct_answer") or "",
                "explanation": q.get("explanation") or "",
                "concept_tag": q.get("concept_tag") or (topic.title if topic else "Core Concept"),
                "difficulty": q.get("difficulty") or "medium",
            })

    for sq in session_qs:
        q_text = (sq.question_text or "").strip()
        if not q_text or q_text.lower() in seen_texts:
            continue
        seen_texts.add(q_text.lower())
        topic = topics.get(sq.topic_id) if sq.topic_id else None
        questions.append({
            "id": f"sq-{sq.id}",
            "topic_id": sq.topic_id,
            "topic_title": topic.title if topic else "Topic Quiz",
            "subject_name": subjects.get(topic.subject_id, "General") if topic else "General",
            "question": q_text,
            "options": sq.options or [],
            "concept_tag": sq.concept_tag or "Core Concept",
            "difficulty": "medium",
        })

    return {"total": len(questions), "questions": questions}


class ExamQuizAnswer(BaseModel):
    id: str
    selected_answer: str = ""


class ExamQuizSubmitRequest(BaseModel):
    answers: List[ExamQuizAnswer]
    time_spent_seconds: int = 0


@router.post("/api/ace/exam-quiz/submit")
async def submit_saved_exam_quiz(
    payload: ExamQuizSubmitRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Grade answers against already-saved DB quiz questions and record exam attempt."""
    summaries = list((await db.execute(select(AceTopicSummary).where(AceTopicSummary.user_id == user.id))).scalars().all())
    session_qs = list((await db.execute(select(AceQuizSessionQuestion).where(AceQuizSessionQuestion.user_id == user.id))).scalars().all())

    answer_key: Dict[str, Dict[str, Any]] = {}
    for s in summaries:
        for idx, q in enumerate(s.quiz_questions or []):
            answer_key[f"sum-{s.id}-{idx}"] = {
                "question": q.get("question", ""),
                "correct_answer": q.get("correct_answer", ""),
                "explanation": q.get("explanation", ""),
                "concept_tag": q.get("concept_tag", s.title),
                "topic_id": s.topic_id,
            }
    for sq in session_qs:
        answer_key[f"sq-{sq.id}"] = {
            "question": sq.question_text,
            "correct_answer": sq.correct_answer,
            "explanation": sq.explanation or "",
            "concept_tag": sq.concept_tag or "Core Concept",
            "topic_id": sq.topic_id,
        }

    graded = []
    correct_count = 0
    for ans in payload.answers:
        meta = answer_key.get(ans.id)
        if not meta:
            continue
        is_correct = ans.selected_answer.strip().lower() == (meta["correct_answer"] or "").strip().lower()
        if is_correct:
            correct_count += 1
        graded.append({
            "id": ans.id,
            "question": meta["question"],
            "user_answer": ans.selected_answer,
            "correct_answer": meta["correct_answer"],
            "is_correct": is_correct,
            "explanation": meta["explanation"],
            "concept_tag": meta["concept_tag"],
        })

    total = max(len(graded), 1)
    score_percent = round((correct_count / total) * 100)
    xp_earned = correct_count * 15 + (25 if score_percent >= 80 else 0)

    db.add(
        AceQuizAttempt(
            user_id=user.id,
            subject="All Uploaded PDFs",
            topic="Combined Exam Quiz",
            difficulty="mixed",
            score=score_percent,
            total_questions=len(graded),
            xp_earned=xp_earned,
            time_spent_seconds=payload.time_spent_seconds,
        )
    )
    await db.commit()

    return {
        "score_percent": score_percent,
        "correct_count": correct_count,
        "total_questions": len(graded),
        "xp_earned": xp_earned,
        "questions": graded,
    }


# ---------------------------------------------------------------------------
# 5. Agentic AI Tutor
# ---------------------------------------------------------------------------

class StartTutorRequest(BaseModel):
    topic_id: str
    attempt_id: Optional[str] = None
    force_new: bool = False
    practice_all_concepts: bool = False


class AnswerTutorRequest(BaseModel):
    session_id: str
    student_answer: str


class AskTutorRequest(BaseModel):
    topic_id: Optional[str] = None
    session_id: Optional[str] = None
    message: str
    history: List[Dict[str, Any]] = Field(default_factory=list)


@router.get("/api/tutor/topics")
async def list_tutor_topics(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await get_tutor_topics_overview(db, user.id)


@router.get("/api/tutor/session")
async def get_tutor_session(
    topic_id: str = Query(...),
    attempt_id: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    return await get_topic_tutor_session(db, user.id, topic_id, attempt_id)


@router.post("/api/tutor/start")
async def start_tutor(payload: StartTutorRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await start_topic_tutor(
        db,
        user.id,
        payload.topic_id,
        attempt_id=payload.attempt_id,
        force_new=payload.force_new,
        practice_all_concepts=payload.practice_all_concepts,
    )


@router.post("/api/tutor/answer")
async def submit_tutor_answer(payload: AnswerTutorRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await submit_topic_answer(db, user.id, payload.session_id, payload.student_answer)


@router.post("/api/tutor/ask")
async def ask_tutor(payload: AskTutorRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await ask_topic_clarification(
        db, user.id, payload.topic_id, payload.session_id, payload.message, payload.history
    )


@router.get("/api/tutor/report/{session_id}")
async def tutor_report(session_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await get_session_report(db, user.id, session_id)


# ---------------------------------------------------------------------------
# 6. Connected Knowledge Network
# ---------------------------------------------------------------------------

@router.get("/api/knowledge-network")
async def knowledge_network(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await get_knowledge_network(db, user.id)


# ---------------------------------------------------------------------------
# 7. Diagram Practice & Vision Evaluation
# ---------------------------------------------------------------------------

class PracticeStartRequest(BaseModel):
    topic_id: str
    reference_diagram_id: str
    reference_diagram: Optional[Dict[str, Any]] = None


class DiagramEvaluateRequest(BaseModel):
    attempt_id: Optional[str] = None
    topic_id: str
    reference_diagram: Dict[str, Any]
    image_base64: str
    strokes: List[Dict[str, Any]] = Field(default_factory=list)


@router.get("/api/diagrams/topics")
async def diagram_topics(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await get_diagram_topics(db, user.id)


@router.get("/api/modules/{module_id}/diagrams")
async def module_diagrams(module_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    return await get_module_diagrams(db, user.id, module_id)


@router.post("/api/diagrams/practice/start")
async def start_diagram_practice(payload: PracticeStartRequest) -> Dict[str, Any]:
    return {
        "attempt_id": str(uuid4()),
        "topic_id": payload.topic_id,
        "reference_diagram_id": payload.reference_diagram_id,
    }


@router.post("/api/diagrams/evaluate")
async def evaluate_student_diagram(
    payload: DiagramEvaluateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    return await evaluate_diagram(
        db, user.id, payload.topic_id, payload.reference_diagram, payload.image_base64, payload.strokes
    )
