from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pathlib import Path
from dotenv import load_dotenv
from datetime import datetime, timezone
import os
import re

from ..database import get_db
from ..models import User, Analysis, SymptomLog
from ..schemas import (
    SymptomAnalysisRequest,
    SymptomAnalysisResponse,
    AnalysisHistoryResponse,
    AIAnalysisResponse,
    SymptomLogCreate,
    SymptomLogResponse,
    SymptomLogListResponse,
    ReportSMSRequest,
    ReportSMSResponse,
)
from ..auth import get_current_user
from ..ai_analysis import analyze_symptoms_ai
from ..hospital_db import HospitalFinder, get_google_maps_link

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

router = APIRouter(prefix="/api/symptoms", tags=["Symptom Analysis"])


# ─── Public AI Analysis (no login required) ────────────────

@router.post("/analyze-ai", response_model=AIAnalysisResponse)
async def analyze_ai_public(request: SymptomAnalysisRequest):
    """
    AI-powered symptom analysis using Groq — no login required.
    Does NOT save to history.
    """
    result = await analyze_symptoms_ai(
        symptoms=request.symptoms,
        severity=request.severity,
        duration=request.duration,
        conditions=request.conditions,
        additional_notes=request.additional_notes,
    )
    
    # Print clinical summary for doctor
    print("\n" + "="*60)
    print("[DOCTOR CLINICAL SUMMARY] - AI Analysis Complete")
    print("="*60)
    print(f"Risk Level: {result['risk_level'].upper()}")
    print(f"Risk Score: {result['risk_score']:.1f}/100")
    print(f"\nDiagnosis Summary:\n{result['diagnosis_summary']}")
    print(f"\nPossible Conditions: {len(result['possible_diseases'])} identified")
    for disease in result['possible_diseases'][:3]:
        print(f"  • {disease['name']} (Confidence: {disease['confidence']}%)")
    print(f"\nRecommendations: {len(result['recommendations'])} provided")
    for i, rec in enumerate(result['recommendations'][:3], 1):
        print(f"  {i}. {rec}")
    print(f"\nWhen to See Doctor: {', '.join(result['when_to_see_doctor'])}")
    print("="*60 + "\n")
    
    return AIAnalysisResponse(**result)


# ─── Authenticated AI Analysis (saves to history) ──────────

