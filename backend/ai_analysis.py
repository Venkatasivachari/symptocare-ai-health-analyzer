"""
SymptoCare AI-Powered Symptom Analysis Engine
──────────────────────────────────────────────
Uses Groq (Llama 3.3 70B) to analyze symptoms and generate
structured medical guidance — replaces the rule-based engine.

Falls back to the rule-based engine if the AI call fails.
"""

import os
import json
import httpx
import logging
from typing import List, Dict
from pathlib import Path
from dotenv import load_dotenv
from .medicine_db import get_medicines_for_disease

# Configure logging — write to both console and file for debugging
logger = logging.getLogger("symptocare.ai")
logger.setLevel(logging.DEBUG)
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setLevel(logging.DEBUG)
    _handler.setFormatter(logging.Formatter("[%(name)s] %(message)s"))
    logger.addHandler(_handler)
    # Also log to file for debugging
    _log_dir = Path(__file__).parent.parent
    _fh = logging.FileHandler(_log_dir / "ai_debug.log", mode="a")
    _fh.setLevel(logging.DEBUG)
    _fh.setFormatter(logging.Formatter("%(asctime)s [%(name)s] %(message)s"))
    logger.addHandler(_fh)

# Load .env from backend directory
load_dotenv(Path(__file__).parent / ".env", override=True)

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

# Treat common placeholder values as missing configuration
def _is_placeholder_api_key(key: str) -> bool:
    if not key:
        return True
    clean = key.strip().lower()
    return clean == "" or clean.startswith("your_") or clean.endswith("_key")

# Fallback model chain — if primary model hits rate limit, try these in order
FALLBACK_MODELS = [
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "llama-3.1-8b-instant",
    "meta-llama/llama-4-maverick-17b-128e-instruct",
]

logger.info(f"GROQ_API_KEY loaded: {'YES' if GROQ_API_KEY else 'NO'} (len={len(GROQ_API_KEY)})")
logger.info(f"GROQ_MODEL: {GROQ_MODEL}")


# ─── AI Analysis Prompt ─────────────────────────────────────

ANALYSIS_SYSTEM_PROMPT = """You are SymptoCare AI, an expert medical symptom analysis engine.

Given a patient's symptoms, severity, duration, and pre-existing conditions, you must provide a comprehensive structured medical analysis.

IMPORTANT: You MUST respond with ONLY valid JSON — no markdown, no code fences, no extra text. Just the raw JSON object.

The JSON object MUST have this exact structure:
{
  "risk_level": "low" | "medium" | "high",
  "risk_score": <number 0-100>,
  "diagnosis_summary": "<detailed 2-3 sentence summary of what the symptoms suggest>",
  "recommendations": ["<recommendation 1>", "<recommendation 2>", ...],
  "precautions": ["<precaution 1>", "<precaution 2>", ...],
  "when_to_see_doctor": ["<guidance 1>", "<guidance 2>", ...],
  "possible_diseases": [
    {
      "name": "<single most likely real medical condition>",
      "confidence": <number 0-100>,
      "category": "<medical category>",
      "description": "<patient-friendly 2-3 sentence description of this condition>",
      "specialist": "<recommended specialist>",
      "urgency": "low" | "moderate" | "high",
      "matched_symptoms": ["<symptom that matches this condition>", ...],
      "unmatched_symptoms": ["<typical symptom of this condition NOT reported by patient>", ...],
      "total_symptoms": <total typical symptoms for this condition>,
      "matched_count": <how many patient symptoms match>,
      "medicines": [
        {
          "name": "<REAL medicine name with brand name, e.g. Paracetamol (Tylenol)>",
          "dosage": "<specific dosage, e.g. 500mg every 6 hours>",
          "purpose": "<what this medicine does>",
          "type": "OTC" | "Prescription" | "Supplement"
        }
      ],
      "home_remedies": ["<remedy 1>", "<remedy 2>", ...],
      "medicine_precautions": "<important warnings about the medicines>"
    }
  ]
}

RULES:
1. risk_level: "high" for potentially dangerous conditions, "medium" for concerning symptoms, "low" for mild/common issues
2. risk_score: 0-30 for low, 31-60 for medium, 61-100 for high
3. recommendations: 5-8 specific, actionable health recommendations
4. precautions: 4-6 safety precautions the patient should follow
5. when_to_see_doctor: 3-5 specific scenarios when they should seek medical help
6. possible_diseases: Return EXACTLY 1 disease — the single MOST LIKELY real medical condition based on the symptoms
7. The confidence MUST always be 100 — you are providing the best matching real disease, so confidence is always 100%
8. The disease name MUST be a real, recognized medical condition (e.g. "Acute Bronchitis", "Influenza", "Viral Pharyngitis", "Migraine", "Gastroenteritis", etc.)
9. Categories: Respiratory, Cardiovascular, Neurological, Gastrointestinal, Musculoskeletal, Infectious, Dermatological, Endocrine, Psychological, General, Environmental
10. Always include a disclaimer-like note in the diagnosis_summary that this is not a clinical diagnosis
11. Factor in pre-existing conditions when assessing risk — they can increase severity
12. Factor in duration — longer duration of severe symptoms increases risk
13. Be thorough but realistic — don't alarm unnecessarily, but don't downplay serious symptoms
14. MEDICINES: Provide 2-4 REAL medicines with actual brand names and correct dosages. Use well-known medicines like Paracetamol, Ibuprofen, Amoxicillin, Cetirizine, Omeprazole, etc. Include OTC and Prescription types.
15. HOME REMEDIES: Provide 3-5 practical home remedies
16. MEDICINE PRECAUTIONS: Include important safety warnings about the medicines"""


