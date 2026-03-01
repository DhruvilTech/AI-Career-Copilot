from pydantic import BaseModel
from datetime import datetime

class ChatRequest(BaseModel):
    message: str

class ChatCreate(BaseModel):
    message: str
    response: str

class ChatResponse(BaseModel):
    id: str
    user_id: str
    message: str
    response: str
    created_at: datetime
