import os
import logging
from typing import List, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from supabase import create_client, Client

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI Voice Assistant API",
    description="Secure backend API for VoxAI",
    version="2.0.0",
)

allowed_origins = os.getenv(
    "FRONTEND_ORIGINS",
    "http://localhost:5173",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()

supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_KEY")

supabase: Client | None = None

if supabase_url and supabase_key:
    supabase = create_client(supabase_url, supabase_key)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=12000)
    history: List[ChatMessage] = Field(default_factory=list)


def verify_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    if not supabase:
        raise HTTPException(
            status_code=503,
            detail="Supabase configuration is missing.",
        )

    token = credentials.credentials

    try:
        response = supabase.auth.get_user(token)

        if not response or not response.user:
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired authentication token.",
            )

        return response.user

    except HTTPException:
        raise

    except Exception:
        logger.exception("Authentication verification failed")

        raise HTTPException(
            status_code=401,
            detail="Authentication failed. Please log in again.",
        )


@app.get("/")
def home():
    return {
        "success": True,
        "message": "VoxAI secure backend is running!",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/chat")
def chat(
    payload: ChatRequest,
    user=Depends(verify_user),
):
    api_key = os.getenv("GEMINI_API_KEY")
    model_name = os.getenv(
        "GEMINI_MODEL",
        "gemini-3.5-flash-lite",
    )

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured.",
        )

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=60000),
        )

        conversation = []

        for item in payload.history[-12:]:
            conversation.append(
                f"{item.role.upper()}: {item.content}"
            )

        conversation.append(f"USER: {payload.message}")

        prompt = (
            "You are a helpful, friendly AI voice assistant. "
            "Answer clearly and naturally. Keep spoken answers concise "
            "unless the user asks for detail.\n\n"
            + "\n".join(conversation)
            + "\nASSISTANT:"
        )

        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
        )

        answer = (response.text or "").strip()

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="The AI returned an empty response.",
            )

        logger.info("Chat request completed for user: %s", user.id)

        return {
            "success": True,
            "reply": answer,
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("GEMINI API ERROR")

        raise HTTPException(
            status_code=502,
            detail="AI request failed. Check backend terminal for details.",
        )