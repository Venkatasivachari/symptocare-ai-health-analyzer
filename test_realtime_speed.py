"""
Real-time speed test — measures how fast face detection
responds (needed < 300ms per call for smooth camera overlay).
"""
import time, json, base64, numpy as np, cv2, requests

# Create a synthetic face-like image
img = np.zeros((320, 240, 3), dtype=np.uint8)
cv2.ellipse(img, (120, 130), (70, 90), 0, 0, 360, (120, 150, 200), -1)
cv2.circle(img, (95, 110), 12, (40, 40, 40), -1)
cv2.circle(img, (145, 110), 12, (40, 40, 40), -1)
cv2.ellipse(img, (120, 170), (30, 15), 0, 0, 180, (80, 80, 80), 2)
_, buf = cv2.imencode(".jpg", img)
b64 = base64.b64encode(buf).decode()

BASE = "http://localhost:8000"

print("=" * 60)
print("  REAL-TIME FACE DETECTION SPEED TEST")
print("=" * 60)

# Test 1: detect-faces endpoint speed
print("\n--- /api/image/detect-faces (5 calls) ---")
times = []
for i in range(5):
    t0 = time.time()
    r = requests.post(f"{BASE}/api/image/detect-faces", json={"image": b64})
    dt = (time.time() - t0) * 1000
    times.append(dt)
    if i == 0:
        data = r.json()
        print(f"  Faces detected: {data.get('count', 0)}")
    print(f"  Call {i+1}: {dt:.0f}ms")

avg = sum(times) / len(times)
print(f"  Average: {avg:.0f}ms  {'✓ FAST' if avg < 300 else '⚠ SLOW'}")

# Test 2: Full analysis speed
print("\n--- /api/image/analyze-base64 (skin mode) ---")
t0 = time.time()
r = requests.post(f"{BASE}/api/image/analyze-base64", json={
    "image": b64, "context": "", "image_category": "skin"
})
dt = (time.time() - t0) * 1000
result = r.json()
print(f"  Time: {dt:.0f}ms")
print(f"  Condition: {result.get('detected_condition')}")
print(f"  Category: {result.get('category')}")
print(f"  Annotated image: {'Yes' if result.get('annotated_image') else 'No'}")
print(f"  Face boxes: {len(result.get('face_detections') or [])}")

# Test 3: Smart routing speed
print("\n--- Smart routing: face in ct_mri mode ---")
t0 = time.time()
r = requests.post(f"{BASE}/api/image/analyze-base64", json={
    "image": b64, "context": "", "image_category": "ct_mri"
})
dt = (time.time() - t0) * 1000
result = r.json()
cat = result.get("category", "")
print(f"  Time: {dt:.0f}ms")
print(f"  Category: {cat}")
print(f"  {'✓ Correctly routed to skin/dermatological' if 'derm' in cat.lower() else '✗ WRONG'}")

print("\n" + "=" * 60)
print("  ALL REAL-TIME TESTS COMPLETE")
print("=" * 60)
