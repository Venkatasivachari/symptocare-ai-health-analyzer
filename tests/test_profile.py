"""Profile each step of the detect-faces pipeline."""
import time, base64, numpy as np, cv2, requests, json

# Create test image
img = np.zeros((240, 320, 3), dtype=np.uint8)
cv2.ellipse(img, (160, 120), (70, 90), 0, 0, 360, (120, 150, 200), -1)
cv2.circle(img, (135, 100), 12, (40, 40, 40), -1)
cv2.circle(img, (185, 100), 12, (40, 40, 40), -1)
_, buf = cv2.imencode(".jpg", img)
b64 = base64.b64encode(buf).decode()

print("=== Step-by-step profiling ===\n")

# Profile local processing (same steps as backend)
t = time.time()
raw = base64.b64decode(b64)
arr = np.frombuffer(raw, dtype=np.uint8)
decoded = cv2.imdecode(arr, cv2.IMREAD_COLOR)
print(f"1. Base64 decode + imdecode: {(time.time()-t)*1000:.1f}ms")

t = time.time()
h, w = decoded.shape[:2]
scale = 160 / max(h, w)
small = cv2.resize(decoded, (int(w*scale), int(h*scale)), interpolation=cv2.INTER_AREA)
gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
gray = cv2.equalizeHist(gray)
print(f"2. Resize + grayscale: {(time.time()-t)*1000:.1f}ms")

face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_alt2.xml")
t = time.time()
rects = face_cascade.detectMultiScale(gray, 1.3, 3, 0, (20, 20))
print(f"3. detectMultiScale: {(time.time()-t)*1000:.1f}ms  faces={len(rects)}")

# Total local
t = time.time()
raw2 = base64.b64decode(b64)
arr2 = np.frombuffer(raw2, dtype=np.uint8)
img2 = cv2.imdecode(arr2, cv2.IMREAD_COLOR)
h2, w2 = img2.shape[:2]
sc = 160/max(h2,w2)
sm = cv2.resize(img2, (int(w2*sc), int(h2*sc)))
gr = cv2.equalizeHist(cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY))
rr = face_cascade.detectMultiScale(gr, 1.3, 3, 0, (20, 20))
print(f"\n4. Total LOCAL pipeline: {(time.time()-t)*1000:.1f}ms")

# Profile HTTP call
print("\n--- HTTP request profiling ---")
sess = requests.Session()  # reuse connection

# Warmup
sess.post("http://localhost:8000/api/image/detect-faces", json={"image": b64})

for i in range(3):
    payload = json.dumps({"image": b64})
    t = time.time()
    resp = sess.post("http://localhost:8000/api/image/detect-faces",
                     data=payload,
                     headers={"Content-Type": "application/json"})
    dt = (time.time() - t) * 1000
    print(f"HTTP call {i+1}: {dt:.0f}ms  status={resp.status_code}")

# Test with a tiny image (64x48)
small_img = cv2.resize(img, (64, 48))
_, small_buf = cv2.imencode(".jpg", small_img, [cv2.IMWRITE_JPEG_QUALITY, 30])
small_b64 = base64.b64encode(small_buf).decode()
print(f"\n--- Small image ({len(small_b64)} bytes) ---")
for i in range(3):
    t = time.time()
    resp = sess.post("http://localhost:8000/api/image/detect-faces",
                     json={"image": small_b64})
    dt = (time.time() - t) * 1000
    print(f"Small call {i+1}: {dt:.0f}ms  faces={resp.json().get('count',0)}")

# Test simple health check for baseline network latency
print("\n--- Health check (baseline) ---")
for i in range(3):
    t = time.time()
    resp = sess.get("http://localhost:8000/")
    dt = (time.time() - t) * 1000
    print(f"Health {i+1}: {dt:.0f}ms")
