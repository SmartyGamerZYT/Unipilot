"""Live VC Peer Help, WebSocket Signaling & Whiteboard Room, and Student Credit Wallet."""

import json
import random
import string
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user
from backend.app.models.ace_models import AceDocument, AceSubject, AceTopic
from backend.app.models.user import User
from backend.app.models.vc_models import VcCreditTransaction, VcCreditWallet, VcHelpRequest

router = APIRouter(prefix="/api/vc", tags=["Live VC & Credits"])


# ---------------------------------------------------------------------------
# WebSocket Room Manager (WebRTC Signaling + Shared Whiteboard + Chat)
# ---------------------------------------------------------------------------

class _VcRoomManager:
    def __init__(self) -> None:
        self.rooms: Dict[str, List[WebSocket]] = {}

    async def connect(self, vc_code: str, ws: WebSocket) -> None:
        await ws.accept()
        self.rooms.setdefault(vc_code, []).append(ws)
        await self.broadcast(vc_code, {"type": "peer-joined", "peers": len(self.rooms[vc_code])}, sender=ws)

    def disconnect(self, vc_code: str, ws: WebSocket) -> None:
        conns = self.rooms.get(vc_code, [])
        if ws in conns:
            conns.remove(ws)
        if not conns and vc_code in self.rooms:
            del self.rooms[vc_code]

    async def broadcast(self, vc_code: str, payload: Dict[str, Any], sender: Optional[WebSocket] = None) -> None:
        conns = list(self.rooms.get(vc_code, []))
        text = json.dumps(payload)
        for conn in conns:
            if conn is sender:
                continue
            try:
                await conn.send_text(text)
            except Exception:
                pass


_room_manager = _VcRoomManager()


