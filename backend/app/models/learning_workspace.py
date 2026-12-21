from datetime import datetime
from sqlalchemy import Column, String, ForeignKey, JSON, DateTime
from backend.app.core.database import Base


class LearningWorkspace(Base):
    __tablename__ = "learning_workspaces"

    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    data = Column(JSON, nullable=False, default=dict)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
