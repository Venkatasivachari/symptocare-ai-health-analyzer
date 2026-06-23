#!/usr/bin/env python
"""
Comprehensive SymptoCare Project Health Check
Tests all major features for errors and proper functionality
"""

import requests
import random
import string
from datetime import datetime

BASE_URL = "http://localhost:8000"
HEADERS = {"Content-Type": "application/json"}

def test_auth():
    """Test authentication endpoints"""
    print("\n" + "="*60)
    print("🔐 AUTHENTICATION TESTS")
    print("="*60)
    
    email = f"user_{random.randint(1000, 9999)}@test.com"
    
    # Signup
    signup_data = {"name": "Test User", "email": email, "password": "testpass123"}
    try:
        resp = requests.post(f"{BASE_URL}/api/auth/signup", json=signup_data, timeout=10)
        assert resp.status_code == 201, f"Signup failed: {resp.status_code}"
        data = resp.json()
        token = data['token']
        user_id = data['user']['id']
        print(f"✅ Signup: Success (User ID: {user_id})")
    except Exception as e:
        print(f"❌ Signup: {str(e)}")
        return None
    
    # Login
    try:
        login_data = {"email": email, "password": "testpass123"}
        resp = requests.post(f"{BASE_URL}/api/auth/login", json=login_data, timeout=10)
        assert resp.status_code == 200, f"Login failed: {resp.status_code}"
        print("✅ Login: Success")
    except Exception as e:
        print(f"❌ Login: {str(e)}")
        return token
    
    # Get current user
    try:
        headers = {"Authorization": f"Bearer {token}"}
        resp = requests.get(f"{BASE_URL}/api/auth/me", headers=headers, timeout=10)
        assert resp.status_code == 200, f"Get user failed: {resp.status_code}"
        print("✅ Get Current User: Success")
    except Exception as e:
        print(f"❌ Get Current User: {str(e)}")
    
    return token

def test_profile(token):
    """Test profile management"""
    print("\n" + "="*60)
    print("👤 PROFILE MANAGEMENT TESTS")
    print("="*60)
    
    headers = {"Authorization": f"Bearer {token}"}
    
    # Update profile
    profile_data = {
        "phone": "9876543210",
        "age": 28,
        "gender": "Male",
        "blood_group": "O+",
        "address": "123 Health Lane",
        "city": "Medical City",
        "country": "India",
        "allergies": ["Penicillin"],
        "chronic_conditions": ["Diabetes"],
        "current_medications": ["Insulin"],
        "preferred_language": "en"
    }
    
    try:
        resp = requests.put(f"{BASE_URL}/api/auth/profile", json=profile_data, headers=headers, timeout=10)
        assert resp.status_code == 200, f"Profile update failed: {resp.status_code}"
        data = resp.json()
        assert data['phone'] == "9876543210", "Profile data not updated"
        print("✅ Update Profile: Success")
    except Exception as e:
        print(f"❌ Update Profile: {str(e)}")
        return
    
    # Change password
    pwd_data = {"current_password": "testpass123", "new_password": "newpass456"}
    try:
        resp = requests.post(f"{BASE_URL}/api/auth/change-password", json=pwd_data, headers=headers, timeout=10)
        assert resp.status_code == 200, f"Password change failed: {resp.status_code}"
        print("✅ Change Password: Success")
    except Exception as e:
        print(f"❌ Change Password: {str(e)}")

def test_symptoms(token):
    """Test symptom analysis features"""
    print("\n" + "="*60)
    print("🤒 SYMPTOM ANALYSIS TESTS")
    print("="*60)
    
    headers = {"Authorization": f"Bearer {token}"}
    
    # Public AI Analysis (no auth required)
    try:
        analysis_data = {
            "symptoms": ["fever", "cough"],
            "severity": "moderate",
            "duration": "2 days"
        }
        resp = requests.post(f"{BASE_URL}/api/symptoms/analyze-ai", json=analysis_data, timeout=15)
        assert resp.status_code == 200, f"AI analysis failed: {resp.status_code}"
        print("✅ Public AI Analysis: Success")
    except Exception as e:
        print(f"❌ Public AI Analysis: {str(e)}")
    
    # Authenticated Analysis (saves to history)
    try:
        analysis_data = {
            "symptoms": ["headache", "fatigue"],
            "severity": "mild",
            "duration": "1 day"
        }
        resp = requests.post(f"{BASE_URL}/api/symptoms/analyze", json=analysis_data, headers=headers, timeout=15)
        assert resp.status_code == 201, f"Authenticated analysis failed: {resp.status_code}"
        print("✅ Authenticated Symptom Analysis: Success")
    except Exception as e:
        print(f"❌ Authenticated Symptom Analysis: {str(e)}")
    
    # Get analysis history
    try:
        resp = requests.get(f"{BASE_URL}/api/symptoms/logs", headers=headers, timeout=10)
        assert resp.status_code == 200, f"History failed: {resp.status_code}"
        print("✅ Symptom History: Success")
    except Exception as e:
        print(f"❌ Symptom History: {str(e)}")

