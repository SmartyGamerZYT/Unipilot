"""AI Diagram Practice & Vision Evaluation service."""

import asyncio
import base64
from typing import Any, Dict, List
from uuid import uuid4

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.ace_models import AceDiagramAttempt, AceModule, AceSubject, AceTopic
from backend.app.services.ace.gemini_client import generate_structured_json, generate_vision_json


class ReferenceDiagramAI(BaseModel):
    title: str
    category: str = "architecture"
    components: List[str] = Field(default_factory=list)
    labels: List[str] = Field(default_factory=list)
    description: str


class DiagramCriteriaAI(BaseModel):
    components: int = Field(ge=0, le=100)
    connections: int = Field(ge=0, le=100)
    labels: int = Field(ge=0, le=100)
    arrow_directions: int = Field(ge=0, le=100)
    structure: int = Field(ge=0, le=100)


class DiagramEvaluationAI(BaseModel):
    score: int = Field(ge=0, le=100)
    criteria: DiagramCriteriaAI
    summary: str
    correct_components: List[str] = Field(default_factory=list)
    missing_components: List[str] = Field(default_factory=list)
    structural_issues: List[str] = Field(default_factory=list)
    suggestions: List[str] = Field(default_factory=list)


async def get_diagram_topics(db: AsyncSession, user_id: str) -> Dict[str, Any]:
    subjects = list((await db.execute(select(AceSubject).where(AceSubject.user_id == user_id).order_by(AceSubject.sort_order))).scalars().all())
    modules = list((await db.execute(select(AceModule).where(AceModule.user_id == user_id).order_by(AceModule.sort_order))).scalars().all())
    topics = list((await db.execute(select(AceTopic).where(AceTopic.user_id == user_id).order_by(AceTopic.sort_order))).scalars().all())

    topics_by_mod: Dict[str, List[Dict[str, Any]]] = {}
    for t in topics:
        if t.module_id:
            topics_by_mod.setdefault(t.module_id, []).append({
                "id": t.id,
                "title": t.title,
                "difficulty": t.difficulty or "medium",
            })

    mods_by_subj: Dict[str, List[Dict[str, Any]]] = {}
    for m in modules:
        mods_by_subj.setdefault(m.subject_id, []).append({
            "id": m.id,
            "title": m.title,
            "topics": topics_by_mod.get(m.id, []),
        })

    return {
        "subjects": [
            {"id": s.id, "title": s.name, "modules": mods_by_subj.get(s.id, [])}
            for s in subjects
        ]
    }


async def get_module_diagrams(db: AsyncSession, user_id: str, module_id: str) -> Dict[str, Any]:
    mod = await db.get(AceModule, module_id)
    if not mod or mod.user_id != user_id:
        return {"module_id": module_id, "diagrams": []}
    topics = list((await db.execute(select(AceTopic).where(AceTopic.module_id == module_id, AceTopic.user_id == user_id))).scalars().all())
    diagrams = []
    for t in topics[:6]:
        try:
            prompt = (
                f"Create a clear diagram specification for the student topic '{t.title}'.\n"
                f"Description: {t.description or ''}\nConcepts: {', '.join(t.key_concepts or [])}\n"
                "List the key components, labels, and a concise structural description."
            )
            ref_ai, _ = await asyncio.to_thread(generate_structured_json, prompt, ReferenceDiagramAI)
            diagrams.append({
                "id": f"diag-{t.id}",
                "topic_id": t.id,
                "topic_title": t.title,
                "title": ref_ai.title,
                "category": ref_ai.category,
                "components": ref_ai.components,
                "labels": ref_ai.labels,
                "description": ref_ai.description,
                "image_url": "",
                "external_source_url": "",
                "source_title": "AI Reference Blueprint",
                "author": "Gemini Curriculum",
                "license": "Educational",
                "license_url": "",
                "license_unclear": False,
                "verified": True,
            })
        except Exception:
            diagrams.append({
                "id": f"diag-{t.id}",
                "topic_id": t.id,
                "topic_title": t.title,
                "title": f"{t.title} Diagram",
                "category": "concept",
                "components": (t.key_concepts or [t.title])[:5],
                "labels": (t.key_concepts or [t.title])[:5],
                "description": t.description or f"Draw the core architecture and flow of {t.title}.",
                "image_url": "",
                "external_source_url": "",
                "source_title": "Topic Blueprint",
                "author": "UniPilot",
                "license": "Educational",
                "license_url": "",
                "license_unclear": False,
                "verified": True,
            })
    return {"module_id": module_id, "diagrams": diagrams}


async def evaluate_diagram(
    db: AsyncSession,
    user_id: str,
    topic_id: str,
    reference_diagram: Dict[str, Any],
    image_base64: str,
    strokes: List[Dict[str, Any]],
) -> Dict[str, Any]:
    topic = await db.get(AceTopic, topic_id)
    topic_title = topic.title if topic else reference_diagram.get("topic_title", "Diagram")

    raw_b64 = image_base64.split(",", 1)[-1]
    image_bytes = base64.b64decode(raw_b64)

    prompt = (
        f"Evaluate this student-drawn diagram for '{topic_title}'.\n"
        f"Reference Title: {reference_diagram.get('title', topic_title)}\n"
        f"Expected Components: {', '.join(reference_diagram.get('components', []))}\n"
        f"Expected Labels: {', '.join(reference_diagram.get('labels', []))}\n"
        f"Reference Description: {reference_diagram.get('description', '')}\n\n"
        "Score 0-100 overall and per criterion (components, connections, labels, arrow_directions, structure). "
        "List correct_components, missing_components, structural_issues, and actionable suggestions."
    )
    eval_ai, _ = await asyncio.to_thread(
        generate_vision_json,
        prompt,
        image_bytes,
        "image/png",
        DiagramEvaluationAI,
    )

    xp = max(10, round(eval_ai.score / 2))
    attempt = AceDiagramAttempt(
        user_id=user_id,
        topic_id=topic.id if topic else None,
        topic=topic_title,
        target_diagram_json=reference_diagram,
        user_diagram_json={"strokes_count": len(strokes)},
        ai_feedback=eval_ai.model_dump(),
        score=float(eval_ai.score),
        xp_earned=xp,
    )
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)

    return {
        "attempt_id": attempt.id,
        "topic_id": topic_id,
        "topic": topic_title,
        "storage_path": "",
        "score": eval_ai.score,
        "xp_earned": xp,
        "criteria": eval_ai.criteria.model_dump(),
        "summary": eval_ai.summary,
        "correct_components": eval_ai.correct_components,
        "missing_components": eval_ai.missing_components,
        "structural_issues": eval_ai.structural_issues,
        "suggestions": eval_ai.suggestions,
    }
