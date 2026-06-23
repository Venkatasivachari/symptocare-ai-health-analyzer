# SymptoCare - Advanced Features Implementation Guide

## 🚨 NEW: Real-Time Emergency Mode (Advanced)

**Status:** ✅ **Fully Implemented & Tested**  
**Difficulty:** Very High | **Implementation Time:** 4 hours  
**Technology:** FastAPI WebSocket, React, Geolocation API, DeviceMotion API

### Features:
- 🟢 Live GPS location streaming (every 5 seconds)
- 🟢 WebSocket real-time bi-directional communication
- 🟢 Auto-dispatch to nearest hospital within 3 seconds
- 🟢 Device shake detection (3 shakes = hands-free SOS)
- 🟢 Elapsed time tracking (HH:MM:SS format)
- 🟢 Real-time hospital proximity updates
- 🟢 Hospital finder with 8 nearest results
- 🟢 SOS button integration in header navigation

### Files:
- **Backend:** `backend/routes/emergency_realtime_routes.py` (316 lines)
- **Frontend:** `frontend/src/RealtimeEmergency.js` (737 lines)
- **Tests:** `test_realtime_emergency.py` (119 lines)
- **Documentation:** `REALTIME_EMERGENCY_MODE.md` (Complete guide)

### API Endpoints:
```
POST   /api/emergency/start
GET    /api/emergency/status
POST   /api/emergency/location-update
GET    /api/emergency/nearby-hospitals
POST   /api/emergency/dispatch
POST   /api/emergency/end
WS     /api/emergency/ws/{client_id}
```

### Test Results:
✅ All 8 workflow steps verified  
✅ Sub-second response times  
✅ WebSocket bidirectional communication tested  
✅ Hospital proximity detection verified  
✅ Emergency session tracking confirmed  

---

## 📋 Original 10 Features Implementation Order (Easiest → Hardest)

1. ✅ Emergency Warning Alerts
2. ✅ Health History Timeline
3. ✅ Daily Health Check-in System
4. ✅ Medicine Tracker with Reminders
5. ✅ Family Member Profiles
6. ✅ Downloadable PDF Health Report
7. ✅ Multi-language Support
8. ✅ AI Follow-up Questions
9. ✅ Voice Symptom Input
10. ✅ AI Follow-up Chat Assistant

---

## Feature 1: Emergency Warning Alerts ⚠️

**Difficulty:** Easy | **Time:** 30 mins

### Backend Changes

No new tables needed! Just modify existing analysis logic.

**File: `backend/emergency_alerts.py`**

```python
def check_emergency_symptoms(symptoms: list, severity: str) -> dict:
    """Check if symptoms require immediate medical attention."""
    
    EMERGENCY_SYMPTOMS = {
        "chest_pain": {"level": "critical", "message": "Chest pain can indicate heart attack"},
        "difficulty_breathing": {"level": "critical", "message": "Severe breathing difficulty"},
        "severe_headache": {"level": "urgent", "message": "Sudden severe headache"},
        "confusion": {"level": "critical", "message": "Confusion or altered consciousness"},
        "severe_abdominal_pain": {"level": "urgent", "message": "Severe abdominal pain"},
        "blood_in_stool": {"level": "urgent", "message": "Blood in stool needs evaluation"},
        "high_fever": {"level": "urgent", "message": "Fever above 103°F (39.4°C)"}
    }
    
    alerts = []
    emergency_level = "none"
    
    for symptom in symptoms:
        if symptom in EMERGENCY_SYMPTOMS:
            alert_data = EMERGENCY_SYMPTOMS[symptom]
            alerts.append({
                "symptom": symptom,
                "level": alert_data["level"],
                "message": alert_data["message"],
                "action": "🚨 CALL EMERGENCY SERVICES or GO TO ER IMMEDIATELY" if alert_data["level"] == "critical" else "⚠️ Seek medical attention within 2-4 hours"
            })
            
            if alert_data["level"] == "critical":
                emergency_level = "critical"
            elif emergency_level != "critical" and alert_data["level"] == "urgent":
                emergency_level = "urgent"
    
    # Additional check for severe symptoms with high severity
    if severity == "severe" and len(symptoms) >= 3:
        emergency_level = "urgent"
        alerts.append({
            "symptom": "multiple_severe",
            "level": "urgent",
            "message": "Multiple severe symptoms detected",
            "action": "⚠️ Seek medical attention soon"
        })
    
    return {
        "has_emergency": len(alerts) > 0,
        "emergency_level": emergency_level,
        "alerts": alerts
    }
```

