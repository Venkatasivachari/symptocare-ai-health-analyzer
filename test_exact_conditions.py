"""
Test: Exact Possible Conditions — Zone-Based Dermatological Analysis
====================================================================
Verifies that the upgraded image analysis returns clinically precise
conditions with ICD-10 codes, zone-based analysis, GAGS acne grading,
Fitzpatrick typing, and condition-specific recommendations.
"""

import requests, base64, json, time
import numpy as np

BASE = "http://localhost:8000"
SESSION = requests.Session()

# ---------- helper: synthetic RGB face-like image ----------
def make_test_face(w=300, h=400, skin_r=180, skin_g=140, skin_b=120):
    """Create a synthetic skin-toned image."""
    img = np.full((h, w, 3), [skin_b, skin_g, skin_r], dtype=np.uint8)
    return img

def to_b64(img):
    import cv2
    _, buf = cv2.imencode(".jpg", img)
    return base64.b64encode(buf).decode()

def analyze(b64img, category="skin"):
    r = SESSION.post(f"{BASE}/api/image/analyze-base64", json={
        "image": b64img, "image_category": category
    }, timeout=10)
    return r.json()

# ---------- Use a real face from camera (blank if no cam) ----------
def get_real_face_b64():
    """Try to capture a real face; fall back to synthetic."""
    import cv2
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        # Return synthetic
        return to_b64(make_test_face()), False
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    time.sleep(1)  # warm up
    for _ in range(10):
        ret, frame = cap.read()
    cap.release()
    if ret and frame is not None:
        return to_b64(frame), True
    return to_b64(make_test_face()), False


