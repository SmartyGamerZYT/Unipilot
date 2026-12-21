from datetime import datetime
from sqlalchemy import Column, String, ForeignKey, Text, DateTime
from backend.app.core.database import Base


class WorkspaceRecord(Base):
    __tablename__ = "workspace_records"

    user_id = Column(String, ForeignKey("users.id"), primary_key=True)
    key = Column(String(160), primary_key=True)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