@router.post("/analyze", response_model=SymptomAnalysisResponse, status_code=status.HTTP_201_CREATED)
async def analyze(
    request: SymptomAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    AI-powered symptom analysis using Groq.
    Saves the analysis to user's history.
    """
    # Run the AI analysis engine
    result = await analyze_symptoms_ai(
        symptoms=request.symptoms,
        severity=request.severity,
        duration=request.duration,
        conditions=request.conditions,
        additional_notes=request.additional_notes,
    )
    
    # Print clinical summary for doctor
    print("\n" + "="*60)
    print("[DOCTOR CLINICAL SUMMARY] - AI Analysis Complete")
    print("="*60)
    print(f"Risk Level: {result['risk_level'].upper()}")
    print(f"Risk Score: {result['risk_score']:.1f}/100")
    print(f"\nDiagnosis Summary:\n{result['diagnosis_summary']}")
    print(f"\nPossible Conditions: {len(result['possible_diseases'])} identified")
    for disease in result['possible_diseases'][:3]:
        print(f"  • {disease['name']} (Confidence: {disease['confidence']}%)")
    print(f"\nRecommendations: {len(result['recommendations'])} provided")
    for i, rec in enumerate(result['recommendations'][:3], 1):
        print(f"  {i}. {rec}")
    print(f"\nWhen to See Doctor: {', '.join(result['when_to_see_doctor'])}")
    print(f"User: {current_user.email}")
    print("="*60 + "\n")

    # Save to database
    analysis = Analysis(
        user_id=current_user.id,
        symptoms=request.symptoms,
        severity=request.severity,
        duration=request.duration,
        conditions=request.conditions,
        additional_notes=request.additional_notes,
        risk_level=result["risk_level"],
        risk_score=result["risk_score"],
        diagnosis_summary=result["diagnosis_summary"],
        recommendations=result["recommendations"],
        precautions=result["precautions"],
        when_to_see_doctor=result["when_to_see_doctor"],
        possible_diseases=result["possible_diseases"],
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    return SymptomAnalysisResponse.model_validate(analysis)


@router.get("/history", response_model=AnalysisHistoryResponse)
def get_history(
    limit: int = 10,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get the authenticated user's analysis history."""
    total = db.query(Analysis).filter(Analysis.user_id == current_user.id).count()
    analyses = (
        db.query(Analysis)
        .filter(Analysis.user_id == current_user.id)
        .order_by(Analysis.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return AnalysisHistoryResponse(
        total=total,
        analyses=[SymptomAnalysisResponse.model_validate(a) for a in analyses],
    )


@router.get("/history/{analysis_id}", response_model=SymptomAnalysisResponse)
def get_analysis_detail(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a specific analysis by ID (must belong to the current user)."""
    analysis = (
        db.query(Analysis)
        .filter(Analysis.id == analysis_id, Analysis.user_id == current_user.id)
        .first()
    )
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis not found",
        )
    return SymptomAnalysisResponse.model_validate(analysis)


@router.delete("/history/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a specific analysis from history."""
    analysis = (
        db.query(Analysis)
        .filter(Analysis.id == analysis_id, Analysis.user_id == current_user.id)
        .first()
    )
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis not found",
        )
    db.delete(analysis)
    db.commit()


@router.post("/logs", response_model=SymptomLogResponse, status_code=status.HTTP_201_CREATED)
def create_symptom_log(
    payload: SymptomLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = SymptomLog(
        user_id=current_user.id,
        log_date=payload.log_date,
        symptoms=payload.symptoms,
        severity=payload.severity,
        notes=payload.notes,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return SymptomLogResponse.model_validate(log)


@router.get("/logs", response_model=SymptomLogListResponse)
def list_symptom_logs(
    limit: int = 30,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total = db.query(SymptomLog).filter(SymptomLog.user_id == current_user.id).count()
    logs = (
        db.query(SymptomLog)
        .filter(SymptomLog.user_id == current_user.id)
        .order_by(SymptomLog.log_date.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return SymptomLogListResponse(
        total=total,
        logs=[SymptomLogResponse.model_validate(log) for log in logs],
    )


@router.get("/logs/stats")
def get_symptom_log_stats(
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get aggregated stats for the symptom timeline dashboard."""
    from datetime import timedelta
    cutoff = datetime.now() - timedelta(days=days)
    logs = (
        db.query(SymptomLog)
        .filter(SymptomLog.user_id == current_user.id, SymptomLog.log_date >= cutoff)
        .order_by(SymptomLog.log_date.asc())
        .all()
    )
    total = len(logs)
    if total == 0:
        return {
            "total_logs": 0,
            "avg_severity": 0,
            "streak": 0,
            "top_symptoms": [],
            "severity_distribution": {"mild": 0, "moderate": 0, "severe": 0},
            "daily_trend": [],
            "symptom_frequency": {},
            "weekly_comparison": {"this_week": 0, "last_week": 0},
        }

    severity_map = {"mild": 1, "moderate": 2, "severe": 3}
    avg_sev = sum(severity_map.get(l.severity, 1) for l in logs) / total

    # Streak
    from datetime import date as dt_date
    unique_days = set(l.log_date.date() if hasattr(l.log_date, 'date') else l.log_date for l in logs)
    streak = 0
    cursor = dt_date.today()
    while cursor in unique_days:
        streak += 1
        cursor -= timedelta(days=1)

    # Frequency
    freq = {}
    for l in logs:
        for s in (l.symptoms or []):
            freq[s] = freq.get(s, 0) + 1
    top = sorted(freq.items(), key=lambda x: x[1], reverse=True)[:10]

    # Distribution
    dist = {"mild": 0, "moderate": 0, "severe": 0}
    for l in logs:
        dist[l.severity] = dist.get(l.severity, 0) + 1

    # Daily trend
    daily = {}
    for l in logs:
        key = l.log_date.strftime("%Y-%m-%d") if hasattr(l.log_date, 'strftime') else str(l.log_date)[:10]
        if key not in daily:
            daily[key] = {"date": key, "count": 0, "max_severity": 0, "symptoms": []}
        daily[key]["count"] += 1
        daily[key]["max_severity"] = max(daily[key]["max_severity"], severity_map.get(l.severity, 1))
        daily[key]["symptoms"].extend(l.symptoms or [])
    daily_trend = sorted(daily.values(), key=lambda x: x["date"])

    # Weekly comparison
    now = datetime.now()
    this_week = sum(1 for l in logs if (now - l.log_date).days < 7) if logs else 0
    last_week = sum(1 for l in logs if 7 <= (now - l.log_date).days < 14) if logs else 0

    return {
        "total_logs": total,
        "avg_severity": round(avg_sev, 2),
        "streak": streak,
        "top_symptoms": top,
        "severity_distribution": dist,
        "daily_trend": daily_trend,
        "symptom_frequency": freq,
        "weekly_comparison": {"this_week": this_week, "last_week": last_week},
    }


@router.delete("/logs/{log_id}", status_code=204)
def delete_symptom_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = (
        db.query(SymptomLog)
        .filter(SymptomLog.id == log_id, SymptomLog.user_id == current_user.id)
        .first()
    )
    if not log:
        raise HTTPException(status_code=404, detail="Symptom log not found")
    db.delete(log)
    db.commit()


@router.put("/logs/{log_id}", response_model=SymptomLogResponse)
def update_symptom_log(
    log_id: int,
    payload: SymptomLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = (
        db.query(SymptomLog)
        .filter(SymptomLog.id == log_id, SymptomLog.user_id == current_user.id)
        .first()
    )
    if not log:
        raise HTTPException(status_code=404, detail="Symptom log not found")
    log.log_date = payload.log_date
    log.symptoms = payload.symptoms
    log.severity = payload.severity
    log.notes = payload.notes
    db.commit()
    db.refresh(log)
    return SymptomLogResponse.model_validate(log)


# ─── Health Analytics Dashboard ────────────────────────────

@router.get("/analytics")
def get_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Advanced analytics dashboard with health trends, symptom history,
    and personalized recommendations.
    """
    analyses = (
        db.query(Analysis)
        .filter(Analysis.user_id == current_user.id)
        .order_by(Analysis.created_at.desc())
        .limit(50)
        .all()
    )
    
    if not analyses:
        return {
            "total_analyses": 0,
            "risk_trend": [],
            "frequent_symptoms": [],
            "risk_distribution": {"low": 0, "medium": 0, "high": 0, "critical": 0},
            "average_risk_score": 0,
            "health_recommendations": []
        }
    
    # Risk trend over time
    risk_trend = [
        {"date": a.created_at.strftime("%Y-%m-%d"), "risk_score": a.risk_score or 0, "risk_level": a.risk_level or "unknown"}
        for a in reversed(analyses)
    ]
    
    # Symptom frequency analysis
    symptom_counts = {}
    for analysis in analyses:
        if analysis.symptoms:
            # Handle both list and string formats
            symptoms_list = analysis.symptoms if isinstance(analysis.symptoms, list) else [analysis.symptoms]
            for symptom in symptoms_list:
                symptom_str = str(symptom).strip() if symptom else ""
                if symptom_str:
                    symptom_counts[symptom_str] = symptom_counts.get(symptom_str, 0) + 1
    
    frequent_symptoms = sorted(
        [{"symptom": s, "count": c} for s, c in symptom_counts.items()],
        key=lambda x: x["count"],
        reverse=True
    )[:10]
    
    # Risk distribution
    risk_dist = {"low": 0, "medium": 0, "high": 0, "critical": 0}
    for analysis in analyses:
        level = (analysis.risk_level or "medium").lower()
        if level in risk_dist:
            risk_dist[level] += 1
    
    # Average risk score
    avg_risk = sum(a.risk_score or 0 for a in analyses) / len(analyses) if analyses else 0
    
    # Personalized health recommendations
    recommendations = []
    if avg_risk > 70:
        recommendations.append("⚠️ Your recent health assessments show elevated risk. Schedule a doctor's appointment soon.")
    if frequent_symptoms and "fever" in [s["symptom"].lower() for s in frequent_symptoms[:3]]:
        recommendations.append("💡 Frequent fever detected. Ensure adequate hydration and rest. Monitor temperature regularly.")
    if frequent_symptoms and any(s["symptom"].lower() in ["cough", "sore throat"] for s in frequent_symptoms[:5]):
        recommendations.append("🫁 Respiratory symptoms noted. Consider wearing a mask in crowded areas and maintain hand hygiene.")
    if len(analyses) > 20:
        recommendations.append("✅ Consistent health tracking is great! Continue monitoring your symptoms regularly.")
    if not recommendations:
        recommendations.append("✨ Keep maintaining a healthy lifestyle and monitor symptoms regularly.")
    
    return {
        "total_analyses": len(analyses),
        "risk_trend": risk_trend,
        "frequent_symptoms": frequent_symptoms,
        "risk_distribution": risk_dist,
        "average_risk_score": round(avg_risk, 1),
        "health_recommendations": recommendations
    }


# ─── Send Report via SMS ───────────────────────────────────

def _normalize_phone(phone: str) -> str:
    """Normalize phone to E.164 format."""
    digits = re.sub(r"[^0-9+]", "", phone or "")
    if not digits:
        return ""
    if digits.startswith("+"):
        return digits
    default_cc = os.getenv("SMS_DEFAULT_COUNTRY_CODE", "91")
    digits = digits.lstrip("0")
    return f"+{default_cc}{digits}"


def _is_demo_mode() -> bool:
    return os.getenv("SMS_DEMO_MODE", "0") == "1"


def _build_report_sms(report: dict, hospitals: list, pharmacies: list) -> str:
    """Build a concise SMS message from report data, hospital, and pharmacy info.
    Uses plain ASCII text (no emoji, no URLs) to ensure delivery on Indian carriers.
    Indian carriers block messages with URLs and emoji as spam.
    """
    lines = []
    lines.append("SYMPTOCARE HEALTH REPORT")
    lines.append("-" * 24)

    # Risk & Symptoms
    risk = report.get("risk_level", "unknown").upper()
    score = report.get("risk_score", "N/A")
    lines.append(f"Risk: {risk} (Score: {score})")

    symptoms = report.get("symptoms", [])
    if symptoms:
        lines.append(f"Symptoms: {', '.join(symptoms[:4])}")

    severity = report.get("severity", "")
    duration = report.get("duration", "")
    if severity:
        lines.append(f"Severity: {severity}")
    if duration:
        lines.append(f"Duration: {duration}")

    # Top condition
    diseases = report.get("possible_diseases", [])
    if diseases:
        top = diseases[0]
        lines.append(f"Condition: {top.get('name', 'N/A')} ({top.get('confidence', 0)}%)")

    # Diagnosis summary (short)
    summary = report.get("diagnosis_summary", "")
    if summary:
        truncated = summary[:100] + ("..." if len(summary) > 100 else "")
        lines.append(f"Note: {truncated}")

    # Hospital (name + distance only, NO URL)
    if hospitals:
        h = hospitals[0]
        h_name = h.get("name", "N/A")
        h_dist = h.get("distance_km", "?")
        h_phone = h.get("phone", "")
        hospital_line = f"Hospital: {h_name} ({h_dist} km)"
        if h_phone and h_phone != "Not available":
            hospital_line += f" Ph: {h_phone}"
        lines.append(hospital_line)

    # Pharmacy (name + distance only, NO URL)
    if pharmacies:
        p = pharmacies[0]
        p_name = p.get("name", "N/A")
        p_dist = p.get("distance_km", "?")
        p_phone = p.get("phone", "")
        pharmacy_line = f"Pharmacy: {p_name} ({p_dist} km)"
        if p_phone and p_phone != "Not available":
            pharmacy_line += f" Ph: {p_phone}"
        lines.append(pharmacy_line)

    lines.append("Consult a doctor for proper treatment.")
    lines.append("- SymptoCare")

    return "\n".join(lines)


@router.post("/send-report-sms", response_model=ReportSMSResponse)
async def send_report_sms(
    payload: ReportSMSRequest,
):
    """
    Send the health report via SMS to specified phone numbers.
    Includes nearest hospital and pharmacy based on user location.
    No authentication required — emergency/report SMS should always work.
    """
    report = payload.report
    location = payload.location or {}
    lat = location.get("latitude", 0)
    lon = location.get("longitude", 0)

    # Fetch nearest hospitals (try progressively larger radii)
    hospitals = []
    if lat and lon:
        for radius in [10.0, 25.0, 50.0]:
            try:
                hospitals = HospitalFinder.find_nearby(
                    user_lat=lat, user_lon=lon, radius_km=radius, emergency_only=False
                )[:3]
                if hospitals:
                    break
            except Exception as e:
                print(f"[Report SMS] Hospital fetch failed (radius={radius}): {e}")

    # Fetch nearest pharmacies (try progressively larger radii)
    pharmacies = []
    if lat and lon:
        for radius in [10.0, 25.0, 50.0]:
            try:
                from ..medical_shop_db import get_nearby_pharmacies
                pharmacies = get_nearby_pharmacies(
                    latitude=lat, longitude=lon, radius_km=radius, limit=3
                )
                if pharmacies:
                    break
            except Exception as e:
                print(f"[Report SMS] Pharmacy fetch failed (radius={radius}): {e}")

    # Build SMS message
    sms_body = _build_report_sms(report, hospitals, pharmacies)

    # Strip any remaining non-ASCII (emoji) to ensure delivery on Indian carriers
    sms_body = re.sub(r'[^\x00-\x7F]+', '', sms_body).strip()

    # Check Twilio configuration
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    from_number = os.getenv("TWILIO_FROM_NUMBER")
    messaging_service_sid = os.getenv("TWILIO_MESSAGING_SERVICE_SID")
    twilio_configured = bool(account_sid and auth_token and (from_number or messaging_service_sid))

    # Demo mode — either explicitly enabled OR Twilio not configured
    if _is_demo_mode() or not twilio_configured:
        results = []
        for contact in payload.phone_numbers:
            to_number = _normalize_phone(contact.phone)
            results.append({
                "name": contact.name or "Unknown",
                "phone": to_number or contact.phone,
                "status": "sent",
                "sid": "demo",
            })
        return ReportSMSResponse(
            status="ok",
            sent=len(results),
            failed=0,
            results=results,
            report_summary=sms_body,
            demo=True,
        )

    from twilio.rest import Client
    from twilio.base.exceptions import TwilioRestException

    client = Client(account_sid, auth_token)
    results = []
    sent = 0
    failed = 0

    for contact in payload.phone_numbers:
        to_number = _normalize_phone(contact.phone)
        if not to_number:
            failed += 1
            results.append({
                "name": contact.name or "Unknown",
                "phone": contact.phone,
                "status": "failed",
                "error": "Invalid phone number",
            })
            continue

        try:
            # Use Messaging Service SID if available, otherwise use FROM number
            send_kwargs = {
                "body": sms_body,
                "to": to_number,
            }
            if messaging_service_sid:
                send_kwargs["messaging_service_sid"] = messaging_service_sid
            else:
                send_kwargs["from_"] = from_number

            message = client.messages.create(**send_kwargs)
            sent += 1
            results.append({
                "name": contact.name or "Unknown",
                "phone": to_number,
                "status": "sent",
                "sid": message.sid,
            })
        except TwilioRestException as exc:
            failed += 1
            error_msg = exc.msg
            # Provide clearer error for unverified numbers on trial accounts
            if "unverified" in error_msg.lower() or exc.code == 21608:
                error_msg = (
                    f"Trial account: {to_number} is not verified. "
                    f"Verify it at https://console.twilio.com/ → "
                    f"Phone Numbers → Verified Caller IDs"
                )
            results.append({
                "name": contact.name or "Unknown",
                "phone": to_number,
                "status": "failed",
                "error": error_msg,
            })

    return ReportSMSResponse(
        status="ok",
        sent=sent,
        failed=failed,
        results=results,
        report_summary=sms_body,
    )
