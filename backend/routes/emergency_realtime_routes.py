"""
Real-time Emergency Mode Backend
Handles live location tracking, emergency dispatch, and responder coordination
"""

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status, Query, Body, Request
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Dict, Optional
import asyncio
import json
import os
import re
import random
from pydantic import BaseModel

from ..database import get_db
from ..models import User
from ..auth import get_current_user
from ..hospital_db import HospitalFinder
from ..schemas import EmergencyContactResponse

router = APIRouter(prefix="/api/emergency", tags=["Emergency"])

# ──── Optional Auth Helper ───────────────────────────────────
# In emergencies, endpoints should work even without login.

async def get_optional_user(request: Request, db: Session = Depends(get_db)) -> Optional[User]:
    """Try to get the current user from token, return None if not logged in."""
    try:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1]
            from ..auth import decode_token
            payload = decode_token(token)
            if payload and "sub" in payload:
                user = db.query(User).filter(User.id == int(payload["sub"])).first()
                if user:
                    return user
    except Exception:
        pass
    return None

GUEST_USER_ID = 99999  # Fallback ID for non-authenticated emergency callers

# Store active emergency sessions with real-time data
EMERGENCY_SESSIONS: Dict[int, Dict] = {}
CONNECTED_CLIENTS: Dict[int, set] = {}


def generate_session_id() -> int:
    return random.randint(100000, 999999)


def resolve_session_id(user: Optional[User], session_id: Optional[int] = None) -> int:
    if user:
        return user.id
    if session_id is not None:
        return session_id
    return GUEST_USER_ID


# ──── Pydantic Models ────────────────────────────────────────

class LocationData(BaseModel):
    latitude: float
    longitude: float
    accuracy: Optional[float] = 0
    timestamp: Optional[str] = None


class EmergencyStartRequest(BaseModel):
    location: LocationData
    symptoms: Optional[str] = ""
    session_id: Optional[int] = None


class EmergencyDispatcher:
    """Handle real-time emergency dispatch and notifications"""
    
    @staticmethod
    async def start_emergency_session(user_id: int, location: Dict, symptoms: str = ""):
        """Start a new emergency session"""
        EMERGENCY_SESSIONS[user_id] = {
            "user_id": user_id,
            "start_time": datetime.now(),
            "last_location": location,
            "status": "ACTIVE",
            "symptoms": symptoms,
            "location_history": [location],
            "nearest_hospitals": [],
            "dispatch_status": "PENDING"
        }
        await EmergencyDispatcher.update_nearby_hospitals(user_id, location)
        return EMERGENCY_SESSIONS[user_id]
    
    @staticmethod
    async def update_location(user_id: int, location: Dict):
        """Update user location in active emergency session"""
        if user_id not in EMERGENCY_SESSIONS:
            return None
        
        session = EMERGENCY_SESSIONS[user_id]
        session["last_location"] = location
        session["location_history"].append(location)
        
        # Keep only last 50 location points
        if len(session["location_history"]) > 50:
            session["location_history"] = session["location_history"][-50:]
        
        await EmergencyDispatcher.update_nearby_hospitals(user_id, location)
        return session
    
    @staticmethod
    async def update_nearby_hospitals(user_id: int, location: Dict):
        """Find nearest hospitals for emergency location"""
        if user_id not in EMERGENCY_SESSIONS:
            return
        
        hospitals = HospitalFinder.find_nearby(
            user_lat=location["latitude"],
            user_lon=location["longitude"],
            radius_km=10.0,
            emergency_only=True
        )
        
        EMERGENCY_SESSIONS[user_id]["nearest_hospitals"] = hospitals[:3]
    
    @staticmethod
    async def dispatch_emergency(user_id: int):
        """Mark emergency as dispatched to responders"""
        if user_id in EMERGENCY_SESSIONS:
            EMERGENCY_SESSIONS[user_id]["dispatch_status"] = "DISPATCHED"
            return True
        return False
    
    @staticmethod
    async def end_emergency(user_id: int):
        """End active emergency session"""
        if user_id in EMERGENCY_SESSIONS:
            EMERGENCY_SESSIONS[user_id]["status"] = "ENDED"
            EMERGENCY_SESSIONS[user_id]["end_time"] = datetime.now()
            return EMERGENCY_SESSIONS[user_id]
        return None


# ──── REST Endpoints ────────────────────────────────────────