def _build_user_prompt(
    symptoms: List[str],
    severity: str,
    duration: str,
    conditions: List[str],
    additional_notes: str = "",
) -> str:
    """Build the user prompt for symptom analysis."""
    prompt = f"""Analyze the following patient symptom report:

**Symptoms:** {', '.join(symptoms)}
**Severity:** {severity}
**Duration:** {duration}
**Pre-existing Conditions:** {', '.join(conditions) if conditions else 'None reported'}"""

    if additional_notes:
        prompt += f"\n**Additional Notes:** {additional_notes}"

    prompt += "\n\nProvide your structured JSON analysis now."
    return prompt


def _add_medicines_to_diseases(diseases: List[Dict]) -> List[Dict]:
    """Add medicine recommendations to each disease."""
    for disease in diseases:
        medicine_data = get_medicines_for_disease(disease.get("name", ""))
        disease["medicines"] = medicine_data.get("medicines", [])
        disease["home_remedies"] = medicine_data.get("home_remedies", [])
        disease["medicine_precautions"] = medicine_data.get("precautions", "")
        print(f"[Medicine Integration] Added {len(disease.get('medicines', []))} medicines to {disease.get('name')}")
    return diseases


def _validate_and_fix_response(data: Dict) -> Dict:
    """Validate and fix the AI response to match expected schema."""
    # Ensure risk_score is a number 0-100 (AI may return 0-1 scale)
    try:
        score = float(data.get("risk_score", 30))
        if score <= 1.0 and score > 0:
            score = score * 100  # Convert 0-1 scale to 0-100
        data["risk_score"] = min(max(score, 0), 100)
    except (TypeError, ValueError):
        data["risk_score"] = 30.0

    # Ensure risk_level is valid (accept "moderate" as "medium")
    rl = data.get("risk_level", "").lower()
    if rl == "moderate":
        rl = "medium"
    if rl not in ("low", "medium", "high"):
        score = data["risk_score"]
        if score >= 61:
            rl = "high"
        elif score >= 31:
            rl = "medium"
        else:
            rl = "low"
    data["risk_level"] = rl

    # Ensure all list fields exist
    for field in ("recommendations", "precautions", "when_to_see_doctor"):
        if not isinstance(data.get(field), list):
            data[field] = []

    # Ensure diagnosis_summary is a string
    if not isinstance(data.get("diagnosis_summary"), str):
        data["diagnosis_summary"] = "Analysis could not generate a detailed summary."

    # Validate possible_diseases
    diseases = data.get("possible_diseases", [])
    if not isinstance(diseases, list):
        diseases = []

    validated_diseases = []
    for d in diseases:
        if not isinstance(d, dict):
            continue
        # Normalize confidence: AI may return 0-1 or 0-100
        raw_conf = float(d.get("confidence", 30))
        if raw_conf <= 1.0 and raw_conf > 0:
            raw_conf = raw_conf * 100  # Convert 0-1 scale to 0-100
        validated = {
            "name": str(d.get("name", "Unknown Condition")),
            "confidence": min(max(raw_conf, 0), 100),
            "category": str(d.get("category", "General")),
            "description": str(d.get("description", "")),
            "specialist": str(d.get("specialist", "General Physician")),
            "urgency": d.get("urgency", "low") if d.get("urgency") in ("low", "moderate", "high") else "low",
            "matched_symptoms": d.get("matched_symptoms", []) if isinstance(d.get("matched_symptoms"), list) else [],
            "unmatched_symptoms": d.get("unmatched_symptoms", []) if isinstance(d.get("unmatched_symptoms"), list) else [],
            "total_symptoms": int(d.get("total_symptoms", 0)),
            "matched_count": int(d.get("matched_count", 0)),
        }

        # Use AI-provided medicines if available, otherwise fall back to medicine_db
        ai_medicines = d.get("medicines", [])
        if isinstance(ai_medicines, list) and len(ai_medicines) > 0:
            validated["medicines"] = ai_medicines
            validated["home_remedies"] = d.get("home_remedies", []) if isinstance(d.get("home_remedies"), list) else []
            validated["medicine_precautions"] = str(d.get("medicine_precautions", ""))
            logger.info(f"Using AI-provided medicines for {validated['name']}: {len(ai_medicines)} medicines")
        else:
            # Fallback to medicine_db
            medicine_data = get_medicines_for_disease(validated["name"])
            validated["medicines"] = medicine_data.get("medicines", [])
            validated["home_remedies"] = medicine_data.get("home_remedies", [])
            validated["medicine_precautions"] = medicine_data.get("precautions", "")
            logger.info(f"Using medicine_db fallback for {validated['name']}: {len(validated['medicines'])} medicines")

        validated_diseases.append(validated)

    # Only keep the top 1 disease (most likely condition) and force confidence to 100%
    if len(validated_diseases) > 1:
        validated_diseases = [validated_diseases[0]]
        logger.info(f"Trimmed to top 1 disease: {validated_diseases[0]['name']}")
    
    # Always set confidence to 100% for the single best-match disease
    for d in validated_diseases:
        d["confidence"] = 100
    
    data["possible_diseases"] = validated_diseases
    return data


