from fastapi import APIRouter, Depends, HTTPException
from app.schemas.interview_schema import InterviewCreate
from app.dependencies.auth_dependency import get_current_user
from app.database.supabase_client import supabase

router = APIRouter(prefix="/interview", tags=["interview"])

@router.post("/save")
async def save_interview(interview: InterviewCreate, user_id: str = Depends(get_current_user)):
    try:
        response = supabase.table("interviews").insert({
            "user_id": user_id,
            "score": interview.score,
            "feedback": interview.feedback
        }).execute()
        
        return {"message": "Interview saved successfully", "data": response.data[0]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/my")
async def get_my_interviews(user_id: str = Depends(get_current_user)):
    try:
        response = supabase.table("interviews").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
        return {"data": response.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
