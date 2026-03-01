from app.config.settings import API_KEY
from fastapi import HTTPException
from huggingface_hub import InferenceClient

# Hugging Face Model Endpoint (Mistral-7B-Instruct-v0.2)
MODEL_ID = "mistralai/Mistral-7B-Instruct-v0.2"

# Fast Local Replies for common inputs to save time and API costs
BASIC_RESPONSES = {
    "hi": "Hello! I am your AI Career Copilot. How can I assist you with your career goals today?",
    "hello": "Hi there! I am your AI Career Copilot. How can I help you today?",
    "hey": "Hello! I am your AI Career Advisor. How can I help you?",
    "who are you": "I am the AI Career Copilot, an advanced career advisor designed to help you build resumes, analyze skills, provide roadmap guidance, and prepare for interviews.",
    "what is your name": "I am the AI Career Copilot! I don't have a human name, but I'm here to be your dedicated career advisor.",
    "what do you do": "I specialize in career coaching! I can help you evaluate your skills, navigate job interviews, optimize your resume, and create a strong career roadmap.",
    "how are you": "I'm functioning perfectly and ready to help you land your dream job! What would you like to focus on today?",
    "thank you": "You're very welcome! If you have any more questions about your career, just ask.",
    "thanks": "You're welcome! Let me know if I can help you with anything else."
}

def generate_chat_response(user_message: str) -> str:
    """
    Sends the user message to the Hugging Face Inference API
    using a professional career advisor prompt.
    """
    if not API_KEY:
        raise HTTPException(
            status_code=500, 
            detail="Hugging Face API key not configured. Please check your .env file."
        )

    # 1. Quick Local Check for Basic FAQs
    clean_msg = user_message.strip().lower().rstrip('?!.')
    if clean_msg in BASIC_RESPONSES:
        return BASIC_RESPONSES[clean_msg]

    # 2. Advanced Queries via Hugging Face

    # System instruction tailored for career advice
    system_prompt = (
        "You are an expert, professional AI Career Advisor. Your task is to provide exactly structured, "
        "evidence-based, and actionable advice to the user.\n\n"
        "Please format your response strictly using the following headings where applicable:\n"
        "- Skills\n"
        "- Roadmap\n"
        "- Tools\n"
        "- Certifications\n"
        "- Interview Preparation Tips\n\n"
        "Keep your tone encouraging, professional, and precise. Be concise but highly informative.\n\n"
    )

    try:
        client = InferenceClient(api_key=API_KEY)
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ]
        
        response = client.chat_completion(
            model=MODEL_ID,
            messages=messages,
            max_tokens=800,
            temperature=0.5
        )
        
        reply = response.choices[0].message.content.strip()
        return reply

    except Exception as e:
        detail = f"AI Provider Error: {str(e)}"
        raise HTTPException(status_code=502, detail=detail)
