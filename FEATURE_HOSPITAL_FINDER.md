# Feature 11: Nearby Hospital/Clinic Finder with Emergency Services 🏥

**Difficulty:** Medium | **Time:** 2-3 hours | **Priority:** High

## Overview
Allow users to find nearby hospitals, clinics, and emergency services based on their location and medical needs. Especially useful when users get high-risk diagnosis results.

---

## Backend Implementation

### Step 1: Install Dependencies

```bash
pip install geopy requests
```

Add to `backend/requirements.txt`:
```
geopy>=2.4.0
requests>=2.31.0
```

### Step 2: Create Hospital Database

**File: `backend/hospital_db.py`**

```python
"""
Hospital and Clinic Database for SymptoCare
"""
from typing import List, Dict, Optional
from geopy.distance import geodesic
import requests


class HospitalFinder:
    """Find nearby hospitals and clinics."""
    
    # Sample hospital database (replace with real API or database)
    HOSPITALS = [
        {
            "id": 1,
            "name": "City General Hospital",
            "type": "General Hospital",
            "latitude": 17.4400,
            "longitude": 78.3489,
            "address": "Road No. 12, Banjara Hills, Hyderabad, Telangana 500034",
            "phone": "+91-40-2323-4567",
            "emergency": True,
            "specialties": ["Emergency", "Cardiology", "Neurology", "Orthopedics", "General Medicine"],
            "has_icu": True,
            "has_ambulance": True,
            "rating": 4.5,
            "beds_available": 45,
            "average_wait_time": "30 minutes",
            "open_24x7": True
        },
        {
            "id": 2,
            "name": "Apollo Hospital",
            "type": "Multi-specialty Hospital",
            "latitude": 17.4326,
            "longitude": 78.4071,
            "address": "Jubilee Hills, Hyderabad, Telangana 500033",
            "phone": "+91-40-2360-7777",
            "emergency": True,
            "specialties": ["Cardiology", "Oncology", "Neurosurgery", "Gastroenterology", "Emergency"],
            "has_icu": True,
            "has_ambulance": True,
            "rating": 4.8,
            "beds_available": 120,
            "average_wait_time": "45 minutes",
            "open_24x7": True
        },
        {
            "id": 3,
            "name": "Care Hospital",
            "type": "Multi-specialty Hospital",
            "latitude": 17.4239,
            "longitude": 78.4738,
            "address": "Road No. 1, Banjara Hills, Hyderabad, Telangana 500034",
            "phone": "+91-40-6165-4333",
            "emergency": True,
            "specialties": ["Emergency", "Pulmonology", "Nephrology", "Urology", "General Surgery"],
            "has_icu": True,
            "has_ambulance": True,
            "rating": 4.6,
            "beds_available": 80,
            "average_wait_time": "25 minutes",
            "open_24x7": True
        },
        {
            "id": 4,
            "name": "MaxCure Hospital",
            "type": "Multi-specialty Hospital",
            "latitude": 17.4483,
            "longitude": 78.3915,
            "address": "Madhapur, Hyderabad, Telangana 500081",
            "phone": "+91-40-6702-9999",
            "emergency": True,
            "specialties": ["Orthopedics", "Emergency", "Cardiology", "ENT", "Ophthalmology"],
            "has_icu": True,
            "has_ambulance": True,
            "rating": 4.4,
            "beds_available": 60,
            "average_wait_time": "35 minutes",
            "open_24x7": True
        },
        {
            "id": 5,
            "name": "City Health Clinic",
            "type": "Clinic",
            "latitude": 17.4375,
            "longitude": 78.4482,
            "address": "Somajiguda, Hyderabad, Telangana 500082",
            "phone": "+91-40-2339-8765",
            "emergency": False,
            "specialties": ["General Medicine", "Pediatrics", "Dermatology"],
            "has_icu": False,
            "has_ambulance": False,
            "rating": 4.2,
            "beds_available": 0,
            "average_wait_time": "15 minutes",
            "open_24x7": False,
            "timings": "9 AM - 9 PM"
        },
        {
            "id": 6,
            "name": "MediPlus Clinic",
            "type": "Clinic",
            "latitude": 17.4504,
            "longitude": 78.3808,
            "address": "Kukatpally, Hyderabad, Telangana 500072",
            "phone": "+91-40-2300-4567",
            "emergency": False,
            "specialties": ["General Medicine", "Gynecology", "Vaccination"],
            "has_icu": False,
            "has_ambulance": False,
            "rating": 4.0,
            "beds_available": 0,
            "average_wait_time": "20 minutes",
            "open_24x7": False,
            "timings": "8 AM - 8 PM"
        }
    ]
    
    @classmethod
    def find_nearby(cls, 
                    user_lat: float, 
                    user_lon: float, 
                    radius_km: float = 10.0,
                    specialty: Optional[str] = None,
                    emergency_only: bool = False,
                    hospital_type: Optional[str] = None) -> List[Dict]:
        """
        Find hospitals near user location.
        
        Args:
            user_lat: User's latitude
            user_lon: User's longitude
            radius_km: Search radius in kilometers
            specialty: Filter by specialty (e.g., "Cardiology")
            emergency_only: Only show hospitals with emergency services
            hospital_type: Filter by type ("General Hospital", "Clinic", etc.)
        """
        user_location = (user_lat, user_lon)
        results = []
        
        for hospital in cls.HOSPITALS:
            hospital_location = (hospital["latitude"], hospital["longitude"])
            distance = geodesic(user_location, hospital_location).kilometers
            
            # Apply filters
            if distance > radius_km:
                continue
            
            if emergency_only and not hospital.get("emergency", False):
                continue
            
            if hospital_type and hospital["type"] != hospital_type:
                continue
            
            if specialty:
                if specialty not in hospital.get("specialties", []):
                    continue
            
            # Add distance to result
            result = hospital.copy()
            result["distance_km"] = round(distance, 2)
            result["distance_mi"] = round(distance * 0.621371, 2)
            results.append(result)
        
        # Sort by distance
        results.sort(key=lambda x: x["distance_km"])
        
        return results
    
    @classmethod
    def get_hospital_by_id(cls, hospital_id: int) -> Optional[Dict]:
        """Get hospital details by ID."""
        for hospital in cls.HOSPITALS:
            if hospital["id"] == hospital_id:
                return hospital.copy()
        return None
    
    @classmethod
    def get_emergency_contacts(cls) -> Dict:
        """Get emergency contact numbers."""
        return {
            "ambulance": {
                "number": "108",
                "description": "Emergency Ambulance Services (India)"
            },
            "police": {
                "number": "100",
                "description": "Police Emergency"
            },
            "fire": {
                "number": "101",
                "description": "Fire Emergency"
            },
            "disaster": {
                "number": "1078",
                "description": "Disaster Management"
            },
            "women_helpline": {
                "number": "1091",
                "description": "Women Helpline"
            },
            "child_helpline": {
                "number": "1098",
                "description": "Child Helpline"
            }
        }
    
    @classmethod
    def get_specialties_map(cls) -> Dict[str, str]:
        """Map medical conditions to specialties."""
        return {
            "Cardiovascular": "Cardiology",
            "Neurological": "Neurology",
            "Respiratory": "Pulmonology",
            "Gastrointestinal": "Gastroenterology",
            "Musculoskeletal": "Orthopedics",
            "Dermatological": "Dermatology",
            "Psychological": "Psychiatry",
            "Endocrine": "Endocrinology",
            "General": "General Medicine",
            "Infectious": "Infectious Diseases"
        }


def get_google_maps_link(lat: float, lon: float, destination_name: str = "Hospital") -> str:
    """Generate Google Maps directions link."""
    return f"https://www.google.com/maps/dir/?api=1&destination={lat},{lon}&destination_name={destination_name}"


def get_emergency_route_info(user_lat: float, user_lon: float, hospital_lat: float, hospital_lon: float) -> Dict:
    """Calculate emergency route information."""
    distance = geodesic((user_lat, user_lon), (hospital_lat, hospital_lon)).kilometers
    
    # Estimate time (assuming 40 km/h average speed in city)
    time_minutes = int((distance / 40) * 60)
    
    return {
        "distance_km": round(distance, 2),
        "estimated_time_minutes": time_minutes,
        "maps_link": get_google_maps_link(hospital_lat, hospital_lon)
    }
```

