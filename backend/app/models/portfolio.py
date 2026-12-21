from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text
from backend.app.core.database import Base


class PublishedPortfolio(Base):
    __tablename__ = "published_portfolios"

    slug = Column(String, primary_key=True, index=True)
    user_id = Column(String, index=True, nullable=False)
    data = Column(Text, nullable=False, default="{}")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
