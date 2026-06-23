"""
Test to verify medicine integration in AI analysis
"""
import sys
sys.path.insert(0, 'c:\\Users\\dilli_nt0m70q\\OneDrive\\Desktop\\hackton\\SymptoCare')

from backend.medicine_db import get_medicines_for_disease
from backend.ai_analysis import _add_medicines_to_diseases

# Test medicine database
print("=" * 60)
print("Testing Medicine Database")
print("=" * 60)

test_diseases = [
    "Common Cold",
    "Flu",
    "Influenza",
    "common cold",
    "Bronchitis",
    "Unknown Disease"
]

for disease in test_diseases:
    result = get_medicines_for_disease(disease)
    print(f"\n✓ {disease}:")
    print(f"  Medicines: {len(result.get('medicines', []))}")
    if result.get('medicines'):
        print(f"  First medicine: {result['medicines'][0]['name']}")

# Test _add_medicines_to_diseases
print("\n" + "=" * 60)
print("Testing _add_medicines_to_diseases function")
print("=" * 60)

mock_diseases = [
    {
        "name": "Common Cold",
        "confidence": 85,
        "category": "Respiratory"
    },
    {
        "name": "Flu",
        "confidence": 70,
        "category": "Respiratory"
    }
]

enriched = _add_medicines_to_diseases(mock_diseases)
print(f"\nOriginal diseases: {len(mock_diseases)}")
print(f"Enriched diseases: {len(enriched)}")

for disease in enriched:
    print(f"\n✓ {disease['name']}:")
    print(f"  Has medicines: {'medicines' in disease}")
    if 'medicines' in disease:
        print(f"  Medicine count: {len(disease.get('medicines', []))}")
        if disease.get('medicines'):
            print(f"  First medicine: {disease['medicines'][0]['name']}")
    print(f"  Has home_remedies: {'home_remedies' in disease}")
    print(f"  Has medicine_precautions: {'medicine_precautions' in disease}")

print("\n" + "=" * 60)
print("Test Complete!")
print("=" * 60)
