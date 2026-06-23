import requests
import json

url = "http://127.0.0.1:8000/api/symptoms/analyze-ai"
data = {
    "symptoms": ["Fever", "Cough"],
    "severity": "mild",
    "duration": "1-2 days",
    "conditions": [],
    "additional_notes": ""
}

response = requests.post(url, json=data)
result = response.json()

print("=" * 60)
print("API RESPONSE TEST")
print("=" * 60)

print(f"\nStatus Code: {response.status_code}")
print(f"Risk Level: {result['risk_level']}")
print(f"Risk Score: {result['risk_score']}")
print(f"\nNumber of diseases: {len(result['possible_diseases'])}")

for i, disease in enumerate(result['possible_diseases'], 1):
    print(f"\n{'='*60}")
    print(f"Disease {i}: {disease['name']}")
    print(f"{'='*60}")
    print(f"Confidence: {disease['confidence']}%")
    print(f"Category: {disease['category']}")
    
    # Check for medicine fields
    has_medicines = 'medicines' in disease
    has_remedies = 'home_remedies' in disease
    has_precautions = 'medicine_precautions' in disease
    
    print(f"\n✓ Has 'medicines' field: {has_medicines}")
    if has_medicines:
        print(f"  Medicine count: {len(disease['medicines'])}")
        if disease['medicines']:
            print(f"  First medicine: {disease['medicines'][0]['name']}")
    
    print(f"✓ Has 'home_remedies' field: {has_remedies}")
    if has_remedies:
        print(f"  Remedy count: {len(disease['home_remedies'])}")
    
    print(f"✓ Has 'medicine_precautions' field: {has_precautions}")
    
    # Print all keys to see structure
    print(f"\nAll fields in disease object: {list(disease.keys())}")

print("\n" + "="*60)
print("TEST COMPLETE")
print("="*60)
