"""
AI-Powered Vital Signs Monitor & Health Risk Assessment
──────────────────────────────────────────────────────────
Accepts vital sign readings, computes health risk scores,
triage levels, and personalized AI health tips.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Dict, Optional
from pydantic import BaseModel, Field
import math

from ..database import get_db
from ..models import User
from ..auth import get_current_user

router = APIRouter(prefix="/api/vitals", tags=["Vital Signs Monitor"])


# ──── Pydantic Models ────────────────────────────────────────

class VitalSignsInput(BaseModel):
    heart_rate: Optional[float] = Field(None, ge=20, le=250, description="BPM")
    systolic_bp: Optional[float] = Field(None, ge=50, le=300, description="mmHg")
    diastolic_bp: Optional[float] = Field(None, ge=20, le=200, description="mmHg")
    temperature: Optional[float] = Field(None, ge=90, le=110, description="°F")
    spo2: Optional[float] = Field(None, ge=50, le=100, description="% oxygen saturation")
    respiratory_rate: Optional[float] = Field(None, ge=4, le=60, description="breaths/min")
    blood_glucose: Optional[float] = Field(None, ge=20, le=600, description="mg/dL")


class VitalRiskResponse(BaseModel):
    overall_risk_score: float
    triage_level: str
    triage_color: str
    triage_description: str
    vitals_analysis: List[Dict]
    health_tips: List[str]
    alerts: List[str]
    timestamp: str


# ──── Risk Calculation Engine ────────────────────────────────

VITAL_RANGES = {
    "heart_rate": {
        "unit": "BPM",
        "label": "Heart Rate",
        "icon": "❤️",
        "critical_low": 40,
        "low": 60,
        "normal_low": 60,
        "normal_high": 100,
        "high": 120,
        "critical_high": 180,
    },
    "systolic_bp": {
        "unit": "mmHg",
        "label": "Systolic BP",
        "icon": "🩸",
        "critical_low": 70,
        "low": 90,
        "normal_low": 90,
        "normal_high": 120,
        "high": 140,
        "critical_high": 180,
    },
    "diastolic_bp": {
        "unit": "mmHg",
        "label": "Diastolic BP",
        "icon": "🩸",
        "critical_low": 40,
        "low": 60,
        "normal_low": 60,
        "normal_high": 80,
        "high": 90,
        "critical_high": 120,
    },
    "temperature": {
        "unit": "°F",
        "label": "Body Temperature",
        "icon": "🌡️",
        "critical_low": 95.0,
        "low": 96.8,
        "normal_low": 97.0,
        "normal_high": 99.1,
        "high": 100.4,
        "critical_high": 104.0,
    },
    "spo2": {
        "unit": "%",
        "label": "Blood Oxygen (SpO2)",
        "icon": "🫁",
        "critical_low": 85,
        "low": 90,
        "normal_low": 95,
        "normal_high": 100,
        "high": 100,
        "critical_high": 100,
    },
    "respiratory_rate": {
        "unit": "breaths/min",
        "label": "Respiratory Rate",
        "icon": "🌬️",
        "critical_low": 8,
        "low": 12,
        "normal_low": 12,
        "normal_high": 20,
        "high": 25,
        "critical_high": 35,
    },
    "blood_glucose": {
        "unit": "mg/dL",
        "label": "Blood Glucose",
        "icon": "🍬",
        "critical_low": 54,
        "low": 70,
        "normal_low": 70,
        "normal_high": 140,
        "high": 180,
        "critical_high": 300,
    },
}


def assess_vital(name: str, value: float) -> Dict:
    """Assess a single vital sign and return risk info."""
    r = VITAL_RANGES[name]
    risk_score = 0
    status = "normal"
    zone_color = "#22c55e"     # green
    message = f"{r['label']} is within normal range."

    if value is None:
        return None

    # SpO2 is inverted — lower is worse
    if name == "spo2":
        if value >= r["normal_low"]:
            risk_score = 0
            status = "normal"
            zone_color = "#22c55e"
            message = "Blood oxygen level is healthy."
        elif value >= r["low"]:
            risk_score = 50
            status = "warning"
            zone_color = "#f59e0b"
            message = "Blood oxygen is slightly low. Monitor closely."
        else:
            risk_score = 95
            status = "critical"
            zone_color = "#ef4444"
            message = "CRITICAL: Blood oxygen dangerously low! Seek immediate help."
    else:
        if r["normal_low"] <= value <= r["normal_high"]:
            risk_score = 0
            status = "normal"
            zone_color = "#22c55e"
            message = f"{r['label']} is within the healthy range."
        elif r["low"] <= value < r["normal_low"]:
            risk_score = 30
            status = "low"
            zone_color = "#3b82f6"
            message = f"{r['label']} is slightly below normal."
        elif r["normal_high"] < value <= r["high"]:
            risk_score = 40
            status = "elevated"
            zone_color = "#f59e0b"
            message = f"{r['label']} is elevated. Monitor it."
        elif value < r["critical_low"]:
            risk_score = 90
            status = "critical_low"
            zone_color = "#ef4444"
            message = f"CRITICAL: {r['label']} is dangerously low!"
        elif value > r["critical_high"]:
            risk_score = 95
            status = "critical_high"
            zone_color = "#ef4444"
            message = f"CRITICAL: {r['label']} is dangerously high!"
        elif value < r["low"]:
            risk_score = 60
            status = "low_warning"
            zone_color = "#f97316"
            message = f"{r['label']} is low. Consult a healthcare provider."
        elif value > r["high"]:
            risk_score = 65
            status = "high_warning"
            zone_color = "#f97316"
            message = f"{r['label']} is high. Consider seeking medical advice."

    return {
        "name": name,
        "label": r["label"],
        "icon": r["icon"],
        "value": value,
        "unit": r["unit"],
        "status": status,
        "risk_score": risk_score,
        "zone_color": zone_color,
        "message": message,
        "normal_range": f"{r['normal_low']}–{r['normal_high']} {r['unit']}",
        "ranges": {
            "critical_low": r["critical_low"],
            "low": r["low"],
            "normal_low": r["normal_low"],
            "normal_high": r["normal_high"],
            "high": r["high"],
            "critical_high": r["critical_high"],
        },
    }


def compute_triage(overall_score: float):
    """Map overall risk score to hospital-style triage level."""
    if overall_score >= 80:
        return "RED", "#ef4444", "Immediate — life-threatening condition detected"
    elif overall_score >= 60:
        return "ORANGE", "#f97316", "Urgent — potentially serious, see a doctor soon"
    elif overall_score >= 35:
        return "YELLOW", "#f59e0b", "Semi-urgent — needs medical attention"
    elif overall_score >= 15:
        return "GREEN", "#22c55e", "Standard — stable, monitor at home"
    else:
        return "BLUE", "#3b82f6", "Non-urgent — healthy vitals"


HEALTH_TIPS_MAP = {
    "heart_rate": {
        "high": ["Try slow deep breathing (4-7-8 pattern) to lower heart rate", "Avoid caffeine and stimulants", "Practice meditation or yoga"],
        "low": ["Stay hydrated and avoid sudden position changes", "Consider increasing physical activity gradually"],
        "normal": ["Maintain regular cardio exercise for heart health"],
    },
    "systolic_bp": {
        "high": ["Reduce sodium intake (<2300 mg/day)", "Engage in 30 min of moderate exercise daily", "Monitor stress levels and practice relaxation"],
        "low": ["Increase water and electrolyte intake", "Avoid standing up too quickly", "Eat small, frequent meals"],
        "normal": ["Continue a balanced diet with fruits and vegetables"],
    },
    "temperature": {
        "high": ["Stay hydrated — drink plenty of water", "Rest in a cool environment", "Use fever-reducing medication if above 102°F"],
        "low": ["Warm up gradually with blankets", "Drink warm fluids", "Check for signs of hypothermia"],
        "normal": ["Your temperature is healthy — no action needed"],
    },
    "spo2": {
        "low": ["Practice deep breathing exercises", "Sit in an upright position", "SEEK IMMEDIATE MEDICAL ATTENTION if below 90%"],
        "normal": ["Your oxygen levels are excellent"],
    },
    "respiratory_rate": {
        "high": ["Practice controlled breathing techniques", "Avoid strenuous activity until rate normalizes", "Seek help if accompanied by chest pain"],
        "low": ["Monitor for signs of respiratory depression", "Avoid sedative medications"],
        "normal": ["Breathing rate is healthy"],
    },
    "blood_glucose": {
        "high": ["Drink water to help flush excess glucose", "Take a short walk after meals", "Monitor carbohydrate intake"],
        "low": ["Eat a fast-acting carbohydrate (juice, glucose tablets)", "Follow up with a balanced snack", "Seek help if below 54 mg/dL"],
        "normal": ["Blood sugar is well-controlled"],
    },
}


def generate_tips_and_alerts(analyses: List[Dict]) -> tuple:
    """Generate personalized tips and critical alerts."""
    tips = []
    alerts = []

    for a in analyses:
        name = a["name"]
        status = a["status"]
        tip_map = HEALTH_TIPS_MAP.get(name, {})

        if "critical" in status:
            alerts.append(f"🚨 {a['message']}")
            tips.extend(tip_map.get("high" if "high" in status else "low", []))
        elif status in ("elevated", "high_warning"):
            tips.extend(tip_map.get("high", []))
        elif status in ("low", "low_warning"):
            tips.extend(tip_map.get("low", []))
        else:
            tips.extend(tip_map.get("normal", [])[:1])

    if not alerts:
        alerts.append("✅ All recorded vitals are within safe ranges.")

    # Deduplicate while preserving order
    seen = set()
    unique_tips = []
    for t in tips:
        if t not in seen:
            seen.add(t)
            unique_tips.append(t)

    return unique_tips[:10], alerts


# ──── API Endpoints ──────────────────────────────────────────

@router.post("/analyze", response_model=VitalRiskResponse)
async def analyze_vitals(
    vitals: VitalSignsInput,
    current_user: User = Depends(get_current_user),
):
    """Analyze submitted vital signs and return AI health risk assessment."""
    analyses = []
    total_risk = 0
    count = 0

    vital_dict = vitals.dict()
    for key, value in vital_dict.items():
        if value is not None:
            result = assess_vital(key, value)
            if result:
                analyses.append(result)
                total_risk += result["risk_score"]
                count += 1

    if count == 0:
        raise HTTPException(status_code=400, detail="Please provide at least one vital sign.")

    overall_score = round(total_risk / count, 1)
    triage_level, triage_color, triage_desc = compute_triage(overall_score)
    tips, alerts = generate_tips_and_alerts(analyses)

    return VitalRiskResponse(
        overall_risk_score=overall_score,
        triage_level=triage_level,
        triage_color=triage_color,
        triage_description=triage_desc,
        vitals_analysis=analyses,
        health_tips=tips,
        alerts=alerts,
        timestamp=datetime.now().isoformat(),
    )


@router.get("/ranges")
async def get_vital_ranges():
    """Return reference ranges for all vital signs (for UI gauges)."""
    return {
        "ranges": {
            k: {
                "label": v["label"],
                "icon": v["icon"],
                "unit": v["unit"],
                "critical_low": v["critical_low"],
                "low": v["low"],
                "normal_low": v["normal_low"],
                "normal_high": v["normal_high"],
                "high": v["high"],
                "critical_high": v["critical_high"],
            }
            for k, v in VITAL_RANGES.items()
        }
    }
