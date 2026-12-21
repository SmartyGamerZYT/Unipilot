import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text
from backend.app.core.database import Base


class SubscriptionRequest(Base):
    __tablename__ = "subscription_requests"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, index=True, nullable=False)
    user_name = Column(String, nullable=False, default="Student")
    user_email = Column(String, index=True, nullable=False)
    plan = Column(String, nullable=False)
    price = Column(String, nullable=False, default="")
    payment_note = Column(Text, nullable=True, default="")
    status = Column(String, nullable=False, default="pending")  # pending | approved | rejected
    created_at = Column(DateTime, default=datetime.utcnow)
    reviewed_at = Column(DateTime, nullable=True)
