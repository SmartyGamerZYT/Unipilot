import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text
from backend.app.core.database import Base


class BattleRoom(Base):
    __tablename__ = "battle_rooms"

    code = Column(String(8), primary_key=True, index=True)
    host_id = Column(String, nullable=False, index=True)
    host_name = Column(String, nullable=False, default="Player 1")
    guest_id = Column(String, nullable=True, index=True)
    guest_name = Column(String, nullable=True, default="")
    subject = Column(String, nullable=False, default="General")
    topic = Column(String, nullable=False, default="Mixed")
    difficulty = Column(String, nullable=False, default="Medium")
    questions_json = Column(Text, nullable=False, default="[]")
    host_score = Column(Integer, nullable=False, default=0)
    guest_score = Column(Integer, nullable=False, default=0)
    host_finished = Column(Boolean, nullable=False, default=False)
    guest_finished = Column(Boolean, nullable=False, default=False)
    status = Column(String, nullable=False, default="waiting")  # waiting | active | finished
    created_at = Column(DateTime, default=datetime.utcnow)
