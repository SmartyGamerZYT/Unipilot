"""SQLAlchemy models for the ACE (LearnSphere) pipeline inside UniPilot."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)

from backend.app.core.database import Base


def _uuid() -> str:
    return str(uuid4())


class AceSubject(Base):
    __tablename__ = "ace_subjects"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, default="")
    status = Column(String, default="ready")
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceModule(Base):
    __tablename__ = "ace_modules"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, default="")
    sort_order = Column(Integer, default=0)
    source_type = Column(String, default="ai_detected")
    created_at = Column(DateTime, default=datetime.utcnow)


class AceTopic(Base):
    __tablename__ = "ace_topics"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    module_id = Column(String, ForeignKey("ace_modules.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, default="")
    sort_order = Column(Integer, default=0)
    difficulty = Column(String, default="medium")
    key_concepts = Column(JSON, default=list)
    prerequisites = Column(JSON, default=list)
    subtopics = Column(JSON, default=list)
    completed_subtopics = Column(JSON, default=list)
    is_completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceProcessingJob(Base):
    __tablename__ = "ace_processing_jobs"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    status = Column(String, default="queued")
    stage = Column(String, default="upload")
    progress = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    metadata_json = Column("metadata", JSON, default=dict)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AceDocument(Base):
    __tablename__ = "ace_documents"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String, nullable=True)
    subject = Column(String, default="General")
    topic = Column(String, nullable=True)
    file_name = Column(String, nullable=False)
    file_type = Column(String, nullable=False)
    storage_path = Column(String, nullable=True)
    mime_type = Column(String, nullable=True)
    file_size = Column(Integer, nullable=True)
    raw_text = Column(Text, nullable=True)
    instruction = Column(Text, nullable=True)
    status = Column(String, default="ready")
    extraction_status = Column(String, default="pending")
    processing_job_id = Column(String, ForeignKey("ace_processing_jobs.id", ondelete="SET NULL"), nullable=True)
    metadata_json = Column("metadata", JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AceDocumentChunk(Base):
    __tablename__ = "ace_document_chunks"

    id = Column(String, primary_key=True, default=_uuid)
    document_id = Column(String, ForeignKey("ace_documents.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    subject = Column(String, nullable=True)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="SET NULL"), nullable=True)
    module_id = Column(String, ForeignKey("ace_modules.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True, index=True)
    content = Column(Text, nullable=False)
    chunk_index = Column(Integer, nullable=False)
    source_page = Column(Integer, nullable=True)
    source_slide = Column(Integer, nullable=True)
    metadata_json = Column("metadata", JSON, default=dict)


class AceTopicDocumentSource(Base):
    __tablename__ = "ace_topic_document_sources"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="CASCADE"), nullable=False, index=True)
    document_id = Column(String, ForeignKey("ace_documents.id", ondelete="CASCADE"), nullable=False, index=True)
    chunk_id = Column(String, ForeignKey("ace_document_chunks.id", ondelete="SET NULL"), nullable=True)
    source_page = Column(Integer, nullable=True)
    source_slide = Column(Integer, nullable=True)
    excerpt = Column(Text, nullable=True)
    relevance = Column(Float, default=1.0)


class AceTopicSummary(Base):
    __tablename__ = "ace_topic_summaries"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="CASCADE"), nullable=False)
    module_id = Column(String, ForeignKey("ace_modules.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    summary_text = Column(Text, nullable=True)
    content = Column(JSON, default=dict)
    flashcards = Column(JSON, default=list)
    quiz_questions = Column(JSON, default=list)
    generation_model = Column(String, nullable=True)
    version = Column(Integer, default=1)
    status = Column(String, default="published")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AceKnowledgeEdge(Base):
    __tablename__ = "ace_knowledge_edges"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    source_topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="CASCADE"), nullable=False)
    target_topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="CASCADE"), nullable=False)
    relation_type = Column(String, default="relates_to")
    reason = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class AceDiagramAttempt(Base):
    __tablename__ = "ace_diagram_attempts"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True)
    topic = Column(String, nullable=False)
    target_diagram_json = Column(JSON, default=dict)
    user_diagram_json = Column(JSON, default=dict)
    ai_feedback = Column(JSON, default=dict)
    score = Column(Float, default=0.0)
    xp_earned = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceQuizSession(Base):
    __tablename__ = "ace_quiz_sessions"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    mode = Column(String, nullable=False)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="SET NULL"), nullable=True)
    module_id = Column(String, ForeignKey("ace_modules.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True)
    subject_name = Column(String, nullable=False)
    topic_title = Column(String, nullable=False)
    difficulty = Column(String, default="medium")
    status = Column(String, default="in_progress")
    submitted_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceQuizSessionQuestion(Base):
    __tablename__ = "ace_quiz_session_questions"

    id = Column(String, primary_key=True, default=_uuid)
    session_id = Column(String, ForeignKey("ace_quiz_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    question_index = Column(Integer, nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String, nullable=False)
    options = Column(JSON, default=list)
    correct_answer = Column(Text, nullable=False)
    explanation = Column(Text, nullable=True)
    concept_tag = Column(String, nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True)


class AceQuizAttempt(Base):
    __tablename__ = "ace_quiz_attempts"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    session_id = Column(String, ForeignKey("ace_quiz_sessions.id", ondelete="SET NULL"), nullable=True)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="SET NULL"), nullable=True)
    module_id = Column(String, ForeignKey("ace_modules.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True)
    subject = Column(String, nullable=False)
    topic = Column(String, nullable=False)
    difficulty = Column(String, default="medium")
    score = Column(Integer, nullable=False)
    total_questions = Column(Integer, nullable=False)
    xp_earned = Column(Integer, default=0)
    time_spent_seconds = Column(Integer, default=0)
    ai_insights = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceQuestionResponse(Base):
    __tablename__ = "ace_question_responses"

    id = Column(String, primary_key=True, default=_uuid)
    attempt_id = Column(String, ForeignKey("ace_quiz_attempts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    session_question_id = Column(String, ForeignKey("ace_quiz_session_questions.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True)
    concept_tag = Column(String, nullable=True)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=True)
    question_text = Column(Text, nullable=False)
    question_type = Column(String, nullable=False)
    user_answer = Column(Text, nullable=False)
    correct_answer = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=False)
    response_time_ms = Column(Integer, default=0)
    explanation = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceTopicMastery(Base):
    __tablename__ = "ace_topic_mastery"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    subject_id = Column(String, ForeignKey("ace_subjects.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="SET NULL"), nullable=True, index=True)
    subject = Column(String, nullable=False)
    topic = Column(String, nullable=False)
    mastery_score = Column(Float, default=0.0)
    attempts_count = Column(Integer, default=0)
    correct_count = Column(Integer, default=0)
    status = Column(String, default="weak")
    weak_prerequisites = Column(JSON, default=list)
    recommended_difficulty = Column(String, default="medium")
    last_practiced_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AceLearningRecommendation(Base):
    __tablename__ = "ace_learning_recommendations"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=True)
    action_type = Column(String, default="practice_quiz")
    title = Column(String, nullable=False)
    reason = Column(Text, nullable=True)
    priority = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)


class AceTutorSession(Base):
    __tablename__ = "ace_tutor_sessions"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    topic_id = Column(String, ForeignKey("ace_topics.id", ondelete="CASCADE"), nullable=False, index=True)
    attempt_id = Column(String, nullable=True)
    status = Column(String, default="active")  # active | completed
    current_concept = Column(String, nullable=True)
    concept_queue = Column(JSON, default=list)
    concept_progress = Column(JSON, default=dict)
    history = Column(JSON, default=list)
    failed_questions = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
