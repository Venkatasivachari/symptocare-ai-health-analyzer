"""
Medical Shops and Pharmacies Database for SymptoCare
Integrated with OpenStreetMap for real pharmacy data
"""
from typing import List, Dict, Optional
from geopy.distance import geodesic
import requests


class MedicalShopFinder:
    """Find nearby medical shops and pharmacies using OpenStreetMap data."""
    
    @staticmethod
    def fetch_real_pharmacies(latitude: float, longitude: float, radius_km: float) -> List[Dict]:
        """Fetch real pharmacies from OpenStreetMap Overpass API."""
        # Convert km to meters for Overpass API
        radius_m = int(radius_km * 1000)
        
        # Overpass API query
        overpass_url = "https://overpass-api.de/api/interpreter"
        overpass_query = f"""
        [out:json][timeout:25];
        (
          node["amenity"="pharmacy"](around:{radius_m},{latitude},{longitude});
          way["amenity"="pharmacy"](around:{radius_m},{latitude},{longitude});
        );
        out center body;
        """
        
        try:
            response = requests.post(overpass_url, data={'data': overpass_query}, timeout=30)
            if response.status_code == 200:
                data = response.json()
                pharmacies = []
                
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
                    
                    # Build pharmacy object
                    pharmacy = {
                        'id': element['id'],
                        'name': tags.get('name', f"Pharmacy {element['id']}"),
                        'type': 'Pharmacy',
                        'latitude': lat,
                        'longitude': lon,
                        'address': ', '.join(filter(None, [
                            tags.get('addr:street'),
                            tags.get('addr:city'),
                            tags.get('addr:postcode')
                        ])) or 'Address not available',
                        'phone': tags.get('phone', tags.get('contact:phone', 'Not available')),
                        'open_24x7': tags.get('opening_hours') == '24/7',
                        'opening_hours': tags.get('opening_hours', 'Not specified'),
                        'has_prescription_service': tags.get('dispensing') == 'yes',
                        'home_delivery': tags.get('delivery') == 'yes',
                        'distance_km': round(distance, 2),
                        'website': tags.get('website', tags.get('contact:website')),
                        'operator': tags.get('operator'),
                        'brand': tags.get('brand'),
                        'rating': None
                    }
                    pharmacies.append(pharmacy)
                
                # Sort by distance
                pharmacies.sort(key=lambda x: x['distance_km'])
                return pharmacies
            else:
                print(f"Overpass API error: {response.status_code}")
                return []
        except Exception as e:
            print(f"Error fetching pharmacies: {e}")
            return []
    
    # Fallback sample pharmacy database
    SAMPLE_PHARMACIES = [
        {
            "id": 1,
            "name": "Apollo Pharmacy",
            "type": "Pharmacy",
            "latitude": 17.4400,
            "longitude": 78.3489,
            "address": "Road No 1, Banjara Hills, Hyderabad",
            "phone": "+91 40 2354 1234",
            "open_24x7": True,
            "opening_hours": "24/7",
            "has_prescription_service": True,
            "home_delivery": True,
            "distance_km": 0.0,
            "website": "https://www.apollopharmacy.in",
            "operator": "Apollo Health and Lifestyle Limited",
            "brand": "Apollo Pharmacy",
            "rating": 4.5
        },
        {
            "id": 2,
            "name": "MedPlus Pharmacy",
            "type": "Pharmacy",
            "latitude": 17.4350,
            "longitude": 78.3450,
            "address": "Jubilee Hills, Hyderabad",
            "phone": "+91 40 2355 5678",
            "open_24x7": False,
            "opening_hours": "08:00-22:00",
            "has_prescription_service": True,
            "home_delivery": True,
            "distance_km": 0.0,
            "website": "https://www.medplusmart.com",
            "operator": "MedPlus Health Services",
            "brand": "MedPlus",
            "rating": 4.3
        }
    ]
    
    @classmethod
    def find_nearby(cls, latitude: float, longitude: float, radius_km: float = 10.0, limit: int = 20) -> List[Dict]:
        """Find nearby medical shops/pharmacies."""
        # First try to get real data from OpenStreetMap
        pharmacies = cls.fetch_real_pharmacies(latitude, longitude, radius_km)
        
        # If no real data, use fallback sample data
        if not pharmacies:
            pharmacies = []
            for pharmacy in cls.SAMPLE_PHARMACIES:
                distance = geodesic(
                    (latitude, longitude),
                    (pharmacy['latitude'], pharmacy['longitude'])
                ).kilometers
                
                pharmacy_copy = pharmacy.copy()
                pharmacy_copy['distance_km'] = round(distance, 2)
                pharmacies.append(pharmacy_copy)
            
            # Sort by distance
            pharmacies.sort(key=lambda x: x['distance_km'])
        
        # Apply limit
        return pharmacies[:limit]
    
    @classmethod
    def search_by_name(cls, name: str, latitude: float, longitude: float, limit: int = 10) -> List[Dict]:
        """Search pharmacies by name near a location."""
        all_pharmacies = cls.find_nearby(latitude, longitude, radius_km=20.0, limit=100)
        
        # Filter by name (case-insensitive)
        name_lower = name.lower()
        filtered = [
            p for p in all_pharmacies
            if name_lower in p['name'].lower() or (p.get('brand', '').lower() and name_lower in p.get('brand', '').lower())
        ]
        
        return filtered[:limit]
    
    @classmethod
    def get_24x7_pharmacies(cls, latitude: float, longitude: float, radius_km: float = 15.0, limit: int = 10) -> List[Dict]:
        """Find 24x7 pharmacies."""
        all_pharmacies = cls.find_nearby(latitude, longitude, radius_km, limit=100)
        
        # Filter for 24x7 pharmacies
        open_24x7 = [p for p in all_pharmacies if p.get('open_24x7', False)]
        
        return open_24x7[:limit]


def get_nearby_pharmacies(latitude: float, longitude: float, radius_km: float = 10.0, limit: int = 20) -> List[Dict]:
    """Convenience function to get nearby pharmacies."""
    return MedicalShopFinder.find_nearby(latitude, longitude, radius_km, limit)


def search_pharmacies(name: str, latitude: float, longitude: float, limit: int = 10) -> List[Dict]:
    """Search for pharmacies by name."""
    return MedicalShopFinder.search_by_name(name, latitude, longitude, limit)


def get_24x7_pharmacies(latitude: float, longitude: float, radius_km: float = 15.0, limit: int = 10) -> List[Dict]:
    """Get 24x7 pharmacies."""
    return MedicalShopFinder.get_24x7_pharmacies(latitude, longitude, radius_km, limit)


def get_all_pharmacies() -> List[Dict]:
    """Get all available pharmacies."""
    return MedicalShopFinder.SAMPLE_PHARMACIES.copy()