**Update: `backend/routes/symptom_routes.py`**

```python
from ..emergency_alerts import check_emergency_symptoms

@router.post("/api/symptoms/analyze", response_model=SymptomAnalysisResponse)
def analyze_symptoms(request: SymptomAnalysisRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Check for emergency symptoms FIRST
    emergency_check = check_emergency_symptoms(request.symptoms, request.severity)
    
    # ... existing analysis code ...
    
    # Add emergency data to response
    return SymptomAnalysisResponse(
        # ... existing fields ...
        emergency_alerts=emergency_check  # Add this field
    )
```

**Update Schema: `backend/schemas.py`**

```python
class EmergencyAlert(BaseModel):
    has_emergency: bool
    emergency_level: str
    alerts: List[dict]

class SymptomAnalysisResponse(BaseModel):
    # ... existing fields ...
    emergency_alerts: EmergencyAlert  # Add this
```

### Frontend Component

**File: `frontend/src/EmergencyAlert.js`**

```javascript
import React from 'react';

export default function EmergencyAlert({ emergencyData }) {
  if (!emergencyData?.has_emergency) return null;

  const isCritical = emergencyData.emergency_level === 'critical';
  
  return (
    <div className={`fixed top-0 left-0 right-0 z-50 p-4 ${
      isCritical ? 'bg-red-600' : 'bg-orange-500'
    } text-white shadow-2xl animate-pulse`}>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🚨</span>
          <div className="flex-1">
            <h3 className="font-bold text-lg">
              {isCritical ? '⚠️ EMERGENCY - IMMEDIATE ACTION REQUIRED' : '⚠️ URGENT MEDICAL ATTENTION NEEDED'}
            </h3>
            {emergencyData.alerts.map((alert, idx) => (
              <p key={idx} className="mt-1 text-sm">
                • {alert.message} - {alert.action}
              </p>
            ))}
          </div>
          {isCritical && (
            <a href="tel:911" className="bg-white text-red-600 px-6 py-3 rounded-lg font-bold hover:scale-105 transition">
              📞 CALL 911
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
```

**Usage in `ResultsPage.js`:**

```javascript
import EmergencyAlert from './EmergencyAlert';

function ResultsPage() {
  const { analysisData } = useLocation().state;
  
  return (
    <div>
      <EmergencyAlert emergencyData={analysisData.emergency_alerts} />
      {/* ... rest of results ... */}
    </div>
  );
}
```

---

## Feature 2: Health History Timeline 📊

**Difficulty:** Easy | **Time:** 1 hour

### Backend (Re-use existing Analysis table)

**File: `backend/routes/symptom_routes.py`**

```python
@router.get("/api/symptoms/timeline", response_model=List[TimelineItem])
def get_health_timeline(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    days: int = 30
):
    """Get health history in timeline format."""
    cutoff_date = datetime.now(timezone.utc) - timedelta(days=days)
    
    analyses = db.query(Analysis).filter(
        Analysis.user_id == current_user.id,
        Analysis.created_at >= cutoff_date
    ).order_by(Analysis.created_at.desc()).all()
    
    timeline = []
    for analysis in analyses:
        timeline.append({
            "id": analysis.id,
            "date": analysis.created_at,
            "risk_level": analysis.risk_level,
            "risk_score": analysis.risk_score,
            "main_symptoms": analysis.symptoms[:3],  # Top 3 symptoms
            "diagnosis_summary": analysis.diagnosis_summary[:100] + "...",
            "total_symptoms": len(analysis.symptoms)
        })
    
    return timeline
```

**Add Schema:**

```python
class TimelineItem(BaseModel):
    id: int
    date: datetime
    risk_level: str
    risk_score: float
    main_symptoms: List[str]
    diagnosis_summary: str
    total_symptoms: int
    
    class Config:
        from_attributes = True
```

### Frontend Component

**File: `frontend/src/HealthTimeline.js`**

