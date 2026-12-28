import os
import logging
from typing import List, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI Voice Assistant API",
    description="Backend API for the AI Voice Assistant",
    version="1.0.0",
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


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=12000)
    history: List[ChatMessage] = Field(default_factory=list)


@app.get("/")
def home():
    return {
        "success": True,
        "message": "AI Voice Assistant Backend is running!",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/chat")
def chat(payload: ChatRequest):
    api_key = os.getenv("GEMINI_API_KEY")
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured. Add GEMINI_API_KEY to backend/.env.",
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
            conversation.append(f"{item.role.upper()}: {item.content}")

        conversation.append(f"USER: {payload.message}")

        prompt = (
            "You are a helpful, friendly AI voice assistant. "
            "Answer clearly and naturally. Keep spoken answers concise unless "
            "the user asks for detail.\n\n"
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

        return {
            "success": True,
            "reply": answer,
        }

    except HTTPException:
        raise

    except Exception as error:
        logger.exception("GEMINI API ERROR: %s", error)

        raise HTTPException(
            status_code=502,
            detail="AI request failed. Check backend terminal for the actual error.",
        )