### Step 3: Create API Routes

**File: `backend/routes/hospital_routes.py`**

```python
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List

from ..database import get_db
from ..models import User
from ..auth import get_current_user
from ..hospital_db import (
    HospitalFinder, 
    get_emergency_route_info,
    get_google_maps_link
)

router = APIRouter(prefix="/api/hospitals", tags=["Hospitals"])


@router.get("/nearby")
def find_nearby_hospitals(
    latitude: float = Query(..., description="User's latitude"),
    longitude: float = Query(..., description="User's longitude"),
    radius_km: float = Query(10.0, ge=1, le=50, description="Search radius in km"),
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
    
    # Add maps links
    for hospital in hospitals:
        hospital["maps_link"] = get_google_maps_link(
            hospital["latitude"], 
            hospital["longitude"], 
            hospital["name"]
        )
        
        hospital["route_info"] = get_emergency_route_info(
            latitude, longitude,
            hospital["latitude"], hospital["longitude"]
        )
    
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
            hospital["longitude"], 
            hospital["name"]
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
            hospital["longitude"], 
            hospital["name"]
        )
    
    return {
        "recommended_specialty": specialty,
        "urgency_level": urgency,
        "recommended_hospitals": hospitals[:5],
        "total_found": len(hospitals)
    }
```