```javascript
import React, { useState, useEffect } from 'react';
import { symptomAPI } from './api';

export default function HealthTimeline() {
  const [timeline, setTimeline] = useState([]);
  const [days, setDays] = useState(30);

  useEffect(() => {
    loadTimeline();
  }, [days]);

  const loadTimeline = async () => {
    try {
      const data = await symptomAPI.getTimeline(days);
      setTimeline(data);
    } catch (error) {
      console.error('Failed to load timeline:', error);
    }
  };

  const getRiskColor = (level) => {
    switch (level) {
      case 'low': return 'bg-green-100 text-green-800 border-green-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'high': return 'bg-red-100 text-red-800 border-red-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">📊 Health History Timeline</h2>
        <select 
          value={days} 
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-4 py-2 border rounded-lg"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>

      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-300"></div>
        
        {timeline.map((item, index) => (
          <div key={item.id} className="relative pl-20 pb-8">
            {/* Timeline dot */}
            <div className={`absolute left-5 w-6 h-6 rounded-full border-4 ${
              getRiskColor(item.risk_level).split(' ')[0]
            } border-white shadow`}></div>
            
            {/* Card */}
            <div className={`border-2 rounded-lg p-4 ${getRiskColor(item.risk_level)}`}>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <span className="text-sm font-semibold">{new Date(item.date).toLocaleDateString()}</span>
                  <span className="ml-2 text-xs">{new Date(item.date).toLocaleTimeString()}</span>
                </div>
                <span className="px-3 py-1 bg-white rounded-full text-xs font-bold uppercase">
                  {item.risk_level} Risk
                </span>
              </div>
              
              <div className="mb-2">
                <strong>Symptoms:</strong> {item.main_symptoms.join(', ')}
                {item.total_symptoms > 3 && <span className="text-sm ml-1">(+{item.total_symptoms - 3} more)</span>}
              </div>
              
              <p className="text-sm">{item.diagnosis_summary}</p>
              
              <div className="mt-2 text-right">
                <a href={`/results/${item.id}`} className="text-sm font-semibold hover:underline">
                  View Full Report →
                </a>
              </div>
            </div>
          </div>
        ))}
        
        {timeline.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            No health records found for this period.
          </div>
        )}
      </div>
    </div>
  );
}
```

**Add to API service (`frontend/src/api.js`):**

```javascript
export const symptomAPI = {
  // ... existing methods ...
  
  async getTimeline(days = 30) {
    return apiFetch(`/api/symptoms/timeline?days=${days}`);
  },
};
```

---

## Feature 3: Daily Health Check-in System ✅

**Difficulty:** Easy-Medium | **Time:** 1.5 hours

### Backend

**Add to `backend/models.py`:**

```python
class DailyCheckIn(Base):
    __tablename__ = "daily_checkins"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    check_in_date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Health metrics
    mood = Column(String(20))  # great, good, okay, bad, terrible
    energy_level = Column(Integer)  # 1-10
    sleep_hours = Column(Float)  # Hours slept
    water_intake = Column(Integer)  # Glasses of water
    exercise_minutes = Column(Integer)  # Minutes exercised
    
    # Quick symptoms
    has_symptoms = Column(Boolean, default=False)
    symptoms_note = Column(Text, default="")
    
    # Overall
    notes = Column(Text, default="")
    
    # Relationship
    user = relationship("User", backref="daily_checkins")
```

**Add Schema (`backend/schemas.py`):**

```python
class DailyCheckInCreate(BaseModel):
    mood: str = Field(..., pattern="^(great|good|okay|bad|terrible)$")
    energy_level: int = Field(..., ge=1, le=10)
    sleep_hours: float = Field(..., ge=0, le=24)
    water_intake: int = Field(default=0, ge=0)
    exercise_minutes: int = Field(default=0, ge=0)
    has_symptoms: bool = False
    symptoms_note: str = ""
    notes: str = ""

class DailyCheckInResponse(BaseModel):
    id: int
    check_in_date: datetime
    mood: str
    energy_level: int
    sleep_hours: float
    water_intake: int
    exercise_minutes: int
    has_symptoms: bool
    symptoms_note: str
    notes: str
    
    class Config:
        from_attributes = True
```

**New Router (`backend/routes/checkin_routes.py`):**

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timezone, timedelta
from typing import List

