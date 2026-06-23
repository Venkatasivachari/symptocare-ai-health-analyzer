from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime


# ─── Auth Schemas ───────────────────────────────────────────

class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=72)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    token: str
    user: "UserResponse"


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = ""
    age: Optional[int] = None
    gender: Optional[str] = ""
    blood_group: Optional[str] = ""
    address: Optional[str] = ""
    city: Optional[str] = ""
    country: Optional[str] = ""
    allergies: Optional[List[str]] = []
    chronic_conditions: Optional[List[str]] = []
    current_medications: Optional[List[str]] = []
    emergency_contact_name: Optional[str] = ""
    emergency_contact_phone: Optional[str] = ""
    preferred_language: Optional[str] = "en"
    notifications_enabled: Optional[int] = 1
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    allergies: Optional[List[str]] = None
    chronic_conditions: Optional[List[str]] = None
    current_medications: Optional[List[str]] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    preferred_language: Optional[str] = None
    notifications_enabled: Optional[int] = None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=6)
    new_password: str = Field(..., min_length=6, max_length=72)


# ─── Symptom Analysis Schemas ───────────────────────────────

class SymptomAnalysisRequest(BaseModel):
    symptoms: List[str] = Field(..., min_length=1)
    severity: str = Field(..., pattern="^(mild|moderate|severe)$")
    duration: str
    conditions: List[str] = []
    additional_notes: str = ""


#  ─── Medicine Schema ───────────────────────────────────────

class Medicine(BaseModel):
    name: str
    dosage: str
    purpose: str
    type: str


class PossibleDisease(BaseModel):
    name: str
    confidence: float
    category: str
    description: str
    specialist: str
    urgency: str
    matched_symptoms: List[str]
    unmatched_symptoms: List[str]
    total_symptoms: int
    matched_count: int
    medicines: List[Medicine] = []
    home_remedies: List[str] = []
    medicine_precautions: str = ""


class SymptomAnalysisResponse(BaseModel):
    id: int
    risk_level: str
    risk_score: float
    diagnosis_summary: str
    recommendations: List[str]
    precautions: List[str]
    when_to_see_doctor: List[str]
    possible_diseases: List[PossibleDisease] = []
    symptoms: List[str]
    severity: str
    duration: str
    conditions: List[str]
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Public AI Analysis Response (no DB fields) ────────────

class AIAnalysisResponse(BaseModel):
    risk_level: str
    risk_score: float
    diagnosis_summary: str
    recommendations: List[str]
    precautions: List[str]
    when_to_see_doctor: List[str]
    possible_diseases: List[PossibleDisease] = []


# ─── History Schemas ────────────────────────────────────────

class AnalysisHistoryResponse(BaseModel):
    total: int
    analyses: List[SymptomAnalysisResponse]


# ─── Emergency Location Schemas ───────────────────────────

class EmergencyLocationUpdate(BaseModel):
    latitude: float
    longitude: float
    accuracy_m: Optional[float] = None
    speed_mps: Optional[float] = None
    heading_deg: Optional[float] = None
    source: Optional[str] = "browser"


class EmergencyLocationLog(BaseModel):
    id: str
    user_id: int
    latitude: float
    longitude: float
    accuracy_m: Optional[float] = None
    speed_mps: Optional[float] = None
    heading_deg: Optional[float] = None
    source: Optional[str] = "browser"
    created_at: datetime


class EmergencyContact(BaseModel):
    name: Optional[str] = None
    phone: str


class EmergencyBroadcastRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=500)
    contacts: List[EmergencyContact] = Field(..., min_length=1)
    consent: bool = Field(..., description="User confirmed consent to notify contacts")


class EmergencyContactCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    phone: str = Field(..., min_length=5, max_length=40)


class EmergencyContactResponse(BaseModel):
    id: int
    name: str
    phone: str
    verified: bool
    created_at: datetime

    class Config:
        from_attributes = True


class EmergencyContactListResponse(BaseModel):
    total: int
    contacts: List[EmergencyContactResponse]


class EmergencyContactVerifyRequest(BaseModel):
    code: str = Field(..., min_length=4, max_length=10)


class EmergencyContactVerifyResponse(BaseModel):
    status: str
    verified: bool


# ─── Symptom Timeline Schemas ─────────────────────────────

class SymptomLogCreate(BaseModel):
    log_date: datetime
    symptoms: List[str] = Field(..., min_length=1)
    severity: str = Field(..., pattern="^(mild|moderate|severe)$")
    notes: str = ""


class SymptomLogResponse(BaseModel):
    id: int
    log_date: datetime
    symptoms: List[str]
    severity: str
    notes: str
    created_at: datetime

    class Config:
        from_attributes = True


class SymptomLogListResponse(BaseModel):
    total: int
    logs: List[SymptomLogResponse]


# ─── Medication Safety Schemas ────────────────────────────

class MedicationSafetyRequest(BaseModel):
    medicines: List[str] = Field(..., min_length=1)
    conditions: List[str] = []


class MedicationWarning(BaseModel):
    medicine: str
    issue: str
    severity: str
    guidance: str


class MedicationSafetyResponse(BaseModel):
    warnings: List[MedicationWarning]
    safe: List[str]


# ─── Medical Shop Schemas ──────────────────────────────────

class PharmacySearchRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    radius_km: float = Field(default=10.0, ge=1, le=50)
    limit: int = Field(default=20, ge=1, le=100)


class PharmacyNameSearchRequest(BaseModel):
    name: str = Field(..., min_length=2)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    limit: int = Field(default=10, ge=1, le=50)


class PharmacyResponse(BaseModel):
    id: int
    name: str
    type: str
    latitude: float
    longitude: float
    address: str
    phone: str
    open_24x7: bool
    opening_hours: Optional[str] = None
    has_prescription_service: bool
    home_delivery: bool
    distance_km: float
    website: Optional[str] = None
    operator: Optional[str] = None
    brand: Optional[str] = None
    rating: Optional[float] = None


class PharmacyListResponse(BaseModel):
    total: int
    pharmacies: List[PharmacyResponse]
    search_location: dict


# ─── Report SMS Schemas ──────────────────────────────────

class ReportSMSContact(BaseModel):
    name: Optional[str] = None
    phone: str = Field(..., min_length=5, max_length=40)


class ReportSMSRequest(BaseModel):
    phone_numbers: List[ReportSMSContact] = Field(..., min_length=1, max_length=10)
    report: dict = Field(..., description="Report data including symptoms, risk, diagnosis")
    location: Optional[dict] = Field(None, description="User location {latitude, longitude}")


class ReportSMSResponse(BaseModel):
    status: str
    sent: int
    failed: int
    results: List[dict]
    report_summary: str
    demo: bool = False


# Rebuild for forward references
AuthResponse.model_rebuild()
