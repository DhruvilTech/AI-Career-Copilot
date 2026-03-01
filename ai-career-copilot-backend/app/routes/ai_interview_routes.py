from fastapi import APIRouter, HTTPException
from typing import Dict, Any, List

from app.schemas.ai_interview_schema import (
    StartInterviewResponse,
    SubmitAnswerPayload,
    SubmitAnswerResponse,
    AnalyzeConfidencePayload,
    AnalyzeSkillPayload,
    AnalyzeBodyPayload,
    GenerateReportPayload,
    ReportResponse,
)
from app.services.ai_interview.interview_engine import (
    get_all_questions,
    get_question_by_index,
    get_total_questions,
)
from app.services.ai_interview.confidence_analyzer import analyze_confidence
from app.services.ai_interview.skill_analyzer import analyze_skill_for_answer
from app.services.ai_interview.body_language import analyze_body_language

# Prefix empty so that frontend hit `/start-interview` direct, or we can use `/ai-interview`
# and update frontend. Let's use no prefix as original was root level
router = APIRouter(tags=["ai-interview"])

@router.post("/start-interview", response_model=StartInterviewResponse)
def start_interview() -> StartInterviewResponse:
    first_question = get_question_by_index(0)
    if not first_question:
        raise HTTPException(status_code=500, detail="No questions configured")
    return StartInterviewResponse(
        total_questions=get_total_questions(),
        first_question=first_question,
    )

@router.post("/submit-answer", response_model=SubmitAnswerResponse)
def submit_answer(payload: SubmitAnswerPayload) -> SubmitAnswerResponse:
    speech_duration_seconds = max(
        0.0, (payload.speech_end - payload.speech_start) / 1000.0
    )
    total_time_seconds = speech_duration_seconds

    confidence = analyze_confidence(
        transcript=payload.transcript,
        speech_duration_seconds=speech_duration_seconds,
        total_time_seconds=total_time_seconds,
        pause_timestamps=payload.pause_timestamps,
    )

    skill = analyze_skill_for_answer(
        question_id=payload.question_id,
        transcript=payload.transcript,
    )

    body_language = analyze_body_language(
        face_visible=payload.face_visible,
        head_movement_level=payload.head_movement_level,
        eyes_closed=payload.eyes_closed
    )

    return SubmitAnswerResponse(
        question_id=payload.question_id,
        confidence=confidence,
        skill=skill,
        body_language=body_language,
    )

@router.post("/analyze-confidence")
def analyze_confidence_endpoint(payload: AnalyzeConfidencePayload) -> Dict[str, Any]:
    return analyze_confidence(
        transcript=payload.transcript,
        speech_duration_seconds=payload.speech_duration_seconds,
        total_time_seconds=payload.total_time_seconds,
        pause_timestamps=payload.pause_timestamps,
    )

@router.post("/analyze-skill")
def analyze_skill_endpoint(payload: AnalyzeSkillPayload) -> Dict[str, Any]:
    return analyze_skill_for_answer(
        question_id=payload.question_id,
        transcript=payload.transcript,
    )

@router.post("/analyze-body")
def analyze_body_endpoint(payload: AnalyzeBodyPayload) -> Dict[str, Any]:
    return analyze_body_language(
        face_visible=payload.face_visible,
        head_movement_level=payload.head_movement_level,
        eyes_closed=payload.eyes_closed
    )

@router.post("/generate-report", response_model=ReportResponse)
def generate_report(payload: GenerateReportPayload) -> ReportResponse:
    if not payload.per_question_results:
        return ReportResponse(
            skill_score=0,
            confidence_score=0,
            communication_score=0,
            body_language_score=0,
            overall_rating=0,
            improvement_suggestions=[
                "Provide complete answers to the questions.",
                "Speak in full sentences to allow proper analysis.",
            ],
        )

    total_skill = 0
    total_confidence = 0
    total_comm = 0
    total_body = 0

    for item in payload.per_question_results:
        total_skill += item.skill_score
        total_confidence += item.confidence_score
        total_comm += item.communication_rating
        total_body += item.body_language_score

    n = len(payload.per_question_results)
    avg_skill = int(total_skill / n)
    avg_confidence = int(total_confidence / n)
    avg_comm = int(total_comm / n)
    avg_body = int(total_body / n)

    overall_rating = int(
        (avg_skill * 0.4)
        + (avg_confidence * 0.25)
        + (avg_comm * 0.2)
        + (avg_body * 0.15)
    )

    suggestions: List[str] = []

    if avg_confidence < 70:
        suggestions.append(
            "Work on reducing filler words and maintaining steady pace during answers."
        )
    if avg_skill < 70:
        suggestions.append(
            "Deepen your understanding of core technical concepts and be more specific in examples."
        )
    if avg_comm < 70:
        suggestions.append(
            "Structure your answers with a clear beginning, middle, and end to improve clarity."
        )
    if avg_body < 70:
        suggestions.append(
            "Maintain steady eye contact with the camera and avoid chaotic body movements."
        )
    if not suggestions:
        suggestions.append(
            "Strong overall interview performance. Continue practicing to maintain and further improve your skills."
        )

    return ReportResponse(
        skill_score=avg_skill,
        confidence_score=avg_confidence,
        communication_score=avg_comm,
        body_language_score=avg_body,
        overall_rating=overall_rating,
        improvement_suggestions=suggestions,
    )

@router.get("/questions")
def list_questions() -> Dict[str, Any]:
    return {"total": get_total_questions(), "questions": get_all_questions()}
