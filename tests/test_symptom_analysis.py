"""Test: AI Symptom Analysis — Real-Time Verification"""
import httpx
import json

API = "http://localhost:8000"

def test_symptom_analysis():
    print("=" * 60)
    print("  SymptoCare AI Symptom Analysis — Live Test")
    print("=" * 60)

    payload = {
        "symptoms": ["Chest Pain", "Shortness of Breath", "Dizziness", "Nausea"],
        "severity": "severe",
        "duration": "Just today",
        "conditions": ["Heart Disease"],
        "additional_notes": "Sudden onset while climbing stairs, feeling pressure in chest"
    }

    print(f"\nSymptoms: {payload['symptoms']}")
    print(f"Severity: {payload['severity']}")
    print(f"Duration: {payload['duration']}")
    print(f"Notes: {payload['additional_notes']}")
    print("-" * 60)
    print("Calling AI analysis API...")

    try:
        r = httpx.post(f"{API}/api/symptoms/analyze-ai", json=payload, timeout=60.0)
        print(f"\nHTTP Status: {r.status_code}")

        if r.status_code != 200:
            print(f"ERROR Response: {r.text[:500]}")
            return False

        data = r.json()
        print(f"\n{'='*60}")
        print(f"  RISK LEVEL: {data.get('risk_level', 'N/A').upper()}")
        print(f"  RISK SCORE: {data.get('risk_score', 'N/A')}/100")
        print(f"{'='*60}")

        summary = data.get("diagnosis_summary", "N/A")
        print(f"\nDiagnosis Summary:\n  {summary}")

        diseases = data.get("possible_diseases", [])
        print(f"\nPossible Conditions ({len(diseases)}):")
        for i, d in enumerate(diseases, 1):
            name = d.get("name", "Unknown")
            conf = d.get("confidence", 0)
            cat = d.get("category", "General")
            spec = d.get("specialist", "GP")
            urg = d.get("urgency", "low")
            desc = d.get("description", "")
            matched = d.get("matched_symptoms", [])
            meds = d.get("medicines", [])
            remedies = d.get("home_remedies", [])

            print(f"\n  {i}. {name} — {conf}% confidence")
            print(f"     Category: {cat} | Specialist: {spec} | Urgency: {urg}")
            print(f"     Description: {desc[:150]}")
            print(f"     Matched Symptoms: {matched}")
            if meds:
                med_names = [m.get("name", "") for m in meds[:4]]
                print(f"     Medicines: {med_names}")
            if remedies:
                print(f"     Home Remedies: {remedies[:3]}")

        recs = data.get("recommendations", [])
        print(f"\nRecommendations ({len(recs)}):")
        for i, rec in enumerate(recs, 1):
            print(f"  {i}. {rec}")

        precautions = data.get("precautions", [])
        print(f"\nPrecautions ({len(precautions)}):")
        for i, p in enumerate(precautions, 1):
            print(f"  {i}. {p}")

        docs = data.get("when_to_see_doctor", [])
        print(f"\nWhen to See Doctor ({len(docs)}):")
        for i, doc in enumerate(docs, 1):
            print(f"  {i}. {doc}")

        print(f"\n{'='*60}")
        print("  RESULT: AI SYMPTOM ANALYSIS IS WORKING!")
        print(f"{'='*60}")
        return True

    except httpx.TimeoutException:
        print("TIMEOUT: API took too long to respond")
        return False
    except Exception as e:
        print(f"EXCEPTION: {e}")
        return False


if __name__ == "__main__":
    success = test_symptom_analysis()
    if not success:
        print("\nFAILED — checking common issues...")
        # Quick health check
        try:
            h = httpx.get(f"{API}/api/health", timeout=5)
            print(f"  Backend health: {h.json()}")
        except:
            print("  Backend is NOT running! Start with: python -m uvicorn backend.main:app --reload --port 8000")