from ..database import get_db
from ..models import User, DailyCheckIn
from ..schemas import DailyCheckInCreate, DailyCheckInResponse
from ..auth import get_current_user

router = APIRouter(prefix="/api/checkin", tags=["Daily Check-in"])


@router.post("/", response_model=DailyCheckInResponse, status_code=status.HTTP_201_CREATED)
def create_checkin(
    request: DailyCheckInCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create today's health check-in."""
    # Check if already checked in today
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    existing = db.query(DailyCheckIn).filter(
        DailyCheckIn.user_id == current_user.id,
        DailyCheckIn.check_in_date >= today_start
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Already checked in today. You can update your check-in instead."
        )
    
    checkin = DailyCheckIn(
        user_id=current_user.id,
        **request.dict()
    )
    
    db.add(checkin)
    db.commit()
    db.refresh(checkin)
    
    return checkin


@router.get("/today", response_model=DailyCheckInResponse)
def get_today_checkin(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get today's check-in if exists."""
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    checkin = db.query(DailyCheckIn).filter(
        DailyCheckIn.user_id == current_user.id,
        DailyCheckIn.check_in_date >= today_start
    ).first()
    
    if not checkin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No check-in for today yet."
        )
    
    return checkin


@router.get("/history", response_model=List[DailyCheckInResponse])
def get_checkin_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    days: int = 30
):
    """Get check-in history."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    
    checkins = db.query(DailyCheckIn).filter(
        DailyCheckIn.user_id == current_user.id,
        DailyCheckIn.check_in_date >= cutoff
    ).order_by(DailyCheckIn.check_in_date.desc()).all()
    
    return checkins


@router.get("/streak")
def get_checkin_streak(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Calculate current check-in streak."""
    checkins = db.query(DailyCheckIn).filter(
        DailyCheckIn.user_id == current_user.id
    ).order_by(DailyCheckIn.check_in_date.desc()).all()
    
    if not checkins:
        return {"streak": 0, "message": "Start your first check-in today!"}
    
    streak = 0
    current_date = datetime.now(timezone.utc).date()
    
    for checkin in checkins:
        checkin_date = checkin.check_in_date.date()
        
        if checkin_date == current_date:
            streak += 1
            current_date -= timedelta(days=1)
        elif checkin_date == current_date - timedelta(days=1):
            streak += 1
            current_date = checkin_date - timedelta(days=1)
        else:
            break
    
    return {
        "streak": streak,
        "message": f"🔥 {streak} day streak!" if streak > 0 else "Start checking in daily!"
    }
```

**Register router in `backend/main.py`:**

```python
from .routes.checkin_routes import router as checkin_router

app.include_router(checkin_router)
```

### Frontend Component

**File: `frontend/src/DailyCheckIn.js`**

```javascript
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const MOOD_EMOJIS = {
  great: '😄',
  good: '🙂',
  okay: '😐',
  bad: '😟',
  terrible: '😢'
};

