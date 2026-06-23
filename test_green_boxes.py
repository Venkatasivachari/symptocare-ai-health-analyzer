"""
Test: Green bounding boxes on face detection + face-detect real-time endpoint
"""
import requests, base64, json
import numpy as np

API = "http://localhost:8000"

def make_synthetic_face(width=200, height=250):
    """Create a synthetic face-like image with skin tones."""
    img = np.zeros((height, width, 3), dtype=np.uint8)
    img[:] = (200, 180, 160)  # skin-tone background (BGR)

    # Face oval (lighter area)
    cv2 = __import__("cv2")
    cv2.ellipse(img, (100, 120), (70, 90), 0, 0, 360, (210, 190, 175), -1)

    # Eyes (dark circles)
    cv2.circle(img, (75, 100), 12, (50, 40, 30), -1)   # left eye
    cv2.circle(img, (125, 100), 12, (50, 40, 30), -1)  # right eye

    # Eyeball whites
    cv2.circle(img, (75, 100), 6, (255, 255, 255), -1)
    cv2.circle(img, (125, 100), 6, (255, 255, 255), -1)

    # Nose
    cv2.line(img, (100, 110), (95, 140), (180, 160, 140), 2)
    cv2.line(img, (100, 110), (105, 140), (180, 160, 140), 2)

    # Mouth
    cv2.ellipse(img, (100, 165), (25, 8), 0, 0, 180, (100, 80, 120), 2)

    _, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    return base64.b64encode(buf).decode()

print("=" * 60)
print("TEST 1: Skin analysis → annotated_image with green boxes")
print("=" * 60)
b64 = make_synthetic_face()
r = requests.post(f"{API}/api/image/analyze-base64", json={
    "image": b64, "context": "face photo", "image_category": "skin"
})
print(f"  Status: {r.status_code}")
data = r.json()
print(f"  Condition: {data.get('detected_condition')}")
print(f"  Has annotated_image: {'annotated_image' in data and data['annotated_image'] is not None}")
if data.get("annotated_image"):
    print(f"  Annotated image size: {len(data['annotated_image'])} chars")
    print(f"  Starts with data:image: {data['annotated_image'][:30]}...")
print(f"  Has face_detections: {'face_detections' in data and data['face_detections'] is not None}")
if data.get("face_detections"):
    for i, fd in enumerate(data["face_detections"]):
        print(f"    Face {i+1}: x={fd['x']}, y={fd['y']}, w={fd['width']}, h={fd['height']}, eyes={len(fd.get('eyes',[]))}, smile={fd.get('smile')}")

print()
print("=" * 60)
print("TEST 2: /detect-faces real-time endpoint")
print("=" * 60)
b64_2 = make_synthetic_face(300, 350)
r2 = requests.post(f"{API}/api/image/detect-faces", json={"image": b64_2})
print(f"  Status: {r2.status_code}")
data2 = r2.json()
print(f"  Face count: {data2.get('count')}")
for i, f in enumerate(data2.get("faces", [])):
    print(f"    Face {i+1}: x={f['x']}, y={f['y']}, w={f['width']}, h={f['height']}, eyes={len(f.get('eyes',[]))}, smile={f.get('smile')}")

print()
print("=" * 60)
print("TEST 3: General mode auto-detects face → green boxes")
print("=" * 60)
b64_3 = make_synthetic_face()
r3 = requests.post(f"{API}/api/image/analyze-base64", json={
    "image": b64_3, "context": "", "image_category": "general"
})
print(f"  Status: {r3.status_code}")
data3 = r3.json()
print(f"  Condition: {data3.get('detected_condition')}")
print(f"  Has annotated_image: {data3.get('annotated_image') is not None}")
print(f"  Has face_detections: {data3.get('face_detections') is not None}")

print()
print("=" * 60)
print("TEST 4: X-ray mode → NO annotated_image (no green boxes)")
print("=" * 60)
# Create a grayscale X-ray like image
import cv2
xray = np.zeros((200, 200, 3), dtype=np.uint8)
xray[:] = (40, 40, 40)
cv2.rectangle(xray, (50, 30), (150, 170), (100, 100, 100), -1)
_, buf_x = cv2.imencode(".jpg", xray)
b64_x = base64.b64encode(buf_x).decode()
r4 = requests.post(f"{API}/api/image/analyze-base64", json={
    "image": b64_x, "context": "chest xray", "image_category": "xray"
})
print(f"  Status: {r4.status_code}")
data4 = r4.json()
print(f"  Condition: {data4.get('detected_condition')}")
print(f"  Has annotated_image: {data4.get('annotated_image') is not None}")
print(f"  Category: {data4.get('category')}")

print()
print("=" * 60)
print("ALL TESTS COMPLETE")
print("=" * 60)