@router.websocket("/ws/{vc_code}")
async def vc_websocket_endpoint(websocket: WebSocket, vc_code: str):
    clean_code = vc_code.strip().upper()
    await _room_manager.connect(clean_code, websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except Exception:
                continue
            await _room_manager.broadcast(clean_code, data, sender=websocket)
    except WebSocketDisconnect:
        _room_manager.disconnect(clean_code, websocket)
        await _room_manager.broadcast(clean_code, {"type": "peer-left"})


# ---------------------------------------------------------------------------
# Helpers & Schemas
# ---------------------------------------------------------------------------

def _gen_vc_code() -> str:
    return "VC-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


async def _get_or_create_wallet(db: AsyncSession, user_id: str) -> VcCreditWallet:
    wallet = await db.get(VcCreditWallet, user_id)
    if not wallet:
        wallet = VcCreditWallet(user_id=user_id, balance=100, earned_credits=0)
        db.add(wallet)
        await db.commit()
        await db.refresh(wallet)
    return wallet


def _serialize_request(r: VcHelpRequest, current_user_id: str) -> Dict[str, Any]:
    targets = r.target_user_ids or []
    return {
        "id": r.id,
        "requester_id": r.requester_id,
        "requester_name": r.requester_name,
        "topic": r.topic,
        "subject": r.subject,
        "description": r.description,
        "status": r.status,
        "matched_library": current_user_id in targets,
        "matched_count": len(targets),
        "accepted_by_id": r.accepted_by_id,
        "accepted_by_name": r.accepted_by_name,
        "scheduled_date": r.scheduled_date,
        "scheduled_slot": r.scheduled_slot,
        "vc_code": r.vc_code,
        "credits_awarded": r.credits_awarded or 0,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


class CreateHelpRequestPayload(BaseModel):
    topic: str
    subject: str = "General"
    description: str = ""


class AcceptHelpRequestPayload(BaseModel):
    scheduled_date: str
    scheduled_slot: str


class WalletAmountPayload(BaseModel):
    amount: int = Field(ge=1, le=50000)
    payout_method: Optional[str] = None


class TipCreditsPayload(BaseModel):
    amount: int = Field(ge=1, le=10000)


# ---------------------------------------------------------------------------
# Topics & Help Requests Endpoints
# ---------------------------------------------------------------------------

@router.get("/topics")
async def get_vc_topics(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    topics = list((await db.execute(select(AceTopic).where(AceTopic.user_id == user.id))).scalars().all())
    subjects = {s.id: s.name for s in (await db.execute(select(AceSubject).where(AceSubject.user_id == user.id))).scalars().all()}
    docs = list((await db.execute(select(AceDocument).where(AceDocument.user_id == user.id))).scalars().all())
    items = [
        {"id": t.id, "topic": t.title, "subject": subjects.get(t.subject_id, "General")}
        for t in topics
    ]
    for d in docs:
        items.append({"id": d.id, "topic": d.title or d.file_name, "subject": d.subject or "General"})
    return {"topics": items}


@router.post("/requests")
async def create_help_request(
    payload: CreateHelpRequestPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    topic_clean = payload.topic.strip()
    if not topic_clean:
        raise HTTPException(status_code=400, detail="Topic is required.")

    # Find all OTHER users who have a matching topic or document in their Document Library
    needle = topic_clean.lower()
    words = [w for w in needle.split() if len(w) >= 3]

    matched_users = set()
    all_topics = list((await db.execute(select(AceTopic).where(AceTopic.user_id != user.id))).scalars().all())
    for t in all_topics:
        hay = f"{t.title} {t.description or ''} {' '.join(t.key_concepts or [])}".lower()
        if needle in hay or (words and any(w in hay for w in words)):
            matched_users.add(t.user_id)

    all_docs = list((await db.execute(select(AceDocument).where(AceDocument.user_id != user.id))).scalars().all())
    for d in all_docs:
        hay = f"{d.title or ''} {d.file_name} {d.subject or ''} {(d.raw_text or '')[:1500]}".lower()
        if needle in hay or (words and any(w in hay for w in words)):
            matched_users.add(d.user_id)

    req = VcHelpRequest(
        requester_id=user.id,
        requester_name=user.name or "Student",
        topic=topic_clean,
        subject=payload.subject.strip() or "General",
        description=payload.description.strip(),
        status="open",
        target_user_ids=sorted(matched_users),
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)
    return {"request": _serialize_request(req, user.id), "notified_count": len(matched_users)}


@router.get("/requests")
async def list_help_requests(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    all_reqs = list((await db.execute(select(VcHelpRequest).order_by(VcHelpRequest.created_at.desc()))).scalars().all())

    incoming = []
    my_requests = []
    accepted_by_me = []

    for r in all_reqs:
        ser = _serialize_request(r, user.id)
        if r.requester_id == user.id:
            my_requests.append(ser)
        elif r.accepted_by_id == user.id:
            accepted_by_me.append(ser)
        elif r.status == "open":
            targets = r.target_user_ids or []
            # Show if user has the same topic in their Document Library, or if no specific library matches existed yet (open peer pool)
            if not targets or user.id in targets:
                incoming.append(ser)

    return {
        "incoming": incoming,
        "my_requests": my_requests,
        "accepted_by_me": accepted_by_me,
    }


@router.post("/requests/{request_id}/accept")
async def accept_help_request(
    request_id: str,
    payload: AcceptHelpRequestPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    req = await db.get(VcHelpRequest, request_id)
    if not req:
        raise HTTPException(status_code=404, detail="Help request not found.")
    if req.requester_id == user.id:
        raise HTTPException(status_code=400, detail="You cannot accept your own request.")
    if req.status != "open":
        raise HTTPException(status_code=409, detail="This request has already been accepted.")

    req.status = "accepted"
    req.accepted_by_id = user.id
    req.accepted_by_name = user.name or "Peer Teacher"
    req.scheduled_date = payload.scheduled_date.strip()
    req.scheduled_slot = payload.scheduled_slot.strip()
    req.vc_code = _gen_vc_code()

    await db.commit()
    await db.refresh(req)
    return {"request": _serialize_request(req, user.id)}


@router.post("/requests/{request_id}/tip")
async def tip_teacher_credits(
    request_id: str,
    payload: TipCreditsPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    req = await db.get(VcHelpRequest, request_id)
    if not req or not req.accepted_by_id:
        raise HTTPException(status_code=404, detail="Accepted VC session not found.")
    if req.requester_id != user.id:
        raise HTTPException(status_code=403, detail="Only the learner who asked for help can award credits.")

    learner_wallet = await _get_or_create_wallet(db, user.id)
    if learner_wallet.balance < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient credits. Please purchase more credits first.")

    teacher_wallet = await _get_or_create_wallet(db, req.accepted_by_id)

    learner_wallet.balance -= payload.amount
    teacher_wallet.balance += payload.amount
    teacher_wallet.earned_credits += payload.amount
    req.credits_awarded = (req.credits_awarded or 0) + payload.amount
    req.status = "completed"

    db.add(VcCreditTransaction(
        user_id=user.id,
        tx_type="tip_sent",
        amount=-payload.amount,
        description=f"Awarded {payload.amount} credits to {req.accepted_by_name} for {req.topic}",
    ))
    db.add(VcCreditTransaction(
        user_id=req.accepted_by_id,
        tx_type="tip_received",
        amount=payload.amount,
        description=f"Earned {payload.amount} credits teaching {req.topic} to {req.requester_name}",
    ))
    await db.commit()
    return {
        "balance": learner_wallet.balance,
        "credits_awarded": req.credits_awarded,
        "request": _serialize_request(req, user.id),
    }


# ---------------------------------------------------------------------------
# Credit Wallet (Purchase & Withdraw)
# ---------------------------------------------------------------------------

@router.get("/wallet")
async def get_wallet(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    wallet = await _get_or_create_wallet(db, user.id)
    tx_res = await db.execute(
        select(VcCreditTransaction)
        .where(VcCreditTransaction.user_id == user.id)
        .order_by(VcCreditTransaction.created_at.desc())
        .limit(25)
    )
    return {
        "balance": wallet.balance,
        "earned_credits": wallet.earned_credits,
        "transactions": [
            {
                "id": t.id,
                "tx_type": t.tx_type,
                "amount": t.amount,
                "description": t.description,
                "payout_method": t.payout_method,
                "status": t.status,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in tx_res.scalars().all()
        ],
    }


@router.post("/wallet/purchase")
async def purchase_credits(
    payload: WalletAmountPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    wallet = await _get_or_create_wallet(db, user.id)
    wallet.balance += payload.amount
    db.add(VcCreditTransaction(
        user_id=user.id,
        tx_type="purchase",
        amount=payload.amount,
        description=f"Purchased {payload.amount} study credits",
        payout_method=payload.payout_method or "UPI / Card",
        status="completed",
    ))
    await db.commit()
    return {"balance": wallet.balance, "earned_credits": wallet.earned_credits}


@router.post("/wallet/withdraw")
async def withdraw_credits(
    payload: WalletAmountPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    wallet = await _get_or_create_wallet(db, user.id)
    if wallet.earned_credits < payload.amount or wallet.balance < payload.amount:
        raise HTTPException(
            status_code=400,
            detail=f"You can withdraw up to {min(wallet.earned_credits, wallet.balance)} earned teaching credits.",
        )
    wallet.earned_credits -= payload.amount
    wallet.balance -= payload.amount
    db.add(VcCreditTransaction(
        user_id=user.id,
        tx_type="withdraw",
        amount=-payload.amount,
        description=f"Withdrew {payload.amount} earned credits to {payload.payout_method or 'Bank / UPI'}",
        payout_method=payload.payout_method or "UPI",
        status="completed",
    ))
    await db.commit()
    return {"balance": wallet.balance, "earned_credits": wallet.earned_credits}