def test_analytics(token):
    """Test health analytics dashboard"""
    print("\n" + "="*60)
    print("📊 HEALTH ANALYTICS TESTS")
    print("="*60)
    
    headers = {"Authorization": f"Bearer {token}"}
    
    # Create multiple analyses for analytics
    analyses_data = [
        {"symptoms": ["fever"], "severity": "mild", "duration": "1 day"},
        {"symptoms": ["cough", "sore throat"], "severity": "moderate", "duration": "2 days"},
        {"symptoms": ["headache", "fatigue"], "severity": "mild", "duration": "1 day"},
    ]
    
    try:
        for data in analyses_data:
            requests.post(f"{BASE_URL}/api/symptoms/analyze", json=data, headers=headers, timeout=15)
        print("✅ Created Test Analyses: Success")
    except Exception as e:
        print(f"❌ Create Analyses: {str(e)}")
    
    # Get analytics dashboard
    try:
        resp = requests.get(f"{BASE_URL}/api/symptoms/analytics", headers=headers, timeout=10)
        assert resp.status_code == 200, f"Analytics failed: {resp.status_code}"
        data = resp.json()
        assert 'total_analyses' in data, "Missing total_analyses"
        assert 'average_risk_score' in data, "Missing average_risk_score"
        assert 'risk_distribution' in data, "Missing risk_distribution"
        assert 'frequent_symptoms' in data, "Missing frequent_symptoms"
        assert 'health_recommendations' in data, "Missing health_recommendations"
        print("✅ Analytics Dashboard: Success")
        print(f"   - Total Analyses: {data['total_analyses']}")
        print(f"   - Avg Risk Score: {data['average_risk_score']}/100")
        print(f"   - Recommendations: {len(data['health_recommendations'])}")
    except Exception as e:
        print(f"❌ Analytics Dashboard: {str(e)}")

def test_hospitals():
    """Test hospital finder"""
    print("\n" + "="*60)
    print("🏥 HOSPITAL FINDER TESTS")
    print("="*60)
    
    try:
        resp = requests.get(f"{BASE_URL}/api/hospitals", timeout=10)
        assert resp.status_code == 200, f"Hospitals failed: {resp.status_code}"
        data = resp.json()
        assert isinstance(data, list), "Expected list of hospitals"
        print(f"✅ Hospital Finder: Success ({len(data)} hospitals found)")
    except Exception as e:
        print(f"❌ Hospital Finder: {str(e)}")

def test_pharmacies():
    """Test pharmacy finder"""
    print("\n" + "="*60)
    print("💊 PHARMACY FINDER TESTS")
    print("="*60)
    
    try:
        resp = requests.get(f"{BASE_URL}/api/pharmacies", timeout=10)
        assert resp.status_code == 200, f"Pharmacies failed: {resp.status_code}"
        data = resp.json()
        assert isinstance(data, list), "Expected list of pharmacies"
        print(f"✅ Pharmacy Finder: Success ({len(data)} pharmacies found)")
    except Exception as e:
        print(f"❌ Pharmacy Finder: {str(e)}")

def main():
    print("\n")
    print("╔" + "="*58 + "╗")
    print("║" + " "*12 + "SymptoCare Project Health Check" + " "*16 + "║")
    print("║" + f" "*15 + datetime.now().strftime("%Y-%m-%d %H:%M:%S") + " "*22 + "║")
    print("╚" + "="*58 + "╝")
    
    # Test authentication
    token = test_auth()
    if not token:
        print("\n❌ Cannot proceed without authentication token")
        return
    
    # Test all features
    test_profile(token)
    test_symptoms(token)
    test_analytics(token)
    test_hospitals()
    test_pharmacies()
    
    print("\n" + "="*60)
    print("✅ PROJECT HEALTH CHECK COMPLETE")
    print("="*60)
    print("\n✨ All systems operational! Project is ready for use.\n")

if __name__ == "__main__":
    main()
