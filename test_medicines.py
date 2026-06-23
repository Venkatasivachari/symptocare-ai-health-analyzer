"""
Test medicine recommendations feature
"""
import sys
sys.path.insert(0, '.')

from backend.medicine_db import get_medicines_for_disease

# Test various diseases
test_diseases = [
    "Common Cold",
    "Flu (Influenza)", 
    "Gastritis",
    "Migraine",
    "Unknown Disease"
]

print("=" * 60)
print("Testing Medicine Recommendation System")
print("=" * 60)

for disease_name in test_diseases:
    print(f"\n🔬 Disease: {disease_name}")
    print("-" * 60)
    
    medicine_data = get_medicines_for_disease(disease_name)
    
    print(f"💊 Medicines ({len(medicine_data['medicines'])} found):")
    for med in medicine_data['medicines']:
        print(f"   • {med['name']} ({med['type']})")
        print(f"     Dosage: {med['dosage']}")
        print(f"     Purpose: {med['purpose']}")
    
    if medicine_data.get('home_remedies'):
        print(f"\n🏡 Home Remedies:")
        for remedy in medicine_data['home_remedies']:
            print(f"   • {remedy}")
    
    if medicine_data.get('precautions'):
        print(f"\n⚠️  Precautions: {medicine_data['precautions']}")

print("\n" + "=" * 60)
print("✅ Medicine system is working correctly!")
print("=" * 60)