### Step 4: Register Router

**Update `backend/main.py`:**

```python
from .routes import auth_routes, symptom_routes, hospital_routes

# ... existing code ...

# Register routers
app.include_router(auth_routes.router)
app.include_router(symptom_routes.router)
app.include_router(hospital_routes.router)  # ADD THIS LINE
```

---

## Frontend Implementation

### Step 1: Create Hospital Finder Component

**File: `frontend/src/HospitalFinder.js`**

```javascript
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';

export default function HospitalFinder() {
  const location = useLocation();
  const diagnosisData = location.state?.diagnosis; // If coming from results page
  
  const [userLocation, setUserLocation] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    radius: 10,
    specialty: '',
    emergencyOnly: false,
    hospitalType: ''
  });
  const [emergencyContacts, setEmergencyContacts] = useState(null);

  useEffect(() => {
    getUserLocation();
  }, []);

  useEffect(() => {
    if (userLocation) {
      searchHospitals();
    }
  }, [userLocation, filters]);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
          setLoading(false);
        },
        (error) => {
          console.error('Geolocation error:', error);
          // Default to Hyderabad coordinates
          setUserLocation({ latitude: 17.4400, longitude: 78.4482 });
          setError('Could not get your location. Showing hospitals near Hyderabad.');
          setLoading(false);
        }
      );
    } else {
      setUserLocation({ latitude: 17.4400, longitude: 78.4482 });
      setError('Geolocation not supported. Showing hospitals near Hyderabad.');
    }
  };

  const searchHospitals = async () => {
    if (!userLocation) return;
    
    setLoading(true);
    try {
      const params = new URLSearchParams({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        radius_km: filters.radius,
        emergency_only: filters.emergencyOnly
      });
      
      if (filters.specialty) params.append('specialty', filters.specialty);
      if (filters.hospitalType) params.append('hospital_type', filters.hospitalType);

      const response = await fetch(`http://127.0.0.1:8000/api/hospitals/nearby?${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setHospitals(data.hospitals);
      } else {
        setError('Failed to load hospitals');
      }
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const loadEmergencyFacilities = async () => {
    if (!userLocation) return;
    
    setLoading(true);
    try {
      const response = await fetch(
        `http://127.0.0.1:8000/api/hospitals/emergency?latitude=${userLocation.latitude}&longitude=${userLocation.longitude}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setHospitals(data.nearest_hospitals);
        setEmergencyContacts(data.emergency_contacts);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-8 px-4">
        <div className="max-w-6xl mx-auto">
          
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-slate-800 mb-2">🏥 Find Nearby Healthcare</h1>
            <p className="text-slate-600">Locate hospitals, clinics, and emergency services near you</p>
          </div>

          {/* Emergency Alert */}
          {diagnosisData?.risk_level === 'high' && (
            <div className="bg-red-50 border-2 border-red-500 rounded-xl p-4 mb-6 flex items-start gap-3">
              <span className="text-3xl">🚨</span>
              <div className="flex-1">
                <h3 className="font-bold text-red-800 mb-1">High Risk Detected</h3>
                <p className="text-sm text-red-700 mb-3">
                  Your symptoms suggest a serious condition. We recommend seeking immediate medical attention.
                </p>
                <button
                  onClick={loadEmergencyFacilities}
                  className="px-4 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700"
                >
                  🚑 Find Emergency Care Now
                </button>
              </div>
            </div>
          )}

          {/* Emergency Contacts */}
          {emergencyContacts && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
              <h3 className="font-bold text-red-800 mb-4 flex items-center gap-2">
                <span className="text-2xl">📞</span>
                Emergency Contact Numbers
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {Object.entries(emergencyContacts).map(([key, contact]) => (
                  <a
                    key={key}
                    href={`tel:${contact.number}`}
                    className="p-3 bg-white rounded-lg border border-red-200 hover:bg-red-50 transition"
                  >
                    <p className="font-bold text-red-700 text-xl">{contact.number}</p>
                    <p className="text-xs text-red-600">{contact.description}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h3 className="font-bold text-slate-800 mb-4">Search Filters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Radius (km)</label>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={filters.radius}
                  onChange={(e) => setFilters({ ...filters, radius: e.target.value })}
                  className="w-full"
                />
                <p className="text-center text-sm text-slate-600 mt-1">{filters.radius} km</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Specialty</label>
                <select
                  value={filters.specialty}
                  onChange={(e) => setFilters({ ...filters, specialty: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Specialties</option>
                  <option value="Emergency">Emergency</option>
                  <option value="Cardiology">Cardiology</option>
                  <option value="Neurology">Neurology</option>
                  <option value="Orthopedics">Orthopedics</option>
                  <option value="General Medicine">General Medicine</option>
                  <option value="Pediatrics">Pediatrics</option>
                  <option value="Gynecology">Gynecology</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Type</label>
                <select
                  value={filters.hospitalType}
                  onChange={(e) => setFilters({ ...filters, hospitalType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Types</option>
                  <option value="General Hospital">General Hospital</option>
                  <option value="Multi-specialty Hospital">Multi-specialty</option>
                  <option value="Clinic">Clinic</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Filter</label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.emergencyOnly}
                    onChange={(e) => setFilters({ ...filters, emergencyOnly: e.target.checked })}
                    className="w-5 h-5"
                  />
                  <span className="text-sm">Emergency Only</span>
                </label>
              </div>
            </div>
          </div>

          {/* Results */}
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin text-6xl mb-4">🔄</div>
              <p className="text-xl text-slate-600">Finding healthcare facilities...</p>
            </div>
          ) : hospitals.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">🏥</p>
              <p className="text-xl text-slate-600">No hospitals found in your area</p>
              <p className="text-sm text-slate-500 mt-2">Try increasing the search radius</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 mb-4">
                Found {hospitals.length} healthcare {hospitals.length === 1 ? 'facility' : 'facilities'} near you
              </p>
              
              {hospitals.map((hospital, idx) => (
                <div key={hospital.id} className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex-1">
                      <div className="flex items-start gap-3 mb-2">
                        <span className="text-3xl">{hospital.emergency ? '🚑' : '🏥'}</span>
                        <div>
                          <h3 className="text-xl font-bold text-slate-800">{hospital.name}</h3>
                          <p className="text-sm text-slate-600">{hospital.type}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm font-semibold text-blue-600">
                          📍 {hospital.distance_km} km away
                        </span>
                        {hospital.route_info && (
                          <span className="text-sm text-slate-500">
                            · ~{hospital.route_info.estimated_time_minutes} min drive
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-600 mb-3">{hospital.address}</p>

                      {/* Specialties */}
                      <div className="flex flex-wrap gap-2 mb-3">
                        {hospital.specialties.slice(0, 4).map((spec) => (
                          <span key={spec} className="px-2 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                            {spec}
                          </span>
                        ))}
                        {hospital.specialties.length > 4 && (
                          <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-full text-xs">
                            +{hospital.specialties.length - 4} more
                          </span>
                        )}
                      </div>

                      {/* Features */}
                      <div className="flex flex-wrap gap-3 text-sm">
                        {hospital.emergency && (
                          <span className="flex items-center gap-1 text-red-600 font-semibold">
                            <span>🚨</span> Emergency 24x7
                          </span>
                        )}
                        {hospital.has_icu && (
                          <span className="flex items-center gap-1 text-purple-600">
                            <span>🏥</span> ICU Available
                          </span>
                        )}
                        {hospital.has_ambulance && (
                          <span className="flex items-center gap-1 text-orange-600">
                            <span>🚑</span> Ambulance
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Rating Badge */}
                    <div className="text-center">
                      <div className="px-3 py-2 bg-yellow-50 border-2 border-yellow-300 rounded-lg">
                        <p className="text-2xl mb-1">⭐</p>
                        <p className="font-bold text-yellow-700">{hospital.rating}</p>
                      </div>
                    </div>
                  </div>

                  {/* Info Bar */}
                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200">
                    <div className="flex gap-4 text-sm">
                      <span className="text-slate-600">
                        📞 {hospital.phone}
                      </span>
                      {hospital.beds_available > 0 && (
                        <span className="text-green-600 font-semibold">
                          🛏️ {hospital.beds_available} beds available
                        </span>
                      )}
                      <span className="text-slate-500">
                        ⏱️ {hospital.average_wait_time}
                      </span>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <a
                        href={`tel:${hospital.phone}`}
                        className="px-4 py-2 bg-green-500 text-white font-semibold rounded-lg hover:bg-green-600"
                      >
                        📞 Call
                      </a>
                      <a
                        href={hospital.maps_link || hospital.route_info?.maps_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-600"
                      >
                        🗺️ Directions
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mt-4">
              <p className="text-sm text-yellow-700">⚠️ {error}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
```

### Step 2: Add Route

**Update `frontend/src/App.js`:**

```javascript
import HospitalFinder from './HospitalFinder';

// ... in your routes:
<Route path="/hospitals" element={<ProtectedRoute><HospitalFinder /></ProtectedRoute>} />
```

### Step 3: Add Navigation Link

**Update `frontend/src/Header.js`** to include hospital finder link:

```javascript
<Link to="/hospitals" className="hover:text-blue-300 transition">
  🏥 Find Hospitals
</Link>
```

### Step 4: Integrate with Results Page

**Update `frontend/src/ResultsPage.js`** to add hospital finder button:

```javascript
// Add near the CTA section at the bottom
<Link
  to="/hospitals"
  state={{ diagnosis: apiResult }}
  className="px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-xl hover:scale-[1.02] transition flex items-center justify-center gap-2"
>
  <span className="text-xl">🏥</span>
  Find Nearby Hospitals
</Link>
```

---

## Testing

1. **Start both servers:**
   ```bash
   # Backend
   cd SymptoCare
   python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
   
   # Frontend
   cd frontend
   npm start
   ```

2. **Test the feature:**
   - Navigate to http://localhost:3000/hospitals
   - Allow location access
   - Try different filters
   - Click on "Directions" to open Google Maps
   - Test calling functionality

---

## Features Summary

✅ **Location-based search** - Uses geolocation API
✅ **Distance calculation** - Shows km from user
✅ **Filter options** - Specialty, radius, type, emergency
✅ **Emergency mode** - Quick access to nearest emergency facilities
✅ **Google Maps integration** - Directions with one click
✅ **Call functionality** - Direct phone calling
✅ **Hospital ratings** - Shows user ratings
✅ **Real-time availability** - Bed count and wait times
✅ **Emergency contacts** - Quick access to 108, police, fire
✅ **Specialty matching** - Recommends hospitals based on diagnosis
✅ **24x7 indicators** - Shows which facilities are always open

---

## Optional Enhancements

1. **Real API Integration:**
   - Google Places API for real hospital data
   - Mapbox for better maps
   - Live ambulance tracking

2. **Booking System:**
   - Online appointment booking
   - Queue management
   - Video consultation

3. **Reviews & Ratings:**
   - User reviews
   - Doctor profiles
   - Success rate statistics

4. **Insurance Integration:**
   - Show which hospitals accept user's insurance
   - Estimate costs
   - Cashless treatment info

5. **Ambulance Booking:**
   - One-tap emergency ambulance
   - Real-time tracking
   - ETA display

---

## Notes

⚠️ **Important:**
- Currently uses sample hospital data
- In production, integrate with Google Places API or hospital databases
- Ensure HIPAA/data privacy compliance
- Test geolocation permissions thoroughly
- Add error handling for location denial

🎯 **Best Use Cases:**
- High-risk diagnosis results → Auto-suggest emergency hospitals
- Medium-risk → Show nearby specialists
- General checkup → Show clinics and general practitioners
- Emergency situations → One-tap ambulance + nearest hospital

---

## Status
✅ **Ready to Implement** - Follow steps above to add this feature to SymptoCare!
