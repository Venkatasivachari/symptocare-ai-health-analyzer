from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    
    # Profile information
    phone = Column(String(20), default="")
    age = Column(Integer, default=None)
    gender = Column(String(20), default="")  # male, female, other
    blood_group = Column(String(10), default="")  # A+, A-, B+, B-, AB+, AB-, O+, O-
    address = Column(String(255), default="")
    city = Column(String(100), default="")
    country = Column(String(100), default="")
    
    # Medical history
    allergies = Column(JSON, default=[])  # List of known allergies
    chronic_conditions = Column(JSON, default=[])  # List of chronic conditions
    current_medications = Column(JSON, default=[])  # List of current medications
    
    # Emergency contact
    emergency_contact_name = Column(String(100), default="")
    emergency_contact_phone = Column(String(20), default="")
    
    # Preferences
    preferred_language = Column(String(20), default="en")
    notifications_enabled = Column(Integer, default=1)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationship
    analyses = relationship("Analysis", back_populates="user", cascade="all, delete-orphan")
    symptom_logs = relationship("SymptomLog", back_populates="user", cascade="all, delete-orphan")
    emergency_contacts = relationship("EmergencyContactEntry", back_populates="user", cascade="all, delete-orphan")


class Analysis(Base):
    __tablename__ = "analyses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    # Input data
    symptoms = Column(JSON, nullable=False)           # List of symptom names
    severity = Column(String(20), nullable=False)      # mild / moderate / severe
    duration = Column(String(50), nullable=False)      # "Just today", "Few days", etc.
    conditions = Column(JSON, default=[])              # Existing conditions list
    additional_notes = Column(Text, default="")

    # Results
    risk_level = Column(String(20), nullable=False)    # low / medium / high
    risk_score = Column(Float, nullable=False)         # 0-100
    diagnosis_summary = Column(Text, nullable=False)
    recommendations = Column(JSON, default=[])         # List of recommendation strings
    precautions = Column(JSON, default=[])             # List of precaution strings
    when_to_see_doctor = Column(JSON, default=[])      # When to seek medical help
    possible_diseases = Column(JSON, default=[])       # Matched diseases with confidence

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    # Relationship
    user = relationship("User", back_populates="analyses")


class SymptomLog(Base):
    __tablename__ = "symptom_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    log_date = Column(DateTime, nullable=False, index=True)
    symptoms = Column(JSON, nullable=False)
    severity = Column(String(20), nullable=False)
    notes = Column(Text, default="")

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="symptom_logs")


class EmergencyContactEntry(Base):
    __tablename__ = "emergency_contacts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    name = Column(String(120), nullable=False)
    phone = Column(String(40), nullable=False)
    verified = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="emergency_contacts")
