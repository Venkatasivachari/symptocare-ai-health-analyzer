"""
Test: Face photo in CT/MRI mode should be SMART-routed to skin analysis
"""
import requests, base64, numpy as np, cv2

API = "http://localhost:8000"

def make_face(w=200, h=250):
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[:] = (200, 180, 160)
    cv2.ellipse(img, (100, 120), (70, 90), 0, 0, 360, (210, 190, 175), -1)
    cv2.circle(img, (75, 100), 12, (50, 40, 30), -1)
    cv2.circle(img, (125, 100), 12, (50, 40, 30), -1)
    cv2.circle(img, (75, 100), 6, (255, 255, 255), -1)
    cv2.circle(img, (125, 100), 6, (255, 255, 255), -1)
    cv2.line(img, (100, 110), (95, 140), (180, 160, 140), 2)
    cv2.ellipse(img, (100, 165), (25, 8), 0, 0, 180, (100, 80, 120), 2)
    _, buf = cv2.imencode(".jpg", img)
    return base64.b64encode(buf).decode()

face_b64 = make_face()

for mode in ["ct_mri", "xray", "skin", "general"]:
    print(f"\n{'='*60}")
    print(f"  Face photo in '{mode}' mode")
    print(f"{'='*60}")
    r = requests.post(f"{API}/api/image/analyze-base64", json={
        "image": face_b64, "context": "", "image_category": mode
    })
    d = r.json()
    print(f"  Status:      {r.status_code}")
    print(f"  Category:    {d.get('category')}")
    print(f"  Condition:   {d.get('detected_condition')}")
    print(f"  Confidence:  {d.get('confidence')}%")
    print(f"  Green boxes: {d.get('annotated_image') is not None}")
    print(f"  Faces found: {len(d.get('face_detections', []))}")
    
    # VERIFY: should NEVER say CT/MRI or Radiological when face is present
    cat = d.get("category", "")
    if cat in ("Advanced Imaging", "Radiological"):
        print(f"  *** FAIL: Face was misclassified as {cat}! ***")
    else:
        print(f"  ✓ PASS: Correctly routed to {cat}")

print(f"\n{'='*60}")
print("  X-ray image (no face) in xray mode — should stay X-ray")
print(f"{'='*60}")
xray = np.zeros((200, 200, 3), dtype=np.uint8)
xray[:] = (40, 40, 40)
cv2.rectangle(xray, (50, 30), (150, 170), (100, 100, 100), -1)
_, xbuf = cv2.imencode(".jpg", xray)
xb64 = base64.b64encode(xbuf).decode()
r2 = requests.post(f"{API}/api/image/analyze-base64", json={
    "image": xb64, "context": "chest", "image_category": "xray"
})
d2 = r2.json()
print(f"  Category:    {d2.get('category')}")
print(f"  Condition:   {d2.get('detected_condition')}")
print(f"  Green boxes: {d2.get('annotated_image') is not None}")
if d2.get("category") == "Radiological":
    print(f"  ✓ PASS: Correctly stayed as Radiological")
else:
    print(f"  *** FAIL: X-ray was wrongly routed to {d2.get('category')} ***")

print(f"\n{'='*60}")
print("  ALL TESTS DONE")
print(f"{'='*60}")