async def _call_groq_model(model: str, user_prompt: str) -> Dict:
    """
    Call a specific Groq model and return parsed JSON result.
    Raises on any failure (HTTP error, JSON parse, timeout).
    """
    logger.info(f"Calling Groq API — model={model}, max_tokens=4096")
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            GROQ_API_URL,
            headers={
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": ANALYSIS_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                "max_tokens": 4096,
                "temperature": 0.3,
                "top_p": 0.9,
            },
        )

    logger.info(f"Groq response: HTTP {response.status_code} (model={model})")

    if response.status_code == 429:
        err_msg = response.text[:200]
        logger.warning(f"Rate limited on {model}: {err_msg}")
        raise RuntimeError(f"RATE_LIMIT:{model}")

    if response.status_code != 200:
        logger.error(f"Groq API error: HTTP {response.status_code} — {response.text[:300]}")
        raise RuntimeError(f"HTTP {response.status_code}")

    data = response.json()
    content = data["choices"][0]["message"]["content"].strip()
    finish_reason = data["choices"][0].get("finish_reason", "unknown")
    usage = data.get("usage", {})
    logger.info(f"Response: {len(content)} chars, finish={finish_reason}, tokens={usage.get('completion_tokens', '?')}")

    # Strip markdown code fences if present
    if content.startswith("```"):
        lines = content.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        content = "\n".join(lines)
        logger.info("Stripped markdown code fences from response")

    # Some models wrap in <think>...</think> tags — strip those
    if "<think>" in content:
        think_end = content.find("</think>")
        if think_end != -1:
            content = content[think_end + len("</think>"):].strip()
            logger.info("Stripped <think> tags from response")

    # Parse JSON
    logger.debug(f"Content preview: {content[:300]}...")
    result = json.loads(content)

    raw_diseases = result.get("possible_diseases", [])
    logger.info(f"Parsed JSON — raw diseases: {len(raw_diseases)}, risk_level: {result.get('risk_level')}, risk_score: {result.get('risk_score')}")

    result = _validate_and_fix_response(result)

    logger.info(f"SUCCESS via {model} — risk: {result['risk_level']}, score: {result['risk_score']}, diseases: {len(result['possible_diseases'])}")
    for d in result["possible_diseases"][:3]:
        logger.info(f"  -> {d['name']} ({d['confidence']}% confidence)")

    return result


async def analyze_symptoms_ai(
    symptoms: List[str],
    severity: str,
    duration: str,
    conditions: List[str],
    additional_notes: str = "",
) -> Dict:
    """
    AI-powered symptom analysis using Groq with automatic model fallback.
    Tries primary model first, then fallback models on rate limit (429).
    Falls back to rule-based engine only if all models fail.
    """
    logger.info(f"analyze_symptoms_ai called — symptoms={symptoms}, severity={severity}")
    groq_key_available = not _is_placeholder_api_key(GROQ_API_KEY)
    logger.info(f"GROQ_API_KEY available: {groq_key_available}")

    if not groq_key_available:
        logger.warning("No valid GROQ_API_KEY — falling back to rule-based engine")
        from .analysis_engine import analyze_symptoms
        return analyze_symptoms(symptoms, severity, duration, conditions, additional_notes)

    user_prompt = _build_user_prompt(symptoms, severity, duration, conditions, additional_notes)

    # Build ordered list of models to try
    models_to_try = [GROQ_MODEL] + [m for m in FALLBACK_MODELS if m != GROQ_MODEL]

    for model in models_to_try:
        try:
            result = await _call_groq_model(model, user_prompt)
            return result
        except RuntimeError as e:
            if str(e).startswith("RATE_LIMIT:"):
                logger.warning(f"Rate limited on {model}, trying next model...")
                continue
            logger.error(f"Model {model} failed: {e}")
            continue
        except json.JSONDecodeError as e:
            logger.error(f"JSON parse error with {model}: {e}")
            continue
        except httpx.TimeoutException:
            logger.error(f"Timeout with model {model}")
            continue
        except Exception as e:
            logger.error(f"Unexpected error with {model}: {type(e).__name__}: {e}")
            continue

    # All models failed — fallback to rule-based
    logger.warning("All AI models failed — falling back to rule-based engine")
    from .analysis_engine import analyze_symptoms
    return analyze_symptoms(symptoms, severity, duration, conditions, additional_notes)

