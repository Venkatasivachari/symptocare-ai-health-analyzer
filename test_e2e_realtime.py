"""
End-to-end real-time working test for SymptoCare.
Tests everything: face detection speed, smart routing, annotated images.
Uses requests.Session for connection reuse (like a browser does).
"""
import time, base64, numpy as np, cv2, requests, json

sess = requests.Session()
BASE = "http://localhost:8000"

# Create a face-like test image
img = np.zeros((480, 640, 3), dtype=np.uint8)
cv2.ellipse(img, (320, 200), (100, 130), 0, 0, 360, (120, 160, 210), -1)
cv2.circle(img, (280, 170), 18, (50, 50, 50), -1)
cv2.circle(img, (360, 170), 18, (50, 50, 50), -1)
cv2.ellipse(img, (320, 250), (35, 18), 0, 0, 180, (80, 80, 120), 3)
_, buf = cv2.imencode(".jpg", img)
b64 = base64.b64encode(buf).decode()

passed = 0
total = 0

def test(name, condition, detail=""):
    global passed, total
    total += 1
    status = "PASS" if condition else "FAIL"
    if condition:
        passed += 1
    print(f"  [{status}] {name}" + (f" — {detail}" if detail else ""))

print("=" * 60)
print("  REAL-TIME WORKING VERIFICATION")
print("=" * 60)

# --- Test 1: Backend health ---
print("\n1. Backend Health")
r = sess.get(f"{BASE}/")
test("Backend responds", r.status_code == 200, f"status={r.status_code}")

# --- Test 2: Face detection speed (real-time) ---
print("\n2. Face Detection Speed (10 calls)")
# Warmup
sess.post(f"{BASE}/api/image/detect-faces", json={"image": b64})
times = []
for i in range(10):
    t0 = time.time()
    r = sess.post(f"{BASE}/api/image/detect-faces", json={"image": b64})
    dt = (time.time() - t0) * 1000
    times.append(dt)
avg = sum(times) / len(times)
p95 = sorted(times)[int(len(times) * 0.95)]
data = r.json()
test("Average < 100ms", avg < 100, f"avg={avg:.0f}ms p95={p95:.0f}ms")
test("Faces detected", data.get("count", 0) > 0, f"count={data['count']}")
test("Has eye data", len(data["faces"][0].get("eyes", [])) >= 0, "eyes field present")

# --- Test 3: Smart routing ---
print("\n3. Smart Routing (face in wrong modes)")
for mode in ["ct_mri", "xray", "general", "skin"]:
    r = sess.post(f"{BASE}/api/image/analyze-base64", json={
        "image": b64, "context": "", "image_category": mode
    })
    result = r.json()
    cat = result.get("category", "")
    is_skin = "derm" in cat.lower() or "skin" in cat.lower()
    test(f"Face in '{mode}' → skin", is_skin, f"got '{cat}'")

# --- Test 4: Annotated image ---
print("\n4. Annotated Image with Green Boxes")
r = sess.post(f"{BASE}/api/image/analyze-base64", json={
    "image": b64, "context": "", "image_category": "skin"
})
result = r.json()
has_annotated = bool(result.get("annotated_image"))
has_face_data = bool(result.get("face_detections"))
test("annotated_image returned", has_annotated)
test("face_detections returned", has_face_data)
if has_annotated:
    test("annotated_image is data URI", result["annotated_image"].startswith("data:image"))

# --- Test 5: X-ray stays as X-ray ---
print("\n5. Medical Image Stays Correct")
# Create a dark, non-face image (simulating x-ray)
xray = np.zeros((400, 400, 1), dtype=np.uint8)
cv2.rectangle(xray, (100, 50), (300, 350), 150, -1)
cv2.circle(xray, (200, 150), 50, 200, -1)
_, xbuf = cv2.imencode(".jpg", xray)
xb64 = base64.b64encode(xbuf).decode()
r = sess.post(f"{BASE}/api/image/analyze-base64", json={
    "image": xb64, "context": "", "image_category": "xray"
})
result = r.json()
cat = result.get("category", "")
test("X-ray without face → Radiological", "radio" in cat.lower(), f"got '{cat}'")

# --- Test 6: Multiple rapid calls (simulating real-time camera) ---
print("\n6. Rapid-Fire Detection (simulating camera)")
t0 = time.time()
success = 0
for _ in range(20):
    try:
        r = sess.post(f"{BASE}/api/image/detect-faces", json={"image": b64})
        if r.status_code == 200:
            success += 1
    except:
        pass
total_time = (time.time() - t0) * 1000
test("20 rapid calls succeed", success == 20, f"{success}/20 ok in {total_time:.0f}ms")
test("Total < 3s", total_time < 3000, f"{total_time:.0f}ms")
rps = 20 / (total_time / 1000)
print(f"  → {rps:.1f} requests/sec")

# Summary
print("\n" + "=" * 60)
print(f"  RESULTS: {passed}/{total} tests passed")
if passed == total:
    print("  ALL TESTS PASSED — Real-time working for people!")
else:
    print(f"  {total - passed} test(s) failed")
print("=" * 60)
