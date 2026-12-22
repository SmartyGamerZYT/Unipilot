"""Connected Knowledge Network service: builds nodes, edges, recommendations, and gap analysis."""

from typing import Any, Dict, List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.ace_models import (
    AceDocument,
    AceKnowledgeEdge,
    AceModule,
    AceSubject,
    AceTopic,
    AceTopicDocumentSource,
    AceTopicMastery,
)
from backend.app.services.ace.intelligence_pipeline import build_and_save_knowledge_edges


async def get_knowledge_network(db: AsyncSession, user_id: str) -> Dict[str, Any]:
    subjects_res = await db.execute(select(AceSubject).where(AceSubject.user_id == user_id).order_by(AceSubject.sort_order))
    subjects = list(subjects_res.scalars().all())
    subj_map = {s.id: s.name for s in subjects}

    mods_res = await db.execute(select(AceModule).where(AceModule.user_id == user_id))
    mod_map = {m.id: m.title for m in mods_res.scalars().all()}

    topics_res = await db.execute(select(AceTopic).where(AceTopic.user_id == user_id).order_by(AceTopic.sort_order))
    topics = list(topics_res.scalars().all())

    if not topics:
        return {
            "nodes": [],
            "edges": [],
            "recommendations": [],
            "knowledge_gaps": [],
            "subjects": [],
            "stats": {
                "total_topics": 0,
                "total_connections": 0,
                "mastered_count": 0,
                "documents_connected": 0,
                "gaps_count": 0,
            },
        }

    edges_res = await db.execute(select(AceKnowledgeEdge).where(AceKnowledgeEdge.user_id == user_id))
    edge_rows = list(edges_res.scalars().all())
    if not edge_rows and len(topics) >= 2:
        edge_rows = await build_and_save_knowledge_edges(db, user_id)

    mastery_res = await db.execute(select(AceTopicMastery).where(AceTopicMastery.user_id == user_id))
    mastery_by_topic = {m.topic_id: m for m in mastery_res.scalars().all() if m.topic_id}

    src_res = await db.execute(select(AceTopicDocumentSource).where(AceTopicDocumentSource.user_id == user_id))
    sources = list(src_res.scalars().all())
    doc_ids = list({s.document_id for s in sources})
    doc_map: Dict[str, str] = {}
    if doc_ids:
        d_res = await db.execute(select(AceDocument).where(AceDocument.id.in_(doc_ids)))
        doc_map = {d.id: d.file_name for d in d_res.scalars().all()}

    sources_by_topic: Dict[str, List[Dict[str, Any]]] = {}
    for s in sources:
        sources_by_topic.setdefault(s.topic_id, []).append({
            "id": s.document_id,
            "name": doc_map.get(s.document_id, "Note"),
            "page": s.source_page,
            "slide": s.source_slide,
        })

    prereqs_for: Dict[str, List[str]] = {}
    unlocks_for: Dict[str, int] = {}
    for e in edge_rows:
        if e.relation_type == "prerequisite_of":
            prereqs_for.setdefault(e.target_topic_id, []).append(e.source_topic_id)
            unlocks_for[e.source_topic_id] = unlocks_for.get(e.source_topic_id, 0) + 1

    nodes: List[Dict[str, Any]] = []
    node_status_map: Dict[str, str] = {}
    mastered_count = 0
    for t in topics:
        mast = mastery_by_topic.get(t.id)
        score = mast.mastery_score if mast else 0
        if t.is_completed or score >= 80:
            status = "mastered"
            mastered_count += 1
        elif mast and score < 50:
            status = "weak"
        elif mast:
            status = "learning"
        else:
            status = "available"
        node_status_map[t.id] = status
        nodes.append({
            "id": t.id,
            "title": t.title,
            "description": t.description or "",
            "subject_id": t.subject_id,
            "subject_title": subj_map.get(t.subject_id, "General"),
            "module_id": t.module_id,
            "module_title": mod_map.get(t.module_id, "Module") if t.module_id else "Module",
            "difficulty": t.difficulty or "medium",
            "sort_order": t.sort_order or 0,
            "mastery_score": score,
            "status": status,
            "source_documents": sources_by_topic.get(t.id, []),
        })

    edges = [
        {
            "id": e.id,
            "source": e.source_topic_id,
            "target": e.target_topic_id,
            "type": "prerequisite" if e.relation_type == "prerequisite_of" else "related",
            "relation_type": e.relation_type,
            "reason": e.reason or "",
        }
        for e in edge_rows
    ]

    recommendations = []
    knowledge_gaps = []
    for n in nodes:
        if n["status"] != "mastered":
            prereqs = prereqs_for.get(n["id"], [])
            unmet = [p for p in prereqs if node_status_map.get(p) != "mastered"]
            ready = len(unmet) == 0
            recommendations.append({
                "topic_id": n["id"],
                "title": n["title"],
                "subject_title": n["subject_title"],
                "module_title": n["module_title"],
                "difficulty": n["difficulty"],
                "mastery_score": n["mastery_score"],
                "ready": ready,
                "unlocks_count": unlocks_for.get(n["id"], 0),
                "reason": "All prerequisites mastered — ready to study!" if ready else "Builds on earlier foundational topics.",
            })
            if n["status"] == "weak":
                knowledge_gaps.append({
                    "topic_id": n["id"],
                    "title": n["title"],
                    "subject_title": n["subject_title"],
                    "gap_type": "weak_concept",
                    "mastery_score": n["mastery_score"],
                    "message": f"Mastery at {n['mastery_score']}% — review summary and practice quiz.",
                })

    recommendations.sort(key=lambda r: (not r["ready"], -r["unlocks_count"], r["mastery_score"]))

    return {
        "nodes": nodes,
        "edges": edges,
        "recommendations": recommendations[:6],
        "knowledge_gaps": knowledge_gaps[:6],
        "subjects": [{"id": s.id, "title": s.name} for s in subjects],
        "stats": {
            "total_topics": len(nodes),
            "total_connections": len(edges),
            "mastered_count": mastered_count,
            "documents_connected": len(doc_ids),
            "gaps_count": len(knowledge_gaps),
        },
    }
