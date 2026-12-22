"""Pydantic schemas for ACE document extraction, chunking, and Gemini structured outputs."""

from typing import List, Optional
from pydantic import BaseModel, Field


class ExtractedSegment(BaseModel):
    source_filename: str = Field(default="")
    source_type: str = Field(...)
    page_number: Optional[int] = Field(default=None)
    slide_number: Optional[int] = Field(default=None)
    section_label: Optional[str] = Field(default=None)
    extraction_method: str = Field(default="direct")
    status: str = Field(default="extracted")
    warning: Optional[str] = Field(default=None)
    text: str = Field(default="")


class ExtractionResult(BaseModel):
    source_filename: str
    source_type: str
    extraction_status: str
    segments: List[ExtractedSegment] = Field(default_factory=list)
    empty_pages: List[int] = Field(default_factory=list)
    empty_slides: List[int] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)


class DocumentChunkData(BaseModel):
    chunk_index: int
    content: str
    page_number: Optional[int] = None
    slide_number: Optional[int] = None
    section_label: Optional[str] = None
    token_estimate: int = 0


class SourceReferenceAI(BaseModel):
    document_id: str
    document_name: str
    page_numbers: List[int] = Field(default_factory=list)
    slide_numbers: List[int] = Field(default_factory=list)
    relevance_note: Optional[str] = Field(default=None)


class TopicOutlineAI(BaseModel):
    topic_title: str
    short_description: str = Field(default="")
    difficulty: str = Field(default="medium")
    subtopics: List[str] = Field(default_factory=list)
    key_concepts: List[str] = Field(default_factory=list)
    sources: List[SourceReferenceAI] = Field(default_factory=list)


class FlashcardAI(BaseModel):
    front: str
    back: str
    difficulty: str = Field(default="medium")
    concept_tag: str = Field(default="Core Concept")


class SavedQuizQuestionAI(BaseModel):
    question: str
    options: List[str] = Field(default_factory=list)
    correct_answer: str
    explanation: str = ""
    concept_tag: str = Field(default="Core Concept")
    difficulty: str = Field(default="medium")


class TopicLearningContentAI(BaseModel):
    topic_overview: str
    simple_explanation: str
    formal_definition: str = Field(default="")
    types_and_classifications: List[str] = Field(default_factory=list)
    working_mechanism: str = Field(default="")
    step_by_step_explanation: List[str] = Field(default_factory=list)
    examples: List[str] = Field(default_factory=list)
    real_world_applications: List[str] = Field(default_factory=list)
    advantages: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)
    important_points: List[str] = Field(default_factory=list)
    key_terminology: List[str] = Field(default_factory=list)
    flashcards: List[FlashcardAI] = Field(default_factory=list)
    quiz_questions: List[SavedQuizQuestionAI] = Field(default_factory=list)
    diagram_description: Optional[str] = Field(default=None)
    general_ai_notes: Optional[str] = Field(default=None)


class ModuleAI(BaseModel):
    module_title: str
    description: str = ""
    order_index: int = 1
    topics: List[TopicOutlineAI] = Field(default_factory=list)


class SubjectAI(BaseModel):
    subject_title: str
    description: str = ""
    modules: List[ModuleAI] = Field(default_factory=list)


class LearningHierarchyAI(BaseModel):
    subjects: List[SubjectAI] = Field(default_factory=list)


class TopicEdgeAI(BaseModel):
    source_topic_id: str
    target_topic_id: str
    relation_type: str = Field(default="relates_to")
    reason: str = Field(default="")


class KnowledgeGraphAI(BaseModel):
    edges: List[TopicEdgeAI] = Field(default_factory=list)
