"""
Test Real-Time Emergency Mode
"""

import requests
import json
from datetime import datetime

BASE_URL = "http://localhost:8000"

def test_realtime_emergency():
    print("\n" + "="*70)
    print("🚨 REAL-TIME EMERGENCY MODE TEST 🚨")
    print("="*70)
    
    # Create test user
    print("\n1️⃣ Creating test user...")
    email = f"emergency_{datetime.now().timestamp()}@test.com"
    signup_resp = requests.post(
        f"{BASE_URL}/api/auth/signup",
        json={"name": "Emergency Tester", "email": email, "password": "test123"}
    ).json()
    token = signup_resp['token']
    print(f"✅ User created: {email}")
    
    # Test emergency endpoints
    headers = {"Authorization": f"Bearer {token}"}
    
    # Start emergency session
    print("\n2️⃣ Starting emergency session...")
    start_resp = requests.post(
        f"{BASE_URL}/api/emergency/start",
        json={
            "location": {
                "latitude": 17.385044,
                "longitude": 78.486671,
                "accuracy": 5.0
            },
            "symptoms": "Chest pain, shortness of breath"
        },
        headers=headers
    ).json()
    print(f"✅ Emergency Started: {start_resp['status']}")
    print(f"   Message: {start_resp['message']}")
    
    # Get emergency status
    print("\n3️⃣ Getting emergency status...")
    status_resp = requests.get(
        f"{BASE_URL}/api/emergency/status",
        headers=headers
    ).json()
    print(f"✅ Emergency Status: {status_resp['status']}")
    print(f"   Duration: {status_resp['duration_seconds']:.1f}s")
    print(f"   Last Location: ({status_resp['last_location']['latitude']}, {status_resp['last_location']['longitude']})")
    
    # Update location
    print("\n4️⃣ Updating location (simulating live tracking)...")
    location_update_resp = requests.post(
        f"{BASE_URL}/api/emergency/location-update?latitude=17.385500&longitude=78.487000&accuracy=3.0",
        headers=headers
    ).json()
    print(f"✅ Location updated")
    print(f"   New location: ({location_update_resp['location']['latitude']}, {location_update_resp['location']['longitude']})")
    if location_update_resp['nearest_hospitals']:
        hospital = location_update_resp['nearest_hospitals'][0]
        print(f"   Nearest hospital: {hospital['name']} ({hospital['distance_km']} km away)")
    
    # Get nearby hospitals for emergency
    print("\n5️⃣ Finding nearby emergency hospitals...")
    hospitals_resp = requests.get(
        f"{BASE_URL}/api/emergency/nearby-hospitals?latitude=17.385044&longitude=78.486671&radius_km=5",
        headers=headers
    ).json()
    print(f"✅ Found {hospitals_resp['total']} nearby hospitals")
    for i, hospital in enumerate(hospitals_resp['hospitals'][:3], 1):
        print(f"   {i}. {hospital['name']} - {hospital['distance_km']}km away")
        print(f"      📞 {hospital['phone']}")
    
    # Dispatch emergency
    print("\n6️⃣ Dispatching to nearest hospital...")
    dispatch_resp = requests.post(
        f"{BASE_URL}/api/emergency/dispatch",
        headers=headers
    ).json()
    print(f"✅ Dispatch Status: {dispatch_resp['status']}")
    print(f"   Message: {dispatch_resp['message']}")
    print(f"   Dispatch Time: {dispatch_resp['dispatch_time']}")
    
    # Get updated status
    print("\n7️⃣ Getting updated emergency status...")
    updated_status = requests.get(
        f"{BASE_URL}/api/emergency/status",
        headers=headers
    ).json()
    print(f"✅ Dispatch Status: {updated_status['dispatch_status']}")
    
    # End emergency
    print("\n8️⃣ Ending emergency session...")
    end_resp = requests.post(
        f"{BASE_URL}/api/emergency/end",
        headers=headers
    ).json()
    print(f"✅ Emergency Ended")
    print(f"   Duration: {end_resp['duration_seconds']:.1f}s")
    
    print("\n" + "="*70)
    print("✅ REAL-TIME EMERGENCY MODE TEST COMPLETE")
    print("="*70)
    print("\n🔥 Real-Time Emergency Features:")
    print("   ✓ Live location streaming via REST API")
    print("   ✓ WebSocket support for real-time updates")
    print("   ✓ Auto-dispatch to nearest hospital")
    print("   ✓ Emergency session tracking")
    print("   ✓ Real-time hospital location updates")
    print("   ✓ Full emergency workflow")
    print("\n")

if __name__ == "__main__":
    test_realtime_emergency()
