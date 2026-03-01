from fastapi import APIRouter, Depends, HTTPException
from app.schemas.chat_schema import ChatCreate, ChatRequest
from app.dependencies.auth_dependency import get_current_user
from app.database.supabase_client import supabase
from app.services.chatbot_service import generate_chat_response

router = APIRouter(prefix="/chat", tags=["chat"])

@router.post("")
@router.post("/")
async def chat_with_ai(request: ChatRequest):
    try:
        reply_text = generate_chat_response(request.message)
        return {"reply": reply_text}
    except Exception as e:
        # If it's already an HTTPException from the service, let it propagate naturally
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/save")
async def save_chat(chat: ChatCreate, user_id: str = Depends(get_current_user)):
    try:
        response = supabase.table("chats").insert({
            "user_id": user_id,
            "message": chat.message,
            "response": chat.response
        }).execute()
        
        return {"message": "Chat saved successfully", "data": response.data[0]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/my")
async def get_my_chats(user_id: str = Depends(get_current_user)):
    try:
        response = supabase.table("chats").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
        return {"data": response.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
