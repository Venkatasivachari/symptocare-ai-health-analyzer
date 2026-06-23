# Features 4-7: Medicine Tracker, Family Profiles, PDF Reports, Multi-language

## Feature 4: Medicine Tracker with Reminders 💊

**Difficulty:** Medium | **Time:** 2 hours

### Backend

**Add to `backend/models.py`:**

```python
class Medicine(Base):
    __tablename__ = "medicines"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True)
    
    # Medicine details
    name = Column(String(200), nullable=False)
    dosage = Column(String(100))  # e.g., "500mg", "2 tablets"
    frequency = Column(String(50))  # daily, twice_daily, weekly, as_needed
    time_of_day = Column(JSON, default=[])  # ["morning", "evening"]
    
    # Schedule
    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime, nullable=True)
    
    # Reminders
    reminder_times = Column(JSON, default=[])  # ["08:00", "20:00"]
    reminder_enabled = Column(Boolean, default=True)
    
    # Additional info
    purpose = Column(Text, default="")
    side_effects = Column(Text, default="")
    notes = Column(Text, default="")
    
    # Status
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships
    user = relationship("User", backref="medicines")
    doses = relationship("MedicineDose", back_populates="medicine", cascade="all, delete-orphan")


class MedicineDose(Base):
    __tablename__ = "medicine_doses"
    
    id = Column(Integer, primary_key=True, index=True)
    medicine_id = Column(Integer, ForeignKey("medicines.id"), nullable=False)
    
    scheduled_time = Column(DateTime, nullable=False)
    taken_time = Column(DateTime, nullable=True)
    status = Column(String(20), default="pending")  # pending, taken, missed, skipped
    notes = Column(Text, default="")
    
    # Relationship
    medicine = relationship("Medicine", back_populates="doses")
```

**Schemas (`backend/schemas.py`):**

```python
class MedicineCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    dosage: str
    frequency: str = Field(..., pattern="^(daily|twice_daily|three_times_daily|weekly|as_needed)$")
    time_of_day: List[str] = []
    start_date: datetime
    end_date: Optional[datetime] = None
    reminder_times: List[str] = []
    reminder_enabled: bool = True
    purpose: str = ""
    side_effects: str = ""
    notes: str = ""

class MedicineResponse(BaseModel):
    id: int
    name: str
    dosage: str
    frequency: str
    time_of_day: List[str]
    start_date: datetime
    end_date: Optional[datetime]
    reminder_times: List[str]
    reminder_enabled: bool
    purpose: str
    is_active: bool
    next_dose: Optional[datetime] = None
    
    class Config:
        from_attributes = True

class MedicineDoseCreate(BaseModel):
    medicine_id: int
    scheduled_time: datetime
    status: str = "taken"
    notes: str = ""

class MedicineDoseResponse(BaseModel):
    id: int
    medicine_id: int
    scheduled_time: datetime
    taken_time: Optional[datetime]
    status: str
    notes: str
    medicine_name: Optional[str] = None
    
    class Config:
        from_attributes = True
```

**New Router (`backend/routes/medicine_routes.py`):**

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timezone, timedelta
from typing import List

from ..database import get_db
from ..models import User, Medicine, MedicineDose
from ..schemas import MedicineCreate, MedicineResponse, MedicineDoseCreate, MedicineDoseResponse
from ..auth import get_current_user

router = APIRouter(prefix="/api/medicines", tags=["Medicines"])


