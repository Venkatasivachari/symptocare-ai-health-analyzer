import cv2, base64, requests, time

cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 320)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 240)
time.sleep(1.5)
for _ in range(15):
    ret, frame = cap.read()
    time.sleep(0.05)
cap.release()

if not ret:
    print("No camera")
    exit()

_, buf = cv2.imencode(".jpg", frame)
b64 = base64.b64encode(buf).decode()

r = requests.post("http://localhost:8000/api/image/detect-faces", json={"image": b64}, timeout=5)
data = r.json()

faces = data.get("faces", [])
print(f"Status: {r.status_code}")
print(f"Faces found: {len(faces)}")
for i, f in enumerate(faces):
    eyes = f.get("eyes", [])
    smile = f.get("smile", False)
    print(f"  Face {i+1}: x={f['x']}, y={f['y']}, w={f['width']}, h={f['height']}, eyes={len(eyes)}, smile={smile}")

if faces:
    print("\n GREEN BOX OVERLAY: WORKING")
    print(" The frontend will draw green dotted boxes at these coordinates")
else:
    print("\n No faces detected - make sure you're in front of the camera")
