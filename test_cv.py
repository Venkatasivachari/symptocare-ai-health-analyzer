"""Quick test for OpenCV image analysis endpoints."""
import base64, numpy as np, cv2, json, requests

# Test 1: X-ray image
print("=== Test 1: X-ray Analysis ===")
img = np.zeros((300, 300, 3), dtype=np.uint8)
img[:, :] = [80, 80, 80]
img[50:250, 80:140] = [40, 40, 40]  # lung fields
img[50:250, 160:220] = [40, 40, 40]
img[100:200, 120:180] = [180, 180, 180]  # heart silhouette
_, buf = cv2.imencode('.jpg', img)
b64 = base64.b64encode(buf.tobytes()).decode()
resp = requests.post('http://localhost:8000/api/image/analyze-base64', json={
    'image': b64, 'context': 'chest xray', 'image_category': 'xray'
})
d = resp.json()
print(f"Status: {resp.status_code}")
print(f"Condition: {d['detected_condition']}")
print(f"Confidence: {d['confidence']}%")
print(f"Category: {d['category']}")
print(f"Urgency: {d['urgency']}")
print()

# Test 2: File upload
print("=== Test 2: File Upload (skin image) ===")
skin = np.zeros((200, 200, 3), dtype=np.uint8)
skin[:, :] = [180, 200, 220]
cv2.circle(skin, (100, 100), 60, (30, 30, 210), -1)  # red lesion
_, sbuf = cv2.imencode('.jpg', skin)
files = {'file': ('test_skin.jpg', sbuf.tobytes(), 'image/jpeg')}
data = {'context': 'itchy red spot on hand', 'image_category': 'skin'}
resp2 = requests.post('http://localhost:8000/api/image/analyze', files=files, data=data)
d2 = resp2.json()
print(f"Status: {resp2.status_code}")
print(f"Condition: {d2['detected_condition']}")
print(f"Confidence: {d2['confidence']}%")
print(f"Urgency: {d2['urgency']}")
print()

# Test 3: General auto-detect
print("=== Test 3: General Auto-Detect ===")
gen = np.zeros((200, 200, 3), dtype=np.uint8)
gen[:, :] = [50, 50, 50]  # dark grayscale => should auto-detect as xray
_, gbuf = cv2.imencode('.jpg', gen)
b64g = base64.b64encode(gbuf.tobytes()).decode()
resp3 = requests.post('http://localhost:8000/api/image/analyze-base64', json={
    'image': b64g, 'context': '', 'image_category': 'general'
})
d3 = resp3.json()
print(f"Status: {resp3.status_code}")
print(f"Condition: {d3['detected_condition']}")
print(f"Category: {d3['category']}")
print(f"Confidence: {d3['confidence']}%")
print()
print("All tests passed!" if all(r.status_code == 200 for r in [resp, resp2, resp3]) else "SOME TESTS FAILED")
