import json
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user, require_admin
from backend.app.models.subscription import SubscriptionRequest
from backend.app.models.user import User

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])

PLAN_PRICES = {
    "1 month": "₹299",
    "3 months": "₹799",
    "1 year": "₹2,999",
}


class SubscriptionCreateRequest(BaseModel):
    plan: str
    price: Optional[str] = ""
    payment_note: Optional[str] = ""


def _serialize(req: SubscriptionRequest) -> dict:
    return {
        "id": req.id,
        "user_id": req.user_id,
        "user_name": req.user_name,
        "user_email": req.user_email,
        "plan": req.plan,
        "price": req.price,
        "payment_note": req.payment_note or "",
        "status": req.status,
        "created_at": req.created_at.isoformat() if req.created_at else None,
        "reviewed_at": req.reviewed_at.isoformat() if req.reviewed_at else None,
    }


@router.post("/request")
async def create_subscription_request(
    payload: SubscriptionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    plan = (payload.plan or "").strip()
    if plan not in PLAN_PRICES:
        raise HTTPException(status_code=400, detail="Invalid subscription plan selected.")

    # Reuse or replace existing pending request for the same user
    existing_stmt = select(SubscriptionRequest).where(
        SubscriptionRequest.user_id == current_user.id,
        SubscriptionRequest.status == "pending",
    )
    existing = (await db.execute(existing_stmt)).scalars().first()
    if existing:
        existing.plan = plan
        existing.price = PLAN_PRICES[plan]
        existing.payment_note = (payload.payment_note or "").strip()
        existing.created_at = datetime.utcnow()
        await db.commit()
        await db.refresh(existing)
        return _serialize(existing)

    req = SubscriptionRequest(
        user_id=current_user.id,
        user_name=current_user.name or "Student",
        user_email=current_user.email,
        plan=plan,
        price=PLAN_PRICES[plan],
        payment_note=(payload.payment_note or "").strip(),
        status="pending",
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)
    return _serialize(req)


@router.get("/my")
async def get_my_subscriptions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(SubscriptionRequest)
        .where(SubscriptionRequest.user_id == current_user.id)
        .order_by(SubscriptionRequest.created_at.desc())
    )
    rows = (await db.execute(stmt)).scalars().all()
    latest = rows[0] if rows else None
    active = next((r for r in rows if r.status == "approved"), None)
    return {
        "latest": _serialize(latest) if latest else None,
        "active": _serialize(active) if active else None,
        "history": [_serialize(r) for r in rows],
    }


@router.get("/requests")
async def list_subscription_requests(
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(SubscriptionRequest).order_by(SubscriptionRequest.created_at.desc())
    rows = (await db.execute(stmt)).scalars().all()
    return [_serialize(r) for r in rows]


@router.post("/requests/{request_id}/approve")
async def approve_subscription_request(
    request_id: str,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(SubscriptionRequest).where(SubscriptionRequest.id == request_id)
    req = (await db.execute(stmt)).scalars().first()
    if not req:
        raise HTTPException(status_code=404, detail="Subscription request not found.")

    req.status = "approved"
    req.reviewed_at = datetime.utcnow()

    user_stmt = select(User).where(User.id == req.user_id)
    target_user = (await db.execute(user_stmt)).scalars().first()
    if target_user:
        try:
            extra = json.loads(target_user.profile_extra or "{}")
        except Exception:
            extra = {}
        extra["subscriptionPlan"] = req.plan
        extra["subscriptionStatus"] = "active"
        extra["subscriptionApprovedAt"] = req.reviewed_at.isoformat()
        target_user.profile_extra = json.dumps(extra)

    await db.commit()
    await db.refresh(req)
    return _serialize(req)


@router.post("/requests/{request_id}/reject")
async def reject_subscription_request(
    request_id: str,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(SubscriptionRequest).where(SubscriptionRequest.id == request_id)
    req = (await db.execute(stmt)).scalars().first()
    if not req:
        raise HTTPException(status_code=404, detail="Subscription request not found.")

    req.status = "rejected"
    req.reviewed_at = datetime.utcnow()
    await db.commit()
    await db.refresh(req)
    return _serialize(req)
