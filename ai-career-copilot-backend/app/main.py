from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.routes import auth_routes, resume_routes, interview_routes, chat_routes, ai_interview_routes

app = FastAPI(
    title="AI Career Copilot Backend",
    description="Backend API for AI Career Copilot",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth_routes.router)
app.include_router(resume_routes.router)
app.include_router(interview_routes.router)
app.include_router(chat_routes.router)
app.include_router(ai_interview_routes.router)

uploads_dir = os.path.join(os.path.dirname(__file__), "..", "..", "uploads")
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

@app.get("/")
async def root():
    return {"message": "Welcome to AI Career Copilot API"}

@app.get("/health")
async def health_check():
    return {"status": "ok"}
