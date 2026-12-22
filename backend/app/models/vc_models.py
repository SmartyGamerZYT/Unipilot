"""SQLAlchemy models for Live VC peer help requests, WebSocket VC rooms, and credit wallet."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, Integer, JSON, String, Text

from backend.app.core.database import Base


def _uuid() -> str:
    return str(uuid4())


class VcCreditWallet(Base):
    __tablename__ = "vc_credit_wallets"

    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    balance = Column(Integer, nullable=False, default=100)
    earned_credits = Column(Integer, nullable=False, default=0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class VcCreditTransaction(Base):
    __tablename__ = "vc_credit_transactions"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    tx_type = Column(String, nullable=False)  # purchase | tip_sent | tip_received | withdraw
    amount = Column(Integer, nullable=False)
    description = Column(String, default="")
    payout_method = Column(String, nullable=True)
    status = Column(String, default="completed")
    created_at = Column(DateTime, default=datetime.utcnow)


class VcHelpRequest(Base):
    __tablename__ = "vc_help_requests"

    id = Column(String, primary_key=True, default=_uuid)
    requester_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    requester_name = Column(String, nullable=False)
    topic = Column(String, nullable=False)
    subject = Column(String, default="General")
    description = Column(Text, default="")
    status = Column(String, default="open")  # open | accepted | completed | cancelled
    target_user_ids = Column(JSON, default=list)
    accepted_by_id = Column(String, ForeignKey("users.id"), nullable=True)
    accepted_by_name = Column(String, nullable=True)
    scheduled_date = Column(String, nullable=True)
    scheduled_slot = Column(String, nullable=True)
    vc_code = Column(String, nullable=True, index=True)
    credits_awarded = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
