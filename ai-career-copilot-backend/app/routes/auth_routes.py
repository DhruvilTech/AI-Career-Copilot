from fastapi import APIRouter, HTTPException
from app.schemas.auth_schema import UserSignup, UserLogin
from app.database.supabase_client import supabase

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/signup")
async def signup(user: UserSignup):
    try:
        # Create user using Supabase Auth
        auth_response = supabase.auth.sign_up({
            "email": user.email,
            "password": user.password
        })
        
        if not auth_response.user:
            raise HTTPException(status_code=400, detail="Signup failed")
            
        user_id = auth_response.user.id
        
        # Insert full_name into profiles table
        supabase.table("profiles").insert({
            "id": user_id,
            "full_name": user.full_name
        }).execute()
        
        return {"message": "User created successfully", "user_id": user_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/login")
async def login(user: UserLogin):
    try:
        auth_response = supabase.auth.sign_in_with_password({
            "email": user.email,
            "password": user.password
        })
        
        if not auth_response.session:
            raise HTTPException(status_code=401, detail="Invalid credentials")
            
        user_id = auth_response.user.id
        
        # Fetch profile for full_name
        profile_response = supabase.table("profiles").select("full_name").eq("id", user_id).execute()
        full_name = ""
        if profile_response.data and len(profile_response.data) > 0:
            full_name = profile_response.data[0].get("full_name", "")
            
        return {
            "access_token": auth_response.session.access_token,
            "user_id": user_id,
            "email": auth_response.user.email,
            "full_name": full_name
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
