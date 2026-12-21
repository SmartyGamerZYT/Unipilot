import json
import re
from datetime import datetime
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user
from backend.app.models.portfolio import PublishedPortfolio
from backend.app.models.user import User

router = APIRouter(prefix="/portfolio", tags=["Public Portfolio Hosting"])


class PublishPortfolioRequest(BaseModel):
    slug: str
    data: Dict[str, Any]


def _normalize_slug(raw: str) -> str:
    slug = re.sub(r"[^a-z0-9-]", "", (raw or "").strip().lower())
    return slug[:64].strip("-")


@router.post("/publish")
async def publish_portfolio(
    payload: PublishPortfolioRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    slug = _normalize_slug(payload.slug)
    if not slug:
        raise HTTPException(status_code=400, detail="Please choose a valid portfolio URL slug.")

    existing_stmt = select(PublishedPortfolio).where(PublishedPortfolio.slug == slug)
    existing = (await db.execute(existing_stmt)).scalars().first()
    if existing and existing.user_id != current_user.id:
        raise HTTPException(status_code=409, detail="That portfolio URL is already taken. Try another slug.")

    serialized = json.dumps(payload.data)
    if existing:
        existing.data = serialized
        existing.updated_at = datetime.utcnow()
        row = existing
    else:
        row = PublishedPortfolio(
            slug=slug,
            user_id=current_user.id,
            data=serialized,
            updated_at=datetime.utcnow(),
        )
        db.add(row)

    await db.commit()
    await db.refresh(row)
    return {
        "slug": row.slug,
        "url": f"/u/{row.slug}",
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
    }


@router.get("/public/{slug}")
async def get_public_portfolio(
    slug: str,
    db: AsyncSession = Depends(get_db),
):
    clean = _normalize_slug(slug)
    stmt = select(PublishedPortfolio).where(PublishedPortfolio.slug == clean)
    row = (await db.execute(stmt)).scalars().first()
    if not row:
        raise HTTPException(status_code=404, detail="Published portfolio not found.")

    try:
        data = json.loads(row.data or "{}")
    except Exception:
        data = {}

    return {
        "slug": row.slug,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "data": data,
    }