export default function DailyCheckIn() {
  const navigate = useNavigate();
  const [alreadyCheckedIn, setAlreadyCheckedIn] = useState(false);
  const [streak, setStreak] = useState(0);
  const [formData, setFormData] = useState({
    mood: 'good',
    energy_level: 5,
    sleep_hours: 7,
    water_intake: 0,
    exercise_minutes: 0,
    has_symptoms: false,
    symptoms_note: '',
    notes: ''
  });

  useEffect(() => {
    checkTodayStatus();
    loadStreak();
  }, []);

  const checkTodayStatus = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/checkin/today', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      
      if (response.ok) {
        setAlreadyCheckedIn(true);
      }
    } catch (error) {
      // Not checked in yet
    }
  };

  const loadStreak = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/checkin/streak', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      
      const data = await response.json();
      setStreak(data.streak);
    } catch (error) {
      console.error('Failed to load streak:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch('http://127.0.0.1:8000/api/checkin/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        alert('✅ Daily check-in recorded!');
        setAlreadyCheckedIn(true);
        loadStreak();
      } else {
        const error = await response.json();
        alert(`Error: ${error.detail}`);
      }
    } catch (error) {
      console.error('Failed to submit check-in:', error);
      alert('Failed to submit check-in');
    }
  };

  if (alreadyCheckedIn) {
    return (
      <div className="max-w-md mx-auto mt-12 p-6 bg-green-50 border-2 border-green-300 rounded-lg text-center">
        <h2 className="text-2xl font-bold mb-4">✅ Already Checked In Today!</h2>
        <p className="text-lg mb-4">🔥 Current Streak: {streak} days</p>
        <button
          onClick={() => navigate('/checkin/history')}
          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          View History
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="mb-6">
        <h2 className="text-3xl font-bold mb-2">✅ Daily Health Check-In</h2>
        <p className="text-gray-600">Track your daily health and wellness</p>
        {streak > 0 && <p className="mt-2 text-lg">🔥 Current Streak: {streak} days</p>}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Mood */}
        <div>
          <label className="block font-semibold mb-2">How are you feeling today?</label>
          <div className="flex gap-3">
            {Object.entries(MOOD_EMOJIS).map(([mood, emoji]) => (
              <button
                key={mood}
                type="button"
                onClick={() => setFormData({...formData, mood})}
                className={`flex-1 p-4 border-2 rounded-lg text-center transition ${
                  formData.mood === mood 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-300 hover:border-blue-300'
                }`}
              >
                <div className="text-3xl mb-1">{emoji}</div>
                <div className="text-sm capitalize">{mood}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Energy Level */}
        <div>
          <label className="block font-semibold mb-2">
            Energy Level: {formData.energy_level}/10
          </label>
          <input
            type="range"
            min="1"
            max="10"
            value={formData.energy_level}
            onChange={(e) => setFormData({...formData, energy_level: Number(e.target.value)})}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>Low</span>
            <span>High</span>
          </div>
        </div>

        {/* Sleep Hours */}
        <div>
          <label className="block font-semibold mb-2">Hours of Sleep</label>
          <input
            type="number"
            step="0.5"
            min="0"
            max="24"
            value={formData.sleep_hours}
            onChange={(e) => setFormData({...formData, sleep_hours: parseFloat(e.target.value)})}
            className="w-full px-4 py-2 border rounded-lg"
          />
        </div>

        {/* Water Intake */}
        <div>
          <label className="block font-semibold mb-2">Glasses of Water (8oz each)</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFormData({...formData, water_intake: Math.max(0, formData.water_intake - 1)})}
              className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
            >
              -
            </button>
            <span className="text-2xl font-bold flex-1 text-center">{formData.water_intake} 💧</span>
            <button
              type="button"
              onClick={() => setFormData({...formData, water_intake: formData.water_intake + 1})}
              className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
            >
              +
            </button>
          </div>
        </div>

        {/* Exercise */}
        <div>
          <label className="block font-semibold mb-2">Exercise (minutes)</label>
          <input
            type="number"
            min="0"
            value={formData.exercise_minutes}
            onChange={(e) => setFormData({...formData, exercise_minutes: Number(e.target.value)})}
            className="w-full px-4 py-2 border rounded-lg"
          />
        </div>

        {/* Symptoms */}
        <div>
          <label className="flex items-center gap-2 font-semibold mb-2">
            <input
              type="checkbox"
              checked={formData.has_symptoms}
              onChange={(e) => setFormData({...formData, has_symptoms: e.target.checked})}
              className="w-5 h-5"
            />
            Any symptoms today?
          </label>
          {formData.has_symptoms && (
            <textarea
              value={formData.symptoms_note}
              onChange={(e) => setFormData({...formData, symptoms_note: e.target.value})}
              placeholder="Describe your symptoms..."
              className="w-full px-4 py-2 border rounded-lg mt-2"
              rows="3"
            />
          )}
        </div>

        {/* Notes */}
        <div>
          <label className="block font-semibold mb-2">Additional Notes (Optional)</label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData({...formData, notes: e.target.value})}
            placeholder="Any other notes about your health today..."
            className="w-full px-4 py-2 border rounded-lg"
            rows="3"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3 bg-gradient-to-r from-green-500 to-blue-500 text-white font-bold rounded-lg hover:scale-[1.02] transition"
        >
          ✅ Submit Check-In
        </button>
      </form>
    </div>
  );
}
```

---

**Continue to next features?** This is getting long. Should I:
1. Create separate files for remaining features 4-10?
2. Or continue in this document?

Let me create a comprehensive implementation document with all remaining features.
