import time, base64, numpy as np, cv2, requests

img = np.zeros((240, 320, 3), dtype=np.uint8)
cv2.ellipse(img, (160, 120), (70, 90), 0, 0, 360, (120, 150, 200), -1)
cv2.circle(img, (135, 100), 12, (40, 40, 40), -1)
cv2.circle(img, (185, 100), 12, (40, 40, 40), -1)
_, buf = cv2.imencode(".jpg", img)
b64 = base64.b64encode(buf).decode()

print("Detect-faces speed test (5 calls):")
times = []
for i in range(5):
    t0 = time.time()
    r = requests.post("http://localhost:8000/api/image/detect-faces", json={"image": b64})
    dt = (time.time() - t0) * 1000
    times.append(dt)
    d = r.json()
    cnt = d.get("count", 0)
    print(f"  Call {i+1}: {dt:.0f}ms  faces={cnt}")

avg = sum(times) / len(times)
status = "FAST" if avg < 300 else "SLOW"
print(f"  Average: {avg:.0f}ms  {status} (target <300ms)")
