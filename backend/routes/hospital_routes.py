from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from pathlib import Path
from dotenv import load_dotenv
import os
import re
from twilio.rest import Client
from twilio.base.exceptions import TwilioRestException
from datetime import datetime
from uuid import uuid4

from ..database import get_db
from ..models import User, EmergencyContactEntry
from ..auth import get_current_user
from ..schemas import (
    EmergencyLocationUpdate,
    EmergencyLocationLog,
    EmergencyBroadcastRequest,
    EmergencyContactCreate,
    EmergencyContactResponse,
    EmergencyContactListResponse,
    EmergencyContactVerifyRequest,
    EmergencyContactVerifyResponse,
)
from ..hospital_db import (
    HospitalFinder, 
    get_emergency_route_info,
    get_google_maps_link
)

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

router = APIRouter(prefix="/api/hospitals", tags=["Hospitals"])

EMERGENCY_LOCATION_LOGS: List[EmergencyLocationLog] = []
MAX_LOG_ENTRIES = 200


# ──── Public Hospital List ─────────────────────────────────────

@router.get("")
def list_hospitals():
    """Get list of major hospitals (public endpoint)."""
    hospitals = HospitalFinder.get_all_hospitals()
    return hospitals


# ──── Phone Normalization ──────────────────────────────────────
def normalize_phone_number(phone: str) -> str:
    """Normalize phone to E.164 format with country code."""
    digits = re.sub(r"[^0-9+]", "", phone or "")
    if not digits:
        return ""
    if digits.startswith("+"):
        return digits

    default_cc = os.getenv("SMS_DEFAULT_COUNTRY_CODE", "91")
    digits = digits.lstrip("0")
    return f"+{default_cc}{digits}"


def is_demo_mode() -> bool:
    return os.getenv("SMS_DEMO_MODE", "0") == "1"


def get_verify_service():
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    service_sid = os.getenv("TWILIO_VERIFY_SERVICE_SID")
    if is_demo_mode():
        return None, "demo"
    if not account_sid or not auth_token or not service_sid:
        raise HTTPException(
            status_code=500,
            detail="Verify service is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID.",
        )
    return Client(account_sid, auth_token), service_sid


@router.get("/emergency/contacts", response_model=EmergencyContactListResponse)
def list_emergency_contacts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contacts = (
        db.query(EmergencyContactEntry)
        .filter(EmergencyContactEntry.user_id == current_user.id)
        .order_by(EmergencyContactEntry.created_at.desc())
        .all()
    )
    return EmergencyContactListResponse(
        total=len(contacts),
        contacts=[EmergencyContactResponse.model_validate(c) for c in contacts],
    )


