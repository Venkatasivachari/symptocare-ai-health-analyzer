"""Test the new face detection + skin analysis engine."""
import cv2
import numpy as np
import base64
import requests
import json

API = "http://localhost:8000/api/image/analyze-base64"

def test(name, b64, category, context=""):
    print("=" * 60)
    print(f"TEST: {name}")
    print("=" * 60)
    r = requests.post(API, json={
        "image": b64, "context": context, "image_category": category
    }, timeout=15)
    d = r.json()
    print(f"  Status: {r.status_code}")
    print(f"  Condition: {d.get('detected_condition')}")
    print(f"  Confidence: {d.get('confidence')}%")
    print(f"  Category: {d.get('category')}")
    print(f"  Urgency: {d.get('urgency')}")
    print(f"  Visible symptoms:")
    for v in d.get("visible_symptoms", []):
        print(f"    - {v}")
    print(f"  Possible conditions:")
    for c in d.get("possible_conditions", []):
        print(f"    - {c['name']} ({c['confidence']}%) [{c['severity']}]")
    print()
    return d

# --- Test 1: Synthetic face with skin tones ---
img = np.zeros((400, 300, 3), dtype=np.uint8)
cv2.ellipse(img, (150, 180), (100, 140), 0, 0, 360, (130, 160, 210), -1)
cv2.circle(img, (110, 150), 15, (60, 40, 30), -1)
cv2.circle(img, (190, 150), 15, (60, 40, 30), -1)
cv2.circle(img, (110, 150), 6, (255, 255, 255), -1)
cv2.circle(img, (190, 150), 6, (255, 255, 255), -1)
cv2.ellipse(img, (150, 240), (30, 12), 0, 0, 180, (80, 80, 180), 2)
cv2.ellipse(img, (150, 80), (110, 60), 0, 180, 360, (30, 20, 10), -1)
_, buf = cv2.imencode(".jpg", img)
test("Synthetic face (skin mode)", base64.b64encode(buf).decode(), "skin", "checking face skin")

# --- Test 2: Same face in general mode (auto-detect) ---
test("Face in general mode (auto-detect)", base64.b64encode(buf).decode(), "general")

# --- Test 3: Skin without face (arm/hand) ---
skin_img = np.zeros((300, 400, 3), dtype=np.uint8)
cv2.rectangle(skin_img, (50, 50), (350, 250), (130, 160, 210), -1)
cv2.circle(skin_img, (150, 120), 20, (60, 60, 200), -1)
cv2.circle(skin_img, (250, 150), 15, (50, 50, 190), -1)
cv2.circle(skin_img, (200, 200), 18, (55, 55, 195), -1)
_, buf3 = cv2.imencode(".jpg", skin_img)
test("Skin without face (arm rash)", base64.b64encode(buf3).decode(), "skin", "rash on arm")

# --- Test 4: X-ray grayscale ---
xray = np.random.randint(30, 180, (400, 400), dtype=np.uint8)
xray = cv2.GaussianBlur(xray, (21, 21), 5)
cv2.circle(xray, (200, 200), 80, 50, -1)
xray_bgr = cv2.cvtColor(xray, cv2.COLOR_GRAY2BGR)
_, buf4 = cv2.imencode(".jpg", xray_bgr)
test("X-ray image", base64.b64encode(buf4).decode(), "xray")

print("=" * 60)
print("ALL 4 TESTS COMPLETED SUCCESSFULLY!")
print("=" * 60)