@router.post("/", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
def create_medicine(
    request: MedicineCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Add a new medicine to track."""
    medicine = Medicine(
        user_id=current_user.id,
        **request.dict()
    )
    
    db.add(medicine)
    db.commit()
    db.refresh(medicine)
    
    # Generate initial doses for the next 7 days
    generate_doses_for_medicine(medicine, db)
    
    return medicine


@router.get("/active", response_model=List[MedicineResponse])
def get_active_medicines(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all active medicines."""
    medicines = db.query(Medicine).filter(
        Medicine.user_id == current_user.id,
        Medicine.is_active == True
    ).all()
    
    for med in medicines:
        med.next_dose = get_next_dose_time(med, db)
    
    return medicines


@router.get("/today-schedule", response_model=List[MedicineDoseResponse])
def get_today_schedule(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get today's medicine schedule."""
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    
    doses = db.query(MedicineDose).join(Medicine).filter(
        Medicine.user_id == current_user.id,
        Medicine.is_active == True,
        MedicineDose.scheduled_time >= today_start,
        MedicineDose.scheduled_time < today_end
    ).order_by(MedicineDose.scheduled_time).all()
    
    # Add medicine name to each dose
    result = []
    for dose in doses:
        dose_dict = MedicineDoseResponse.from_orm(dose).dict()
        dose_dict['medicine_name'] = dose.medicine.name
        result.append(dose_dict)
    
    return result


@router.post("/doses/", response_model=MedicineDoseResponse)
def record_dose(
    request: MedicineDoseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Record that a dose was taken."""
    # Verify medicine belongs to user
    medicine = db.query(Medicine).filter(
        Medicine.id == request.medicine_id,
        Medicine.user_id == current_user.id
    ).first()
    
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found")
    
    dose = MedicineDose(
        medicine_id=request.medicine_id,
        scheduled_time=request.scheduled_time,
        taken_time=datetime.now(timezone.utc),
        status=request.status,
        notes=request.notes
    )
    
    db.add(dose)
    db.commit()
    db.refresh(dose)
    
    return dose


@router.put("/{medicine_id}/toggle")
def toggle_medicine(
    medicine_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Activate/deactivate a medicine."""
    medicine = db.query(Medicine).filter(
        Medicine.id == medicine_id,
        Medicine.user_id == current_user.id
    ).first()
    
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found")
    
    medicine.is_active = not medicine.is_active
    db.commit()
    
    return {"id": medicine.id, "is_active": medicine.is_active}


@router.delete("/{medicine_id}")
def delete_medicine(
    medicine_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a medicine."""
    medicine = db.query(Medicine).filter(
        Medicine.id == medicine_id,
        Medicine.user_id == current_user.id
    ).first()
    
    if not medicine:
        raise HTTPException(status_code=404, detail="Medicine not found")
    
    db.delete(medicine)
    db.commit()
    
    return {"message": "Medicine deleted successfully"}


def generate_doses_for_medicine(medicine: Medicine, db: Session):
    """Generate scheduled doses for next 7 days."""
    if not medicine.reminder_times:
        return
    
    start_date = medicine.start_date
    today = datetime.now(timezone.utc)
    
    # Start from today if start_date is in the past
    if start_date < today:
        start_date = today
    
    for day in range(7):
        dose_date = start_date + timedelta(days=day)
        
        # Check if within medicine's active period
        if medicine.end_date and dose_date > medicine.end_date:
            break
        
        for time_str in medicine.reminder_times:
            hour, minute = map(int, time_str.split(':'))
            scheduled_time = dose_date.replace(hour=hour, minute=minute, second=0, microsecond=0)
            
            # Check if dose already exists
            existing = db.query(MedicineDose).filter(
                MedicineDose.medicine_id == medicine.id,
                MedicineDose.scheduled_time == scheduled_time
            ).first()
            
            if not existing:
                dose = MedicineDose(
                    medicine_id=medicine.id,
                    scheduled_time=scheduled_time,
                    status="pending"
                )
                db.add(dose)
    
    db.commit()


def get_next_dose_time(medicine: Medicine, db: Session) -> Optional[datetime]:
    """Get the next scheduled dose time."""
    now = datetime.now(timezone.utc)
    
    next_dose = db.query(MedicineDose).filter(
        MedicineDose.medicine_id == medicine.id,
        MedicineDose.scheduled_time > now,
        MedicineDose.status == "pending"
    ).order_by(MedicineDose.scheduled_time).first()
    
    return next_dose.scheduled_time if next_dose else None
```

### Frontend Component

**File: `frontend/src/MedicineTracker.js`**

```javascript
import React, { useState, useEffect } from 'react';

export default function MedicineTracker() {
  const [medicines, setMedicines] = useState([]);
  const [todaySchedule, setTodaySchedule] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    dosage: '',
    frequency: 'daily',
    reminder_times: ['08:00'],
    start_date: new Date().toISOString().split('T')[0],
    purpose: ''
  });

  useEffect(() => {
    loadMedicines();
    loadTodaySchedule();
  }, []);

  const loadMedicines = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/medicines/active', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      const data = await response.json();
      setMedicines(data);
    } catch (error) {
      console.error('Failed to load medicines:', error);
    }
  };

  const loadTodaySchedule = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/medicines/today-schedule', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      const data = await response.json();
      setTodaySchedule(data);
    } catch (error) {
      console.error('Failed to load schedule:', error);
    }
  };

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch('http://127.0.0.1:8000/api/medicines/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify({
          ...formData,
          start_date: new Date(formData.start_date).toISOString(),
          time_of_day: []
        })
      });

      if (response.ok) {
        alert('✅ Medicine added!');
        setShowAddForm(false);
        loadMedicines();
        loadTodaySchedule();
        // Reset form
        setFormData({
          name: '',
          dosage: '',
          frequency: 'daily',
          reminder_times: ['08:00'],
          start_date: new Date().toISOString().split('T')[0],
          purpose: ''
        });
      }
    } catch (error) {
      console.error('Failed to add medicine:', error);
      alert('Failed to add medicine');
    }
  };

  const markDoseTaken = async (dose) => {
    try {
      await fetch('http://127.0.0.1:8000/api/medicines/doses/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify({
          medicine_id: dose.medicine_id,
          scheduled_time: dose.scheduled_time,
          status: 'taken'
        })
      });
      
      loadTodaySchedule();
    } catch (error) {
      console.error('Failed to mark dose:', error);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">💊 Medicine Tracker</h2>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          {showAddForm ? 'Cancel' : '+ Add Medicine'}
        </button>
      </div>

      {/* Add Medicine Form */}
      {showAddForm && (
        <div className="mb-6 p-6 bg-white border-2 border-blue-300 rounded-lg">
          <h3 className="text-xl font-bold mb-4">Add New Medicine</h3>
          <form onSubmit={handleAddMedicine} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Medicine Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Dosage *</label>
                <input
                  type="text"
                  value={formData.dosage}
                  onChange={(e) => setFormData({...formData, dosage: e.target.value})}
                  placeholder="e.g., 500mg, 2 tablets"
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Frequency *</label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({...formData, frequency: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                >
                  <option value="daily">Once Daily</option>
                  <option value="twice_daily">Twice Daily</option>
                  <option value="three_times_daily">Three Times Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="as_needed">As Needed</option>
                </select>
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Start Date *</label>
                <input
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({...formData, start_date: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
            </div>
            
            <div>
              <label className="block font-semibold mb-1">Reminder Time *</label>
              <input
                type="time"
                value={formData.reminder_times[0]}
                onChange={(e) => setFormData({...formData, reminder_times: [e.target.value]})}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
            </div>
            
            <div>
              <label className="block font-semibold mb-1">Purpose/Notes</label>
              <textarea
                value={formData.purpose}
                onChange={(e) => setFormData({...formData, purpose: e.target.value})}
                className="w-full px-4 py-2 border rounded-lg"
                rows="2"
                placeholder="What is this medicine for?"
              />
            </div>
            
            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-bold rounded-lg hover:scale-[1.02] transition"
            >
              Add Medicine
            </button>
          </form>
        </div>
      )}

      {/* Today's Schedule */}
      <div className="mb-8">
        <h3 className="text-2xl font-bold mb-4">📅 Today's Schedule</h3>
        {todaySchedule.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No medicines scheduled for today
          </div>
        ) : (
          <div className="grid gap-3">
            {todaySchedule.map((dose) => (
              <div
                key={dose.id}
                className={`p-4 border-2 rounded-lg ${
                  dose.status === 'taken'
                    ? 'bg-green-50 border-green-300'
                    : 'bg-white border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-lg">{dose.medicine_name}</h4>
                    <p className="text-sm text-gray-600">
                      {new Date(dose.scheduled_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    </p>
                  </div>
                  {dose.status === 'pending' ? (
                    <button
                      onClick={() => markDoseTaken(dose)}
                      className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                    >
                      ✓ Mark Taken
                    </button>
                  ) : (
                    <span className="px-6 py-2 bg-green-100 text-green-800 rounded-lg font-semibold">
                      ✓ Taken
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Medicines List */}
      <div>
        <h3 className="text-2xl font-bold mb-4">💊 Active Medicines</h3>
        {medicines.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            No active medicines. Add one to get started!
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {medicines.map((med) => (
              <div key={med.id} className="p-4 border-2 border-blue-200 rounded-lg bg-blue-50">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-bold text-lg">{med.name}</h4>
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                    {med.frequency.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-gray-700 mb-2">
                  <strong>Dosage:</strong> {med.dosage}
                </p>
                {med.purpose && (
                  <p className="text-sm text-gray-600 mb-2">{med.purpose}</p>
                )}
                {med.next_dose && (
                  <p className="text-sm text-blue-600 font-semibold">
                    Next dose: {new Date(med.next_dose).toLocaleString()}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

---

## Feature 5: Family Member Profiles 👨‍👩‍👧‍👦

**Difficulty:** Medium | **Time:** 2 hours

### Backend

**Add to `backend/models.py`:**

```python
class FamilyMember(Base):
    __tablename__ = "family_members"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Personal info
    name = Column(String(100), nullable=False)
    relationship = Column(String(50))  # spouse, child, parent, sibling, other
    date_of_birth = Column(DateTime, nullable=True)
    gender = Column(String(20))  # male, female, other
    blood_type = Column(String(10), nullable=True)
    
    # Medical info
    allergies = Column(JSON, default=[])
    chronic_conditions = Column(JSON, default=[])
    current_medications = Column(JSON, default=[])
    
    # Emergency contact
    emergency_contact = Column(String(100), default="")
    emergency_phone = Column(String(20), default="")
    
    # Profile
    profile_picture = Column(String(255), nullable=True)
    notes = Column(Text, default="")
    
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships
    user = relationship("User", backref="family_members")
```

**Update Analysis model to support family members:**

```python
# In Analysis model, add:
family_member_id = Column(Integer, ForeignKey("family_members.id"), nullable=True)
family_member = relationship("FamilyMember", backref="analyses")
```

**Schemas:**

```python
class FamilyMemberCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    relationship: str
    date_of_birth: Optional[datetime] = None
    gender: str
    blood_type: Optional[str] = None
    allergies: List[str] = []
    chronic_conditions: List[str] = []
    notes: str = ""

class FamilyMemberResponse(BaseModel):
    id: int
    name: str
    relationship: str
    date_of_birth: Optional[datetime]
    gender: str
    age: Optional[int] = None
    blood_type: Optional[str]
    allergies: List[str]
    chronic_conditions: List[str]
    is_active: bool
    
    class Config:
        from_attributes = True
```

**Router (`backend/routes/family_routes.py`):**

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from typing import List

from ..database import get_db
from ..models import User, FamilyMember
from ..schemas import FamilyMemberCreate, FamilyMemberResponse
from ..auth import get_current_user

router = APIRouter(prefix="/api/family", tags=["Family Members"])


@router.post("/", response_model=FamilyMemberResponse, status_code=status.HTTP_201_CREATED)
def add_family_member(
    request: FamilyMemberCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Add a family member profile."""
    member = FamilyMember(
        user_id=current_user.id,
        **request.dict()
    )
    
    db.add(member)
    db.commit()
    db.refresh(member)
    
    return member


@router.get("/", response_model=List[FamilyMemberResponse])
def get_family_members(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all family members."""
    members = db.query(FamilyMember).filter(
        FamilyMember.user_id == current_user.id,
        FamilyMember.is_active == True
    ).all()
    
    # Calculate age for each member
    for member in members:
        if member.date_of_birth:
            member.age = calculate_age(member.date_of_birth)
    
    return members


@router.get("/{member_id}", response_model=FamilyMemberResponse)
def get_family_member(
    member_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific family member."""
    member = db.query(FamilyMember).filter(
        FamilyMember.id == member_id,
        FamilyMember.user_id == current_user.id
    ).first()
    
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    if member.date_of_birth:
        member.age = calculate_age(member.date_of_birth)
    
    return member


@router.put("/{member_id}", response_model=FamilyMemberResponse)
def update_family_member(
    member_id: int,
    request: FamilyMemberCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a family member."""
    member = db.query(FamilyMember).filter(
        FamilyMember.id == member_id,
        FamilyMember.user_id == current_user.id
    ).first()
    
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    for key, value in request.dict().items():
        setattr(member, key, value)
    
    db.commit()
    db.refresh(member)
    
    return member


@router.delete("/{member_id}")
def delete_family_member(
    member_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete (deactivate) a family member."""
    member = db.query(FamilyMember).filter(
        FamilyMember.id == member_id,
        FamilyMember.user_id == current_user.id
    ).first()
    
    if not member:
        raise HTTPException(status_code=404, detail="Family member not found")
    
    member.is_active = False
    db.commit()
    
    return {"message": "Family member removed"}


def calculate_age(date_of_birth: datetime) -> int:
    """Calculate age from date of birth."""
    today = datetime.now(timezone.utc)
    age = today.year - date_of_birth.year
    
    if (today.month, today.day) < (date_of_birth.month, date_of_birth.day):
        age -= 1
    
    return age
```

### Frontend Component

**File: `frontend/src/FamilyProfiles.js`**

```javascript
import React, { useState, useEffect } from 'react';

export default function FamilyProfiles() {
  const [members, setMembers] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    relationship: 'child',
    date_of_birth: '',
    gender: 'male',
    blood_type: '',
    allergies: [],
    chronic_conditions: [],
    notes: ''
  });

  useEffect(() => {
    loadFamilyMembers();
  }, []);

  const loadFamilyMembers = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/family/', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      const data = await response.json();
      setMembers(data);
    } catch (error) {
      console.error('Failed to load family members:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch('http://127.0.0.1:8000/api/family/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify({
          ...formData,
          date_of_birth: formData.date_of_birth ? new Date(formData.date_of_birth).toISOString() : null
        })
      });

      if (response.ok) {
        alert('✅ Family member added!');
        setShowAddForm(false);
        loadFamilyMembers();
        // Reset form
        setFormData({
          name: '',
          relationship: 'child',
          date_of_birth: '',
          gender: 'male',
          blood_type: '',
          allergies: [],
          chronic_conditions: [],
          notes: ''
        });
      }
    } catch (error) {
      console.error('Failed to add family member:', error);
    }
  };

  const getRelationshipEmoji = (relationship) => {
    const emojis = {
      spouse: '💑',
      child: '👶',
      parent: '👴',
      sibling: '👫',
      other: '👤'
    };
    return emojis[relationship] || '👤';
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">👨‍👩‍👧‍👦 Family Profiles</h2>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          {showAddForm ? 'Cancel' : '+ Add Member'}
        </button>
      </div>

      {/* Add Form */}
      {showAddForm && (
        <div className="mb-6 p-6 bg-white border-2 border-blue-300 rounded-lg">
          <h3 className="text-xl font-bold mb-4">Add Family Member</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Relationship *</label>
                <select
                  value={formData.relationship}
                  onChange={(e) => setFormData({...formData, relationship: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                >
                  <option value="child">Child</option>
                  <option value="spouse">Spouse</option>
                  <option value="parent">Parent</option>
                  <option value="sibling">Sibling</option>
                  <option value="other">Other</option>
                </select>
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={formData.date_of_birth}
                  onChange={(e) => setFormData({...formData, date_of_birth: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                />
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Gender *</label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({...formData, gender: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              
              <div>
                <label className="block font-semibold mb-1">Blood Type</label>
                <select
                  value={formData.blood_type}
                  onChange={(e) => setFormData({...formData, blood_type: e.target.value})}
                  className="w-full px-4 py-2 border rounded-lg"
                >
                  <option value="">Select...</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
            </div>
            
            <div>
              <label className="block font-semibold mb-1">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                className="w-full px-4 py-2 border rounded-lg"
                rows="2"
                placeholder="Any additional medical information..."
              />
            </div>
            
            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-bold rounded-lg hover:scale-[1.02] transition"
            >
              Add Family Member
            </button>
          </form>
        </div>
      )}

      {/* Family Members Grid */}
      {members.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No family members added yet. Add one to get started!
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((member) => (
            <div key={member.id} className="p-6 border-2 border-blue-200 rounded-lg bg-gradient-to-br from-blue-50 to-purple-50 hover:shadow-lg transition">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">{getRelationshipEmoji(member.relationship)}</span>
                <div>
                  <h3 className="font-bold text-lg">{member.name}</h3>
                  <p className="text-sm text-gray-600 capitalize">{member.relationship}</p>
                </div>
              </div>
              
              <div className="space-y-2 text-sm">
                {member.age && (
                  <p><strong>Age:</strong> {member.age} years</p>
                )}
                <p><strong>Gender:</strong> <span className="capitalize">{member.gender}</span></p>
                {member.blood_type && (
                  <p><strong>Blood Type:</strong> {member.blood_type}</p>
                )}
                {member.chronic_conditions.length > 0 && (
                  <p><strong>Conditions:</strong> {member.chronic_conditions.join(', ')}</p>
                )}
              </div>
              
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => window.location.href = `/symptom-check?member=${member.id}`}
                  className="flex-1 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm"
                >
                  Check Symptoms
                </button>
                <button
                  className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300 text-sm"
                >
                  ✏️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

---

Continue to Features 6-7 in next file...
