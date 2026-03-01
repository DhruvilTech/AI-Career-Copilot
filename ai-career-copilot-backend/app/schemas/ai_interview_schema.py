from pydantic import BaseModel, Field
from typing import List, Dict, Any

class StartInterviewResponse(BaseModel):
    total_questions: int
    first_question: Dict[str, str]

class SubmitAnswerPayload(BaseModel):
    question_id: str = Field(..., description="ID of the question being answered")
    transcript: str = Field(..., description="Final transcript of the candidate answer")
    speech_start: float = Field(..., description="Timestamp (ms) of speech start")
    speech_end: float = Field(..., description="Timestamp (ms) of speech end")
    pause_timestamps: List[float] = Field(
        default_factory=list,
        description="Timestamps (ms) where notable pauses were detected",
    )
    face_visible: bool = Field(
        ..., description="Whether the candidate face was visible during answer"
    )
    head_movement_level: float = Field(
        ..., description="0.0 (stable) to 1.0+ (very shaky) estimated in frontend"
    )
    eyes_closed: bool = Field(
        default=False, description="Whether the candidate eyes were mostly closed"
    )

class SubmitAnswerResponse(BaseModel):
    question_id: str
    confidence: Dict[str, Any]
    skill: Dict[str, Any]
    body_language: Dict[str, Any]

class AnalyzeConfidencePayload(BaseModel):
    transcript: str
    speech_duration_seconds: float
    total_time_seconds: float
    pause_timestamps: List[float] = Field(default_factory=list)

class AnalyzeSkillPayload(BaseModel):
    question_id: str
    transcript: str

class AnalyzeBodyPayload(BaseModel):
    face_visible: bool
    head_movement_level: float
    eyes_closed: bool = False

class PerQuestionResult(BaseModel):
    question_id: str
    confidence_score: int
    fluency_score: int
    communication_rating: int
    skill_score: int
    body_language_score: int

class GenerateReportPayload(BaseModel):
    per_question_results: List[PerQuestionResult]

class ReportResponse(BaseModel):
    skill_score: int
    confidence_score: int
    communication_score: int
    body_language_score: int
    overall_rating: int
    improvement_suggestions: List[str]
