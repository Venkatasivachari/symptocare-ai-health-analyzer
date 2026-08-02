"""
Hospital and Clinic Database for SymptoCare
Integrated with OpenStreetMap for real hospital data
"""
from typing import List, Dict, Optional
from geopy.distance import geodesic
import requests
import time


class HospitalFinder:
    """Find nearby hospitals and clinics using OpenStreetMap data."""
    
    @staticmethod
    def fetch_real_hospitals(latitude: float, longitude: float, radius_km: float) -> List[Dict]:
        """Fetch real hospitals from OpenStreetMap Overpass API."""
        # Convert km to meters for Overpass API
        radius_m = int(radius_km * 1000)
        
        # Overpass API query
        overpass_url = "https://overpass-api.de/api/interpreter"
        overpass_query = f"""
        [out:json][timeout:25];
        (
          node["amenity"="hospital"](around:{radius_m},{latitude},{longitude});
          way["amenity"="hospital"](around:{radius_m},{latitude},{longitude});
          node["amenity"="clinic"](around:{radius_m},{latitude},{longitude});
          way["amenity"="clinic"](around:{radius_m},{latitude},{longitude});
        );
        out center body;
        """
        
        try:
            response = requests.post(overpass_url, data={'data': overpass_query}, timeout=30)
            if response.status_code == 200:
                data = response.json()
                hospitals = []
                
                for element in data.get('elements', []):
                    tags = element.get('tags', {})
                    
                    # Get coordinates
                    if element['type'] == 'node':
                        lat, lon = element['lat'], element['lon']
                    elif element['type'] == 'way':
                        center = element.get('center', {})
                        lat, lon = center.get('lat'), center.get('lon')
                    else:
                        continue
                    
                    if not (lat and lon):
                        continue
                    
                    # Calculate distance
                    distance = geodesic((latitude, longitude), (lat, lon)).kilometers
                    
                    # Build hospital object
                    hospital = {
                        'id': element['id'],
                        'name': tags.get('name', f"Healthcare Facility {element['id']}"),
                        'type': 'Hospital' if tags.get('amenity') == 'hospital' else 'Clinic',
                        'latitude': lat,
                        'longitude': lon,
                        'address': ', '.join(filter(None, [
                            tags.get('addr:street'),
                            tags.get('addr:city'),
                            tags.get('addr:postcode')
                        ])) or 'Address not available',
                        'phone': tags.get('phone', tags.get('contact:phone', 'Not available')),
                        'emergency': tags.get('emergency') in ['yes', 'true', 'True'],
                        'specialties': tags.get('healthcare:speciality', '').split(';') if tags.get('healthcare:speciality') else [],
                        'has_icu': tags.get('icu') == 'yes',
                        'has_ambulance': tags.get('ambulance') == 'yes',
                        'rating': None,
                        'beds_available': tags.get('beds'),
                        'open_24x7': tags.get('opening_hours') == '24/7',
                        'distance_km': round(distance, 2),
                        'website': tags.get('website', tags.get('contact:website')),
                        'operator': tags.get('operator')
                    }
                    hospitals.append(hospital)
                
                # Sort by distance
                hospitals.sort(key=lambda x: x['distance_km'])
                return hospitals
            else:
                print(f"Overpass API error: {response.status_code}")
                return []
        except Exception as e:
            print(f"Error fetching hospitals: {e}")
            return []
    
    # Fallback sample hospital database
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
        Find hospitals near user location using real OpenStreetMap data.
        
        Args:
            user_lat: User's latitude
            user_lon: User's longitude
            radius_km: Search radius in kilometers (max 100km)
            specialty: Filter by specialty (e.g., "Cardiology")
            emergency_only: Only show hospitals with emergency services
            hospital_type: Filter by type ("Hospital", "Clinic", etc.)
        """
        # Try to fetch real hospitals from OpenStreetMap
        print(f"[Hospital Finder] Fetching real hospitals from OpenStreetMap (radius: {radius_km}km)")
        real_hospitals = cls.fetch_real_hospitals(user_lat, user_lon, radius_km)
        
        # If real data available, use it; otherwise fall back to sample data
        if real_hospitals:
            print(f"[Hospital Finder] Found {len(real_hospitals)} real hospitals from OpenStreetMap")
            hospitals_to_search = real_hospitals
        else:
            print(f"[Hospital Finder] Using fallback sample hospital data")
            # Use sample data and calculate distances
            user_location = (user_lat, user_lon)
            hospitals_to_search = []
            
            for hospital in cls.HOSPITALS:
                hospital_location = (hospital["latitude"], hospital["longitude"])
                distance = geodesic(user_location, hospital_location).kilometers
                
                if distance <= radius_km:
                    result = hospital.copy()
                    result["distance_km"] = round(distance, 2)
                    result["distance_mi"] = round(distance * 0.621371, 2)
                    hospitals_to_search.append(result)
        
        # Apply filters
        results = []
        for hospital in hospitals_to_search:
            # Emergency filter
            if emergency_only:
                emergency_flag = hospital.get("emergency")
                if emergency_flag is False:
                    continue
                if emergency_flag is None:
                    # Assume hospitals and clinics are emergency-capable unless explicitly marked otherwise
                    if hospital.get("type", "").lower() not in ("hospital", "clinic"):
                        continue
            
            # Type filter
            if hospital_type:
                if hospital_type.lower() not in hospital.get("type", "").lower():
                    continue
            
            # Specialty filter
            if specialty:
                hospital_specialties = hospital.get("specialties", [])
                if specialty not in hospital_specialties:
                    continue
            
            # Add distance in miles if not present
            if "distance_mi" not in hospital:
                hospital["distance_mi"] = round(hospital["distance_km"] * 0.621371, 2)
            
            results.append(hospital)
        
        # Sort by distance
        results.sort(key=lambda x: x["distance_km"])
        
        print(f"[Hospital Finder] Returning {len(results)} hospitals after filtering")
        return results
    
    @classmethod
    def get_hospital_by_id(cls, hospital_id: int) -> Optional[Dict]:
        """Get hospital details by ID."""
        for hospital in cls.HOSPITALS:
            if hospital["id"] == hospital_id:
                return hospital.copy()
        return None
    
    @classmethod
    def get_all_hospitals(cls) -> List[Dict]:
        """Get all available hospitals."""
        return [hospital.copy() for hospital in cls.HOSPITALS]
    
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
    """Generate Google Maps directions link with destination name."""
    # Include destination name for better search results
    import urllib.parse
    query = urllib.parse.quote(f"{destination_name}")
    return f"https://www.google.com/maps/dir/?api=1&destination={lat},{lon}&destination_place_id={query}"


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
