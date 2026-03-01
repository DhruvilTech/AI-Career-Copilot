from pydantic import BaseModel
from datetime import datetime

class ResumeResponse(BaseModel):
    id: str
    user_id: str
    file_url: str
    uploaded_at: datetime