@router.post("/emergency/contacts", response_model=EmergencyContactResponse, status_code=201)
def create_emergency_contact(
    payload: EmergencyContactCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = EmergencyContactEntry(
        user_id=current_user.id,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        verified=0,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return EmergencyContactResponse.model_validate(entry)


@router.delete("/emergency/contacts/{contact_id}", status_code=204)
def delete_emergency_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = (
        db.query(EmergencyContactEntry)
        .filter(EmergencyContactEntry.id == contact_id, EmergencyContactEntry.user_id == current_user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Emergency contact not found")
    db.delete(entry)
    db.commit()


@router.post("/emergency/contacts/{contact_id}/verify/start", response_model=EmergencyContactVerifyResponse)
def start_contact_verification(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = (
        db.query(EmergencyContactEntry)
        .filter(EmergencyContactEntry.id == contact_id, EmergencyContactEntry.user_id == current_user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Emergency contact not found")

    client, service_sid = get_verify_service()
    if is_demo_mode():
        return EmergencyContactVerifyResponse(status="pending", verified=False)
    to_number = normalize_phone_number(entry.phone)
    if not to_number:
        raise HTTPException(status_code=400, detail="Invalid phone number")

    try:
        verification = client.verify.v2.services(service_sid).verifications.create(
            to=to_number,
            channel="sms",
        )
    except TwilioRestException as exc:
        raise HTTPException(status_code=500, detail=exc.msg)

    return EmergencyContactVerifyResponse(status=verification.status, verified=False)


@router.post("/emergency/contacts/{contact_id}/verify/confirm", response_model=EmergencyContactVerifyResponse)
def confirm_contact_verification(
    contact_id: int,
    payload: EmergencyContactVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = (
        db.query(EmergencyContactEntry)
        .filter(EmergencyContactEntry.id == contact_id, EmergencyContactEntry.user_id == current_user.id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Emergency contact not found")

    client, service_sid = get_verify_service()
    if is_demo_mode():
        entry.verified = 1
        db.commit()
        db.refresh(entry)
        return EmergencyContactVerifyResponse(status="approved", verified=True)
    to_number = normalize_phone_number(entry.phone)
    if not to_number:
        raise HTTPException(status_code=400, detail="Invalid phone number")

    try:
        check = client.verify.v2.services(service_sid).verification_checks.create(
            to=to_number,
            code=payload.code,
        )
    except TwilioRestException as exc:
        raise HTTPException(status_code=500, detail=exc.msg)

    verified = check.status == "approved"
    if verified:
        entry.verified = 1
        db.commit()
        db.refresh(entry)

    return EmergencyContactVerifyResponse(status=check.status, verified=verified)


@router.get("/nearby")
def find_nearby_hospitals(
    latitude: float = Query(..., description="User's latitude"),
    longitude: float = Query(..., description="User's longitude"),
    radius_km: float = Query(10.0, ge=1, le=100, description="Search radius in km (max 100km)"),
    specialty: Optional[str] = Query(None, description="Filter by specialty"),
    emergency_only: bool = Query(False, description="Only emergency facilities"),
    hospital_type: Optional[str] = Query(None, description="Filter by type"),
    current_user: User = Depends(get_current_user)
):
    """Find nearby hospitals and clinics."""
    
    hospitals = HospitalFinder.find_nearby(
        user_lat=latitude,
        user_lon=longitude,
        radius_km=radius_km,
        specialty=specialty,
        emergency_only=emergency_only,
        hospital_type=hospital_type
    )
    
    # Add maps links and route info
    for hospital in hospitals:
        hospital["maps_link"] = get_google_maps_link(
            hospital["latitude"], 
            hospital["longitude"],
            hospital.get("name", "Hospital")
        )
        
        hospital["route_info"] = get_emergency_route_info(
            latitude, longitude,
            hospital["latitude"], hospital["longitude"]
        )
        
        # Ensure distance in miles is present
        if "distance_mi" not in hospital and "distance_km" in hospital:
            hospital["distance_mi"] = round(hospital["distance_km"] * 0.621371, 2)
    
    return {
        "total_found": len(hospitals),
        "search_radius_km": radius_km,
        "user_location": {"latitude": latitude, "longitude": longitude},
        "hospitals": hospitals
    }


@router.get("/emergency")
def get_emergency_facilities(
    latitude: float = Query(...),
    longitude: float = Query(...),
    current_user: User = Depends(get_current_user)
):
    """Get nearest emergency facilities for urgent situations."""
    
    hospitals = HospitalFinder.find_nearby(
        user_lat=latitude,
        user_lon=longitude,
        radius_km=20.0,
        emergency_only=True
    )
    
    # Add route information
    for hospital in hospitals[:5]:  # Top 5 nearest
        hospital["route_info"] = get_emergency_route_info(
            latitude, longitude,
            hospital["latitude"], hospital["longitude"]
        )
        hospital["maps_link"] = get_google_maps_link(
            hospital["latitude"], 
            hospital["longitude"]
        )
    
    emergency_contacts = HospitalFinder.get_emergency_contacts()
    
    return {
        "nearest_hospitals": hospitals[:5],
        "emergency_contacts": emergency_contacts,
        "warning": "If this is a life-threatening emergency, call 108 immediately!"
    }


@router.get("/{hospital_id}")
def get_hospital_details(
    hospital_id: int,
    current_user: User = Depends(get_current_user)
):
    """Get detailed information about a specific hospital."""
    
    hospital = HospitalFinder.get_hospital_by_id(hospital_id)
    
    if not hospital:
        raise HTTPException(status_code=404, detail="Hospital not found")
    
    return hospital


@router.get("/specialties/map")
def get_specialty_mapping(current_user: User = Depends(get_current_user)):
    """Get mapping of medical categories to specialties."""
    return HospitalFinder.get_specialties_map()


@router.post("/recommend-for-diagnosis")
def recommend_hospitals_for_diagnosis(
    category: str,
    latitude: float,
    longitude: float,
    urgency: str = "low",
    current_user: User = Depends(get_current_user)
):
    """Recommend hospitals based on diagnosis category and urgency."""
    
    # Map category to specialty
    specialty_map = HospitalFinder.get_specialties_map()
    specialty = specialty_map.get(category, "General Medicine")
    
    # Adjust search parameters based on urgency
    if urgency == "high":
        radius = 20.0
        emergency_only = True
    elif urgency == "moderate":
        radius = 15.0
        emergency_only = False
    else:
        radius = 10.0
        emergency_only = False
    
    hospitals = HospitalFinder.find_nearby(
        user_lat=latitude,
        user_lon=longitude,
        radius_km=radius,
        specialty=specialty,
        emergency_only=emergency_only
    )
    
    # Add route info to top 3
    for hospital in hospitals[:3]:
        hospital["route_info"] = get_emergency_route_info(
            latitude, longitude,
            hospital["latitude"], hospital["longitude"]
        )
        hospital["maps_link"] = get_google_maps_link(
            hospital["latitude"], 
            hospital["longitude"]
        )
    
    return {
        "recommended_specialty": specialty,
        "urgency_level": urgency,
        "recommended_hospitals": hospitals[:5],
        "total_found": len(hospitals)
    }


@router.post("/emergency/location")
def log_emergency_location(
    payload: EmergencyLocationUpdate,
    current_user: User = Depends(get_current_user)
):
    """Log live location updates for responders (in-memory demo store)."""

    entry = EmergencyLocationLog(
        id=str(uuid4()),
        user_id=current_user.id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        accuracy_m=payload.accuracy_m,
        speed_mps=payload.speed_mps,
        heading_deg=payload.heading_deg,
        source=payload.source,
        created_at=datetime.utcnow(),
    )

    EMERGENCY_LOCATION_LOGS.append(entry)
    if len(EMERGENCY_LOCATION_LOGS) > MAX_LOG_ENTRIES:
        EMERGENCY_LOCATION_LOGS.pop(0)

    return {
        "status": "ok",
        "log_id": entry.id,
        "received_at": entry.created_at,
    }


@router.get("/emergency/logs")
def get_emergency_logs(
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user)
):
    """Fetch recent emergency location updates for responders."""

    logs = EMERGENCY_LOCATION_LOGS[-limit:]
    return {
        "total": len(logs),
        "logs": logs,
    }


@router.post("/emergency/broadcast")
def broadcast_emergency_sms(
    payload: EmergencyBroadcastRequest,
    current_user: User = Depends(get_current_user)
):
    """Send an emergency SMS to multiple contacts via Twilio."""

    if not payload.consent:
        raise HTTPException(status_code=400, detail="Consent is required to notify contacts.")

    # Strip emoji/unicode from message to ensure delivery on Indian carriers
    import re as _re
    clean_msg = _re.sub(r'[^\x00-\x7F]+', '', payload.message).strip()
    if not clean_msg:
        clean_msg = "EMERGENCY! Please respond urgently. — Sent via SymptoCare"

    if is_demo_mode():
        results = []
        for contact in payload.contacts:
            to_number = normalize_phone_number(contact.phone)
            results.append({
                "name": contact.name,
                "phone": to_number or contact.phone,
                "status": "sent",
                "sid": "demo",
            })
        return {
            "status": "ok",
            "sent": len(results),
            "failed": 0,
            "results": results,
            "requested_by": current_user.id,
            "demo": True,
        }

    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    from_number = os.getenv("TWILIO_FROM_NUMBER")

    if not account_sid or not auth_token or not from_number:
        raise HTTPException(
            status_code=500,
            detail="SMS provider is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER.",
        )

    client = Client(account_sid, auth_token)

    results = []
    sent = 0
    failed = 0

    for contact in payload.contacts:
        to_number = normalize_phone_number(contact.phone)
        if not to_number:
            failed += 1
            results.append({
                "name": contact.name,
                "phone": contact.phone,
                "status": "failed",
                "error": "Invalid phone number",
            })
            continue

        try:
            message = client.messages.create(
                body=clean_msg,
                from_=from_number,
                to=to_number,
            )
            sent += 1
            results.append({
                "name": contact.name,
                "phone": to_number,
                "status": "sent",
                "sid": message.sid,
            })
        except TwilioRestException as exc:
            failed += 1
            results.append({
                "name": contact.name,
                "phone": to_number,
                "status": "failed",
                "error": exc.msg,
            })

    return {
        "status": "ok",
        "sent": sent,
        "failed": failed,
        "results": results,
        "requested_by": current_user.id,
    }
