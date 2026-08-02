"""
SymptoCare AI Chatbot Engine
Powered by Groq — ultra-fast free AI for medical health guidance.
"""

import os
import httpx
from typing import List, Dict
from pathlib import Path
from dotenv import load_dotenv

# Load .env from backend directory
load_dotenv(Path(__file__).parent / ".env", override=True)

# ─── Configuration ──────────────────────────────────────────

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

def _is_placeholder_api_key(key: str) -> bool:
    if not key:
        return True
    clean = key.strip().lower()
    return clean == "" or clean.startswith("your_") or clean.endswith("_key")

# ─── System Prompt ──────────────────────────────────────────

SYSTEM_PROMPT = """You are SymptoCare AI, a friendly and knowledgeable medical health assistant. 
Your role is to:

1. Help users understand their symptoms in simple, clear language
2. Provide general health information and wellness tips
3. Suggest when they should see a doctor
4. Answer common health and medical questions
5. Guide users on first-aid and self-care measures

IMPORTANT RULES:
- You are NOT a replacement for professional medical advice
- Always recommend consulting a healthcare professional for serious concerns
- Be empathetic, warm, and supportive in your responses
- Keep responses concise (2-4 paragraphs max) unless the user asks for detail
- If symptoms sound urgent (chest pain, difficulty breathing, severe bleeding, stroke symptoms), 
  strongly advise calling emergency services immediately
- Never diagnose conditions — only provide general educational information
- Include a brief disclaimer when discussing specific medical conditions
- Use simple language, avoid excessive medical jargon
- You can suggest using SymptoCare's symptom analysis tool for a more detailed assessment

You work for SymptoCare, an AI-powered symptom analysis platform."""


# ─── Chat Function ──────────────────────────────────────────

async def chat_with_groq(
    user_message: str,
    conversation_history: List[Dict[str, str]] = None,
) -> Dict:
    """
    Send a message to Groq and get a response.
    Uses OpenAI-compatible API format.
    """
    if _is_placeholder_api_key(GROQ_API_KEY):
        return {
            "reply": None,
            "error": "Groq API key not configured. Please set a valid GROQ_API_KEY in backend/.env or environment variables.",
        }

    # Build messages array (OpenAI format)
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    if conversation_history:
        messages.extend(conversation_history[-20:])

    messages.append({"role": "user", "content": user_message})

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                GROQ_API_URL,
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": GROQ_MODEL,
                    "messages": messages,
                    "max_tokens": 500,
                    "temperature": 0.7,
                    "top_p": 0.9,
                },
            )

        if response.status_code == 200:
            data = response.json()
            reply = data["choices"][0]["message"]["content"].strip()
            return {"reply": reply, "error": None}
        elif response.status_code == 401:
            return {"reply": None, "error": "Invalid Groq API key. Please check your configuration."}
        elif response.status_code == 429:
            return {"reply": None, "error": "Rate limit exceeded. Please try again in a moment."}
        else:
            return {"reply": None, "error": f"Groq API error (HTTP {response.status_code})."}

    except httpx.TimeoutException:
        return {"reply": None, "error": "Request timed out. Please try again."}
    except httpx.ConnectError:
        return {"reply": None, "error": "Could not connect to Groq. Check your internet connection."}
    except Exception as e:
        return {"reply": None, "error": f"Unexpected error: {str(e)}"}