@router.post("/start")
async def start_emergency(
    request: EmergencyStartRequest,
    user: Optional[User] = Depends(get_optional_user)
):
    """Start an emergency session with live location"""
    session_id = resolve_session_id(user, request.session_id or generate_session_id())
    location = {
        "latitude": request.location.latitude,
        "longitude": request.location.longitude,
        "accuracy": request.location.accuracy,
        "timestamp": request.location.timestamp or datetime.now().isoformat()
    }
    
    session = await EmergencyDispatcher.start_emergency_session(
        session_id,
        location,
        request.symptoms
    )
    return {
        "status": "ACTIVE",
        "session_id": session_id,
        "message": "Emergency session started. Sharing live location with responders.",
        "data": session
    }


@router.post("/dispatch")
async def dispatch_emergency(
    session_id: Optional[int] = Query(None),
    user: Optional[User] = Depends(get_optional_user)
):
    """Dispatch emergency to nearest hospitals and responders"""
    session_key = resolve_session_id(user, session_id)
    dispatched = await EmergencyDispatcher.dispatch_emergency(session_key)
    
    if not dispatched:
        raise HTTPException(status_code=404, detail="No active emergency session")
    
    session = EMERGENCY_SESSIONS.get(session_key)
    return {
        "status": "DISPATCHED",
        "dispatch_time": datetime.now().isoformat(),
        "nearest_hospitals": session["nearest_hospitals"][:1] if session else [],
        "message": "Emergency dispatched to nearest hospital and ambulance services"
    }


@router.get("/status")
async def get_emergency_status(
    session_id: Optional[int] = Query(None),
    user: Optional[User] = Depends(get_optional_user)
):
    """Get current emergency session status"""
    session_key = resolve_session_id(user, session_id)
    if session_key not in EMERGENCY_SESSIONS:
        raise HTTPException(status_code=404, detail="No active emergency session")
    
    session = EMERGENCY_SESSIONS[session_key]
    return {
        "status": session["status"],
        "duration_seconds": (datetime.now() - session["start_time"]).total_seconds(),
        "last_location": session["last_location"],
        "nearest_hospitals": session["nearest_hospitals"],
        "dispatch_status": session["dispatch_status"],
        "symptoms": session["symptoms"]
    }


@router.post("/location-update")
async def update_emergency_location(
    latitude: float = Query(...),
    longitude: float = Query(...),
    accuracy: float = Query(0),
    session_id: Optional[int] = Query(None),
    user: Optional[User] = Depends(get_optional_user)
):
    """Update live location during emergency"""
    session_key = resolve_session_id(user, session_id)
    location = {
        "latitude": latitude,
        "longitude": longitude,
        "accuracy": accuracy,
        "timestamp": datetime.now().isoformat()
    }
    
    session = await EmergencyDispatcher.update_location(session_key, location)
    
    if not session:
        raise HTTPException(status_code=404, detail="No active emergency session")
    
    # Broadcast to connected clients
    if session_key in CONNECTED_CLIENTS:
        for client in list(CONNECTED_CLIENTS[session_key]):
            try:
                await client.send_json({
                    "type": "location_update",
                    "location": location,
                    "hospitals": session["nearest_hospitals"]
                })
            except Exception:
                pass
    
    return {
        "status": "OK",
        "location": location,
        "nearest_hospitals": session["nearest_hospitals"]
    }


@router.post("/end")
async def end_emergency(
    session_id: Optional[int] = Query(None),
    user: Optional[User] = Depends(get_optional_user)
):
    """End active emergency session"""
    session_key = resolve_session_id(user, session_id)
    session = await EmergencyDispatcher.end_emergency(session_key)
    
    if not session:
        raise HTTPException(status_code=404, detail="No active emergency session")
    
    duration = (session.get("end_time") or datetime.now()) - session["start_time"]
    
    return {
        "status": "ENDED",
        "duration_seconds": duration.total_seconds(),
        "message": "Emergency session ended"
    }


@router.get("/nearby-hospitals")
async def get_nearby_hospitals(
    latitude: float = Query(...),
    longitude: float = Query(...),
    radius_km: float = Query(5.0),
):
    """Get nearest hospitals for emergency location (no auth required)"""
    hospitals = HospitalFinder.find_nearby(
        user_lat=latitude,
        user_lon=longitude,
        radius_km=radius_km,
        emergency_only=True
    )
    
    return {
        "total": len(hospitals),
        "hospitals": hospitals[:5],
        "location": {"latitude": latitude, "longitude": longitude}
    }


# ──── Emergency SMS (no auth required) ──────────────────────

