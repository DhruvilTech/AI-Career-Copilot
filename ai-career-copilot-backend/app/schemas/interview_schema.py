from pydantic import BaseModel
from datetime import datetime

class InterviewCreate(BaseModel):
    score: int
    feedback: str

class InterviewResponse(BaseModel):
    id: str
    user_id: str
    score: int
    feedback: str
    created_at: datetime
