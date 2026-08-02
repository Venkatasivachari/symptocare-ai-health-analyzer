"""
SymptoCare Chatbot API Routes — Powered by Groq (Llama 3.3 70B)
"""

from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Optional, Dict
from ..chatbot import chat_with_groq

router = APIRouter(prefix="/api/chat", tags=["Chatbot"])


# ─── Request / Response Schemas ─────────────────────────────

class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatMessage]] = []


class ChatResponse(BaseModel):
    reply: Optional[str] = None
    error: Optional[str] = None


# ─── Chat Endpoint ──────────────────────────────────────────

@router.post("/send", response_model=ChatResponse)
async def send_message(request: ChatRequest):
    """
    Send a message to the SymptoCare AI chatbot.
    No authentication required — available to everyone.
    """
    conversation_history = [
        {"role": msg.role, "content": msg.content}
        for msg in (request.history or [])
    ]

    result = await chat_with_groq(
        user_message=request.message,
        conversation_history=conversation_history,
    )

    return ChatResponse(reply=result["reply"], error=result["error"])


# ─── Status Endpoint ────────────────────────────────────────

@router.get("/status")
async def chat_status():
    """Check if the chatbot is configured and ready."""
    from ..chatbot import GROQ_API_KEY, GROQ_MODEL, _is_placeholder_api_key
    valid_key = bool(GROQ_API_KEY) and not _is_placeholder_api_key(GROQ_API_KEY)
    return {
        "configured": valid_key,
        "model": GROQ_MODEL,
        "provider": "groq",
        "status": "ready" if valid_key else "api_key_missing",
    }