class EmergencySMSRequest(BaseModel):
    phone_numbers: List[str]
    latitude: float
    longitude: float
    message: Optional[str] = ""


@router.post("/send-sms")
async def send_emergency_sms(payload: EmergencySMSRequest):
    """
    Send an emergency SMS alert to contacts — NO auth required.
    Uses plain ASCII text (no emojis, no URLs) so Indian carriers deliver it.
    """
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    from_number = os.getenv("TWILIO_FROM_NUMBER")
    demo_mode = os.getenv("SMS_DEMO_MODE", "0") == "1"

    # Build a clean plain-text message (no emoji, no URL)
    raw_msg = payload.message.strip() if payload.message else ""
    # Strip any non-ASCII characters (emoji, unicode)
    clean_msg = re.sub(r'[^\x00-\x7F]+', '', raw_msg).strip()
    # Strip any URLs that might sneak in (Indian carriers block them)
    clean_msg = re.sub(r'https?://\S+', '', clean_msg).strip()

    if not clean_msg:
        clean_msg = (
            f"EMERGENCY ALERT from SymptoCare! "
            f"A user needs immediate help. "
            f"Location: Lat {payload.latitude:.6f}, Lon {payload.longitude:.6f}. "
            f"Please respond urgently or call 108 for ambulance."
        )

    if demo_mode or not account_sid or not auth_token or not from_number:
        return {
            "status": "ok",
            "sent": len(payload.phone_numbers),
            "failed": 0,
            "demo": True,
            "message_preview": clean_msg,
        }

    from twilio.rest import Client
    from twilio.base.exceptions import TwilioRestException

    client = Client(account_sid, auth_token)
    results = []
    sent = 0
    failed = 0

    for phone in payload.phone_numbers:
        # Normalize: ensure +91 prefix for Indian numbers
        num = phone.strip()
        if not num.startswith("+"):
            num = "+91" + num.lstrip("0")

        try:
            message = client.messages.create(
                body=clean_msg,
                from_=from_number,
                to=num,
            )
            sent += 1
            results.append({"phone": num, "status": "sent", "sid": message.sid})
        except TwilioRestException as exc:
            failed += 1
            results.append({"phone": num, "status": "failed", "error": str(exc.msg)})
        except Exception as exc:
            failed += 1
            results.append({"phone": num, "status": "failed", "error": str(exc)})

    return {
        "status": "ok",
        "sent": sent,
        "failed": failed,
        "results": results,
        "message_preview": clean_msg,
    }


# ──── WebSocket Endpoint for Real-time Updates ──────────────

@router.websocket("/ws/{client_id}")
async def websocket_emergency_endpoint(websocket: WebSocket, client_id: int):
    """WebSocket for real-time emergency updates"""
    await websocket.accept()
    
    if client_id not in CONNECTED_CLIENTS:
        CONNECTED_CLIENTS[client_id] = set()
    
    CONNECTED_CLIENTS[client_id].add(websocket)
    
    try:
        while True:
            data = await websocket.receive_json()
            
            if data.get("type") == "location_update":
                location = data.get("location")
                session = await EmergencyDispatcher.update_location(client_id, location)
                
                # Broadcast to all connected clients for this user
                update_message = {
                    "type": "location_update",
                    "location": location,
                    "hospitals": session["nearest_hospitals"] if session else [],
                    "timestamp": datetime.now().isoformat()
                }
                
                for client in CONNECTED_CLIENTS.get(client_id, set()):
                    try:
                        await client.send_json(update_message)
                    except Exception:
                        pass
            
            elif data.get("type") == "dispatch":
                await EmergencyDispatcher.dispatch_emergency(client_id)
                dispatch_message = {
                    "type": "dispatch_confirmed",
                    "status": "DISPATCHED",
                    "timestamp": datetime.now().isoformat()
                }
                
                for client in CONNECTED_CLIENTS.get(client_id, set()):
                    try:
                        await client.send_json(dispatch_message)
                    except Exception:
                        pass
            
            elif data.get("type") == "end":
                await EmergencyDispatcher.end_emergency(client_id)
                end_message = {
                    "type": "emergency_ended",
                    "status": "ENDED"
                }
                
                for client in CONNECTED_CLIENTS.get(client_id, set()):
                    try:
                        await client.send_json(end_message)
                    except Exception:
                        pass
                break
    
    except WebSocketDisconnect:
        CONNECTED_CLIENTS[client_id].discard(websocket)
