"""Test raw OpenCV face detection speed (no HTTP)"""
import time, numpy as np, cv2

# Load cascades
HAAR = cv2.data.haarcascades
face_cascade = cv2.CascadeClassifier(HAAR + "haarcascade_frontalface_alt2.xml")
lbp_path = HAAR + "lbpcascade_frontalface_improved.xml"
lbp_cascade = cv2.CascadeClassifier(lbp_path)
if lbp_cascade.empty():
    lbp_cascade = cv2.CascadeClassifier(HAAR + "lbpcascade_frontalface.xml")
print(f"LBP cascade empty: {lbp_cascade.empty()}")

# Create test image
img = np.zeros((120, 160, 3), dtype=np.uint8)
cv2.ellipse(img, (80, 60), (35, 45), 0, 0, 360, (120, 150, 200), -1)
cv2.circle(img, (67, 50), 6, (40, 40, 40), -1)
cv2.circle(img, (93, 50), 6, (40, 40, 40), -1)
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
gray = cv2.equalizeHist(gray)

# Test Haar speed
print("\nHaar cascade on 160x120:")
for i in range(5):
    t = time.time()
    faces = face_cascade.detectMultiScale(gray, 1.1, 5, 0, (20, 20))
    dt = (time.time() - t) * 1000
    print(f"  {dt:.1f}ms  faces={len(faces)}")

# Test LBP speed
print("\nLBP cascade on 160x120:")
for i in range(5):
    t = time.time()
    faces = lbp_cascade.detectMultiScale(gray, 1.3, 3, 0, (20, 20))
    dt = (time.time() - t) * 1000
    print(f"  {dt:.1f}ms  faces={len(faces)}")

# Test with scaleFactor=1.3 Haar
print("\nHaar cascade scaleFactor=1.3 on 160x120:")
for i in range(5):
    t = time.time()
    faces = face_cascade.detectMultiScale(gray, 1.3, 3, 0, (20, 20))
    dt = (time.time() - t) * 1000
    print(f"  {dt:.1f}ms  faces={len(faces)}")