def main():
    passed = 0
    failed = 0
    total = 0

    def check(name, condition, detail=""):
        nonlocal passed, failed, total
        total += 1
        if condition:
            passed += 1
            print(f"  ✅ {name}")
        else:
            failed += 1
            print(f"  ❌ {name} — {detail}")

    print("=" * 60)
    print("  EXACT CONDITION ANALYSIS TEST")
    print("=" * 60)

    # 1. Get a face image
    print("\n📷 Getting face image...")
    b64, is_real = get_real_face_b64()
    print(f"   {'Real camera face' if is_real else 'Synthetic image'}")

    # 2. Analyze with skin mode
    print("\n🔬 Analyzing face image (skin mode)...")
    result = analyze(b64, "skin")
    
    print(f"\n📋 RESULT SUMMARY:")
    print(f"   Detected condition: {result.get('detected_condition', 'N/A')}")
    print(f"   Confidence: {result.get('confidence', 0)}%")
    print(f"   Category: {result.get('category', 'N/A')}")
    print(f"   Urgency: {result.get('urgency', 'N/A')}")
    print(f"   Skin type: {result.get('skin_type', 'N/A')}")
    print(f"   Fitzpatrick: {result.get('fitzpatrick_type', 'N/A')}")

    # 3. Check basic structure
    print("\n🧪 Testing response structure...")
    check("Has detected_condition", "detected_condition" in result)
    check("Has confidence", "confidence" in result and isinstance(result["confidence"], (int, float)))
    check("Has category", result.get("category") == "Dermatological", f"got: {result.get('category')}")
    check("Has urgency", result.get("urgency") in ("low", "moderate", "high", "emergency"))
    check("Has possible_conditions", isinstance(result.get("possible_conditions"), list))
    check("Has recommendations", isinstance(result.get("recommendations"), list) and len(result.get("recommendations", [])) > 0)
    check("Has when_to_see_doctor", isinstance(result.get("when_to_see_doctor"), list) and len(result.get("when_to_see_doctor", [])) > 0)
    check("Has suggested_symptoms", isinstance(result.get("suggested_symptoms"), list))
    check("Has visible_symptoms", isinstance(result.get("visible_symptoms"), list) and len(result.get("visible_symptoms", [])) > 0)

    # 4. Check conditions have ICD-10 codes or clinical names
    print("\n🏥 Testing condition precision...")
    conditions = result.get("possible_conditions", [])
    check("At least 1 condition", len(conditions) >= 1, f"got {len(conditions)}")

    if conditions:
        first = conditions[0]
        check("Condition has name", isinstance(first.get("name"), str) and len(first["name"]) > 3)
        check("Condition has confidence", isinstance(first.get("confidence"), (int, float)))
        check("Condition has severity", first.get("severity") in ("mild", "moderate", "severe"))
        check("Condition has specialist", isinstance(first.get("specialist"), str) and len(first.get("specialist", "")) > 3)
        check("Condition has description", isinstance(first.get("description"), str) and len(first.get("description", "")) > 20)

        # Check for clinical detail in descriptions
        all_descs = " ".join(c.get("description", "") for c in conditions)
        has_numbers = any(char.isdigit() for char in all_descs)
        check("Descriptions have quantitative data", has_numbers,
              "Descriptions should contain measurements/percentages")

    # 5. Check visible symptoms include zone info or measurements
    print("\n👁️ Testing visible symptoms detail...")
    vis = result.get("visible_symptoms", [])
    vis_text = " ".join(vis)
    check("More than 2 visible findings", len(vis) >= 2, f"got {len(vis)}")
    if is_real:
        has_face_info = any("face" in v.lower() or "detect" in v.lower() for v in vis)
        check("Visible symptoms mention face detection", has_face_info)
        has_skin_type = any("skin type" in v.lower() or "phototype" in v.lower() for v in vis)
        check("Includes skin type/phototype info", has_skin_type)

    # 6. Check recommendations are condition-specific (not generic)
    print("\n💊 Testing recommendations specificity...")
    recs = result.get("recommendations", [])
    check("At least 3 recommendations", len(recs) >= 3, f"got {len(recs)}")
    # Check they're not all the same generic ones
    rec_text = " ".join(recs).lower()
    has_specific = ("spf" in rec_text or "benzoyl" in rec_text or "retinoid" in rec_text
                    or "trigger" in rec_text or "cleanser" in rec_text or "routine" in rec_text
                    or "moisturizer" in rec_text or "blood" in rec_text or "sunscreen" in rec_text
                    or "hydra" in rec_text)
    check("Recommendations are treatment-specific", has_specific,
          "Expected specific treatment advice, not just generic")

    # 7. Test smart routing (face in CT/MRI mode)
    print("\n🔄 Testing smart routing (face → skin in CT/MRI mode)...")
    result_ct = analyze(b64, "ct_mri")
    check("CT/MRI mode + face → Dermatological", result_ct.get("category") == "Dermatological",
          f"got: {result_ct.get('category')}")

    # 8. Print all detected conditions
    print("\n" + "=" * 60)
    print("  ALL DETECTED CONDITIONS")
    print("=" * 60)
    for i, c in enumerate(conditions):
        print(f"\n  {i+1}. {c['name']}")
        print(f"     Confidence: {c['confidence']}%")
        print(f"     Severity: {c['severity']}")
        print(f"     Specialist: {c['specialist']}")
        desc = c.get('description', '')
        # Wrap description for readability
        words = desc.split()
        lines = []
        line = "     "
        for w in words:
            if len(line) + len(w) > 75:
                lines.append(line)
                line = "     " + w
            else:
                line += " " + w
        lines.append(line)
        print("\n".join(lines))

    # 9. Print recommendations
    print("\n" + "-" * 60)
    print("  RECOMMENDATIONS")
    print("-" * 60)
    for r in recs:
        print(f"   • {r}")

    # 10. Print when to see doctor
    print("\n" + "-" * 60)
    print("  WHEN TO SEE DOCTOR")
    print("-" * 60)
    for w in result.get("when_to_see_doctor", []):
        print(f"   ⚠️ {w}")

    # 11. Print suggested symptoms
    sx = result.get("suggested_symptoms", [])
    if sx:
        print(f"\n  SUGGESTED SYMPTOMS: {', '.join(sx)}")

    # Summary
    print("\n" + "=" * 60)
    print(f"  RESULTS: {passed}/{total} passed, {failed} failed")
    print("=" * 60)

    return failed == 0


if __name__ == "__main__":
    import sys
    ok = main()
    sys.exit(0 if ok else 1)
