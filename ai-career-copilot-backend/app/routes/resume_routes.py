from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from app.database.supabase_client import supabase
from app.dependencies.auth_dependency import get_current_user
import uuid

router = APIRouter(prefix="/resume", tags=["resume"])

@router.get("/my")
async def get_my_resumes(user_id: str = Depends(get_current_user)):
    try:
        response = supabase.table("resumes").select("*").eq("user_id", user_id).execute()
        return {"data": response.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/upload")
async def upload_resume(file: UploadFile = File(...), user_id: str = Depends(get_current_user)):
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
        
    try:
        file_ext = file.filename.split('.')[-1]
        file_name = f"{user_id}/{uuid.uuid4()}.{file_ext}"
        file_contents = await file.read()
        
        # Upload to Supabase Storage bucket
        supabase.storage.from_("resumes").upload(
            file=file_contents,
            path=file_name,
            file_options={"content-type": file.content_type}
        )
        
        # Get public URL
        file_url = supabase.storage.from_("resumes").get_public_url(file_name)
        
        # Store file_url in resumes table
        response = supabase.table("resumes").insert({
            "user_id": user_id,
            "file_url": file_url
        }).execute()
        
        return {"message": "Resume uploaded successfully", "data": response.data[0]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))