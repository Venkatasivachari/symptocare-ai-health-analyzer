"""
SymptoCare Real-Time Computer Vision Medical Analysis
═════════════════════════════════════════════════════
Uses OpenCV face detection (Haar Cascades) + skin segmentation
+ colour/texture analysis to detect and analyse real people
and medical images — entirely offline, no external API.

Features:
  • Real face detection with bounding boxes (like OpenCV demos)
  • Skin region segmentation using YCrCb colour space
  • Per-face skin health analysis (acne, redness, pigmentation)
  • Eye detection for fatigue / redness analysis
  • X-ray, CT/MRI analysis (radiological heuristics)
  • Auto-detection of image type (face photo vs medical scan)
"""

import asyncio
import base64
import math
import traceback
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import cv2
from typing import Dict, List, Tuple, Optional

# Thread pool for CPU-bound CV work so async endpoints stay responsive
_cv_pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="cv")


# ═══════════════════════════════════════════════════════════
#  Load Haar Cascade Classifiers (loaded once at import time)
# ═══════════════════════════════════════════════════════════

_HAAR_DIR = cv2.data.haarcascades

_face_cascade = cv2.CascadeClassifier(_HAAR_DIR + "haarcascade_frontalface_alt2.xml")
_profile_cascade = cv2.CascadeClassifier(_HAAR_DIR + "haarcascade_profileface.xml")
_eye_cascade = cv2.CascadeClassifier(_HAAR_DIR + "haarcascade_eye.xml")
_smile_cascade = cv2.CascadeClassifier(_HAAR_DIR + "haarcascade_smile.xml")
_upper_body_cascade = cv2.CascadeClassifier(_HAAR_DIR + "haarcascade_upperbody.xml")

print("[CV Engine] Haar Cascade classifiers loaded — face, profile, eye, smile, body")


# ═══════════════════════════════════════════════════════════
#  Drawing / Annotation  (green dotted boxes like OpenCV demos)
# ═══════════════════════════════════════════════════════════

def _draw_dotted_rect(img: np.ndarray, pt1, pt2, color, thickness=2, gap=8):
    """Draw a dotted / dashed rectangle (like the demo photo)."""
    x1, y1 = pt1
    x2, y2 = pt2
    # Top
    for x in range(x1, x2, gap * 2):
        cv2.line(img, (x, y1), (min(x + gap, x2), y1), color, thickness)
    # Bottom
    for x in range(x1, x2, gap * 2):
        cv2.line(img, (x, y2), (min(x + gap, x2), y2), color, thickness)
    # Left
    for y in range(y1, y2, gap * 2):
        cv2.line(img, (x1, y), (x1, min(y + gap, y2)), color, thickness)
    # Right
    for y in range(y1, y2, gap * 2):
        cv2.line(img, (x2, y), (x2, min(y + gap, y2)), color, thickness)


def _draw_corner_brackets(img: np.ndarray, pt1, pt2, color, thickness=2, length=20):
    """Draw corner brackets around a rectangle (modern look)."""
    x1, y1 = pt1
    x2, y2 = pt2
    l = min(length, (x2 - x1) // 3, (y2 - y1) // 3)
    # Top-left
    cv2.line(img, (x1, y1), (x1 + l, y1), color, thickness)
    cv2.line(img, (x1, y1), (x1, y1 + l), color, thickness)
    # Top-right
    cv2.line(img, (x2, y1), (x2 - l, y1), color, thickness)
    cv2.line(img, (x2, y1), (x2, y1 + l), color, thickness)
    # Bottom-left
    cv2.line(img, (x1, y2), (x1 + l, y2), color, thickness)
    cv2.line(img, (x1, y2), (x1, y2 - l), color, thickness)
    # Bottom-right
    cv2.line(img, (x2, y2), (x2 - l, y2), color, thickness)
    cv2.line(img, (x2, y2), (x2, y2 - l), color, thickness)


def _draw_face_detections(img: np.ndarray, faces: List[Dict]) -> np.ndarray:
    """
    Draw green bounding boxes + labels on detected faces,
    cyan circles on eyes, and a smile indicator.
    Returns a new annotated copy of the image.
    """
    annotated = img.copy()
    GREEN = (0, 255, 128)      # bright green (#00FF80)
    CYAN = (255, 255, 0)       # cyan in BGR
    YELLOW = (0, 255, 255)     # yellow in BGR
    WHITE = (255, 255, 255)

    for i, face in enumerate(faces):
        x, y, w, h = face["bbox"]

        # ── Green dotted rectangle around face ──
        _draw_dotted_rect(annotated, (x, y), (x + w, y + h), GREEN, thickness=2, gap=10)
        # Corner brackets for a modern look
        _draw_corner_brackets(annotated, (x - 2, y - 2), (x + w + 2, y + h + 2), GREEN, thickness=3, length=25)

        # ── Face label ──
        label = f"Face {i+1}" if len(faces) > 1 else "Face Detected"
        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = 0.6
        (tw, th), _ = cv2.getTextSize(label, font, font_scale, 1)
        # Background pill for label
        cv2.rectangle(annotated, (x, y - th - 12), (x + tw + 10, y - 2), GREEN, cv2.FILLED)
        cv2.putText(annotated, label, (x + 5, y - 8), font, font_scale, (0, 0, 0), 2, cv2.LINE_AA)

        # ── Eye circles (cyan) ──
        for (ex, ey, ew, eh) in face.get("eyes", []):
            cx = x + ex + ew // 2
            cy = y + ey + eh // 2
            r = max(ew, eh) // 2
            cv2.circle(annotated, (cx, cy), r, CYAN, 2)
            cv2.circle(annotated, (cx, cy), 2, CYAN, -1)  # center dot

        # ── Smile indicator ──
        if face.get("smile_detected"):
            sx = x + w // 2
            sy = y + h + 18
            cv2.putText(annotated, "Smile", (sx - 22, sy), cv2.FONT_HERSHEY_SIMPLEX, 0.5, YELLOW, 1, cv2.LINE_AA)

    # ── "OpenCV Face Detection" watermark ──
    if faces:
        h_img, w_img = annotated.shape[:2]
        cv2.putText(annotated, "OpenCV Face Detection", (10, h_img - 15),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, GREEN, 1, cv2.LINE_AA)

    return annotated


def _encode_annotated(annotated_img: np.ndarray) -> str:
    """Encode annotated image to base64 JPEG data URI."""
    _, buf = cv2.imencode(".jpg", annotated_img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    b64 = base64.b64encode(buf).decode("utf-8")
    return f"data:image/jpeg;base64,{b64}"


# ═══════════════════════════════════════════════════════════
#  Fast Face Detection (for real-time camera overlay)
# ═══════════════════════════════════════════════════════════

# LBP cascade is ~5x faster than Haar — use it for real-time
_lbp_face_path = _HAAR_DIR + "lbpcascade_frontalface_improved.xml"
_lbp_face_cascade = cv2.CascadeClassifier(_lbp_face_path)
if _lbp_face_cascade.empty():
    # Fall back to regular LBP
    _lbp_face_cascade = cv2.CascadeClassifier(_HAAR_DIR + "lbpcascade_frontalface.xml")
if _lbp_face_cascade.empty():
    # Last resort, use Haar but with fast params
    _lbp_face_cascade = _face_cascade
    print("[CV Engine] LBP cascade not found — using Haar for real-time (slower)")
else:
    print("[CV Engine] LBP cascade loaded for fast real-time face detection")


def _detect_faces_fast_sync(image_base64: str) -> Dict:
    """
    Synchronous fast face detection (runs in thread pool).
    Uses Haar cascade with coarse params on a tiny 160px image.
    Typically completes in 5-20ms of CPU time.
    """
    try:
        img = _decode_image(image_base64)
        h, w = img.shape[:2]

        # Aggressive resize — 160px is enough for face bbox
        target = 160
        scale = target / max(h, w)
        if scale < 1:
            small = cv2.resize(img, (int(w * scale), int(h * scale)),
                               interpolation=cv2.INTER_AREA)
        else:
            small = img
            scale = 1.0

        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        gray = cv2.equalizeHist(gray)

        # Fast frontal-only detection with coarse scale
        rects = _lbp_face_cascade.detectMultiScale(
            gray,
            scaleFactor=1.3,
            minNeighbors=3,
            minSize=(20, 20),
            flags=cv2.CASCADE_SCALE_IMAGE,
        )

        inv = 1.0 / scale
        face_data = []
        for (x, y, fw, fh) in (rects if len(rects) > 0 else []):
            entry: Dict = {
                "x": int(x * inv),
                "y": int(y * inv),
                "width": int(fw * inv),
                "height": int(fh * inv),
                "eyes": [],
                "smile": False,
            }

            # Only detect eyes when there are few faces (keeps it fast)
            if len(rects) <= 2:
                roi_gray = gray[y:y+fh, x:x+fw]
                eyes = _eye_cascade.detectMultiScale(
                    roi_gray,
                    scaleFactor=1.3,
                    minNeighbors=3,
                    minSize=(10, 10),
                )
                entry["eyes"] = [
                    {
                        "x": int((x + ex) * inv),
                        "y": int((y + ey) * inv),
                        "width": int(ew * inv),
                        "height": int(eh * inv),
                    }
                    for (ex, ey, ew, eh) in (eyes if len(eyes) > 0 else [])
                ]

            face_data.append(entry)

        return {"faces": face_data, "count": len(face_data)}
    except Exception as e:
        return {"faces": [], "count": 0, "error": str(e)}


async def detect_faces_only(image_base64: str) -> Dict:
    """
    Async wrapper — runs CPU-bound face detection in a thread pool
    so the FastAPI event loop stays responsive.
    """
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(_cv_pool, _detect_faces_fast_sync, image_base64)


# ═══════════════════════════════════════════════════════════
#  Image Decoding & Pre-processing
# ═══════════════════════════════════════════════════════════

def _decode_image(image_base64: str) -> np.ndarray:
    """Base64 → OpenCV BGR numpy array."""
    raw = base64.b64decode(image_base64)
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image data")
    return img


# ═══════════════════════════════════════════════════════════
#  Face Detection (real OpenCV Haar Cascade)
# ═══════════════════════════════════════════════════════════

def _detect_faces(img: np.ndarray, gray: np.ndarray) -> List[Dict]:
    """
    Detect faces using Haar Cascade — returns list of face dicts
    with bounding box, eyes, smile, and skin ROI.
    Works exactly like the OpenCV face detection demos.
    """
    faces_found = []

    # --- Frontal face detection (primary) ---
    frontal = _face_cascade.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(30, 30),
        flags=cv2.CASCADE_SCALE_IMAGE,
    )

    # --- Profile face detection (side faces) ---
    profile = _profile_cascade.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(30, 30),
    )

    # Merge (frontal takes priority, deduplicate overlaps)
    all_rects = list(frontal) if len(frontal) > 0 else []
    for pr in (profile if len(profile) > 0 else []):
        overlap = False
        for fr in all_rects:
            if _rects_overlap(fr, pr, threshold=0.4):
                overlap = True
                break
        if not overlap:
            all_rects.append(pr)

    for (x, y, w, h) in all_rects:
        face_roi_gray = gray[y:y+h, x:x+w]
        face_roi_color = img[y:y+h, x:x+w]

        # Detect eyes within face ROI
        eyes = _eye_cascade.detectMultiScale(
            face_roi_gray,
            scaleFactor=1.1,
            minNeighbors=4,
            minSize=(15, 15),
        )

        # Detect smile within lower half of face
        lower_face = face_roi_gray[h//2:, :]
        smiles = _smile_cascade.detectMultiScale(
            lower_face,
            scaleFactor=1.5,
            minNeighbors=15,
            minSize=(25, 15),
        )

        faces_found.append({
            "bbox": (int(x), int(y), int(w), int(h)),
            "eyes": [(int(ex), int(ey), int(ew), int(eh)) for ex, ey, ew, eh in eyes] if len(eyes) > 0 else [],
            "smile_detected": len(smiles) > 0,
            "face_roi_gray": face_roi_gray,
            "face_roi_color": face_roi_color,
        })

    return faces_found


def _rects_overlap(r1, r2, threshold=0.4) -> bool:
    """Check if two rectangles overlap by more than threshold."""
    x1, y1, w1, h1 = int(r1[0]), int(r1[1]), int(r1[2]), int(r1[3])
    x2, y2, w2, h2 = int(r2[0]), int(r2[1]), int(r2[2]), int(r2[3])
    xi = max(x1, x2)
    yi = max(y1, y2)
    xa = min(x1+w1, x2+w2)
    ya = min(y1+h1, y2+h2)
    inter = max(0, xa-xi) * max(0, ya-yi)
    union = w1*h1 + w2*h2 - inter
    if union == 0:
        return False
    return inter / union > threshold


# ═══════════════════════════════════════════════════════════
#  Skin Segmentation (YCrCb colour space)
# ═══════════════════════════════════════════════════════════

def _segment_skin(img_bgr: np.ndarray) -> Tuple[np.ndarray, float]:
    """
    Segment skin pixels using YCrCb colour space thresholds.
    Returns (skin_mask, skin_ratio).
    Works for diverse skin tones.
    """
    ycrcb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2YCrCb)

    # Skin colour range in YCrCb (covers light to dark skin tones)
    lower = np.array([0, 133, 77], dtype=np.uint8)
    upper = np.array([255, 173, 127], dtype=np.uint8)
    mask = cv2.inRange(ycrcb, lower, upper)

    # Clean up mask with morphological operations
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)

    skin_ratio = float(np.count_nonzero(mask)) / mask.size if mask.size > 0 else 0.0
    return mask, skin_ratio


def _analyze_skin_region(img_bgr: np.ndarray, skin_mask: np.ndarray) -> Dict:
    """
    Detailed analysis of skin pixels only (ignoring background).
    Returns colour stats, redness, texture, etc. on actual skin.
    """
    skin_pixels = img_bgr[skin_mask > 0]
    if len(skin_pixels) < 100:
        return {"skin_pixels": 0, "redness": 0, "texture_score": 0, "uniformity": 0,
                "dark_ratio": 0, "bright_ratio": 0}

    hsv_full = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    skin_hsv = hsv_full[skin_mask > 0]

    # Redness: ratio of red-ish skin pixels
    red1 = cv2.inRange(hsv_full, np.array([0, 50, 50]), np.array([10, 255, 255]))
    red2 = cv2.inRange(hsv_full, np.array([170, 50, 50]), np.array([180, 255, 255]))
    red_on_skin = cv2.bitwise_and(red1 | red2, skin_mask)
    redness = float(np.count_nonzero(red_on_skin)) / max(1, np.count_nonzero(skin_mask))

    # Texture: Laplacian variance on skin-masked grayscale
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    skin_gray = cv2.bitwise_and(gray, gray, mask=skin_mask)
    lap = cv2.Laplacian(skin_gray, cv2.CV_64F)
    skin_lap = lap[skin_mask > 0]
    texture_score = float(np.var(skin_lap)) if len(skin_lap) > 0 else 0

    # Uniformity: standard deviation of skin brightness (lower = more uniform)
    skin_v = skin_hsv[:, 2].astype(float)
    uniformity = 1.0 - min(1.0, float(np.std(skin_v)) / 60.0)

    # Dark spots on skin
    dark_on_skin = cv2.bitwise_and((gray < 60).astype(np.uint8) * 255, skin_mask)
    dark_ratio = float(np.count_nonzero(dark_on_skin)) / max(1, np.count_nonzero(skin_mask))

    # Bright / white patches on skin
    bright_on_skin = cv2.bitwise_and((gray > 220).astype(np.uint8) * 255, skin_mask)
    bright_ratio = float(np.count_nonzero(bright_on_skin)) / max(1, np.count_nonzero(skin_mask))

    return {
        "skin_pixels": int(np.count_nonzero(skin_mask)),
        "redness": redness,
        "texture_score": texture_score,
        "uniformity": uniformity,
        "dark_ratio": dark_ratio,
        "bright_ratio": bright_ratio,
    }


# ═══════════════════════════════════════════════════════════
#  Face Zone Analysis  (forehead · cheeks · nose · chin · T-zone)
# ═══════════════════════════════════════════════════════════

def _get_face_zones(h: int, w: int) -> Dict[str, Tuple[int, int, int, int]]:
    """Return (y1, y2, x1, x2) slicing rectangles for clinical face zones."""
    return {
        "forehead":    (0,            int(h * 0.30), int(w * 0.15), int(w * 0.85)),
        "left_cheek":  (int(h * 0.35), int(h * 0.75), 0,            int(w * 0.35)),
        "right_cheek": (int(h * 0.35), int(h * 0.75), int(w * 0.65), w),
        "nose":        (int(h * 0.25), int(h * 0.70), int(w * 0.35), int(w * 0.65)),
        "chin":        (int(h * 0.75), h,              int(w * 0.20), int(w * 0.80)),
        "t_zone":      (0,            int(h * 0.70), int(w * 0.30), int(w * 0.70)),
        "perioral":    (int(h * 0.60), int(h * 0.90), int(w * 0.25), int(w * 0.75)),
    }


def _zone_stats(roi_color: np.ndarray, skin_mask: np.ndarray,
                zone: Tuple[int, int, int, int]) -> Dict:
    """Compute colour / texture stats for one face zone."""
    y1, y2, x1, x2 = zone
    z_color = roi_color[y1:y2, x1:x2]
    z_mask = skin_mask[y1:y2, x1:x2]
    if z_color.size == 0 or np.count_nonzero(z_mask) < 30:
        return {"redness": 0, "oiliness": 0, "dark": 0, "bright": 0,
                "texture": 0, "spots": 0, "skin_px": 0, "mean_hue": 0,
                "mean_sat": 0, "mean_val": 0}

    hsv = cv2.cvtColor(z_color, cv2.COLOR_BGR2HSV)
    skin_hsv = hsv[z_mask > 0]
    gray = cv2.cvtColor(z_color, cv2.COLOR_BGR2GRAY)
    skin_gray = cv2.bitwise_and(gray, gray, mask=z_mask)

    # Redness
    red1 = cv2.inRange(hsv, np.array([0, 50, 50]), np.array([10, 255, 255]))
    red2 = cv2.inRange(hsv, np.array([170, 50, 50]), np.array([180, 255, 255]))
    red_on = cv2.bitwise_and(red1 | red2, z_mask)
    total = max(1, np.count_nonzero(z_mask))
    redness = float(np.count_nonzero(red_on)) / total

    # Oiliness / specular highlights
    bright_thresh = np.percentile(gray[z_mask > 0], 95) if np.count_nonzero(z_mask) > 10 else 200
    specular = cv2.bitwise_and((gray > bright_thresh).astype(np.uint8) * 255, z_mask)
    oiliness = float(np.count_nonzero(specular)) / total

    # Dark spots
    dark_on = cv2.bitwise_and((gray < 60).astype(np.uint8) * 255, z_mask)
    dark_ratio = float(np.count_nonzero(dark_on)) / total

    # Bright / white patches
    bright_on = cv2.bitwise_and((gray > 220).astype(np.uint8) * 255, z_mask)
    bright_ratio = float(np.count_nonzero(bright_on)) / total

    # Texture (Laplacian variance)
    lap = cv2.Laplacian(skin_gray, cv2.CV_64F)
    tex = float(np.var(lap[z_mask > 0])) if np.count_nonzero(z_mask) else 0

    # Spots / bumps
    blur = cv2.GaussianBlur(skin_gray, (5, 5), 1)
    thr = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                cv2.THRESH_BINARY_INV, 15, 5)
    thr = cv2.bitwise_and(thr, z_mask)
    cnts, _ = cv2.findContours(thr, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    mn_a = gray.size * 0.0005
    mx_a = gray.size * 0.05
    spots = sum(1 for c in cnts
                if mn_a < cv2.contourArea(c) < mx_a
                and cv2.arcLength(c, True) > 0
                and 4 * math.pi * cv2.contourArea(c) / (cv2.arcLength(c, True) ** 2) > 0.2)

    return {
        "redness": redness, "oiliness": oiliness, "dark": dark_ratio,
        "bright": bright_ratio, "texture": tex, "spots": spots,
        "skin_px": int(total),
        "mean_hue": float(np.mean(skin_hsv[:, 0])),
        "mean_sat": float(np.mean(skin_hsv[:, 1])),
        "mean_val": float(np.mean(skin_hsv[:, 2])),
    }


def _detect_wrinkles(gray_roi: np.ndarray, zone_rect: Tuple[int, int, int, int]) -> int:
    """Count horizontal wrinkle-like lines in a zone (forehead / under-eye)."""
    y1, y2, x1, x2 = zone_rect
    region = gray_roi[y1:y2, x1:x2]
    if region.size == 0:
        return 0
    blur = cv2.GaussianBlur(region, (3, 3), 0)
    # Horizontal Sobel to detect horizontal lines
    sobel = cv2.Sobel(blur, cv2.CV_64F, 0, 1, ksize=3)
    abs_sobel = np.abs(sobel)
    _, binary = cv2.threshold(abs_sobel.astype(np.uint8), 30, 255, cv2.THRESH_BINARY)
    # Horizontal morphological filter to keep only line structures
    kern = cv2.getStructuringElement(cv2.MORPH_RECT, (max(2, (x2 - x1) // 4), 1))
    morph = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kern)
    cnts, _ = cv2.findContours(morph, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_w = (x2 - x1) * 0.25
    lines = sum(1 for c in cnts if cv2.boundingRect(c)[2] > min_w)
    return lines


def _detect_skin_type(mean_sat: float, mean_val: float, oiliness: float) -> str:
    """Estimate skin type from HSV statistics."""
    if oiliness > 0.08:
        return "oily"
    if mean_sat < 40 and mean_val > 160:
        return "dry"
    if oiliness > 0.04 and mean_sat < 55:
        return "combination"
    return "normal"


def _estimate_fitzpatrick(mean_val: float) -> Tuple[str, int]:
    """Estimate Fitzpatrick skin phototype from mean brightness."""
    if mean_val > 190:
        return "Type I (Very Fair)", 1
    elif mean_val > 165:
        return "Type II (Fair)", 2
    elif mean_val > 140:
        return "Type III (Medium)", 3
    elif mean_val > 115:
        return "Type IV (Olive)", 4
    elif mean_val > 85:
        return "Type V (Brown)", 5
    else:
        return "Type VI (Dark Brown/Black)", 6


# ═══════════════════════════════════════════════════════════
#  Per-Face Medical Skin Analysis  (Zone-Based, Clinically Graded)
# ═══════════════════════════════════════════════════════════

def _analyze_face_skin(face: Dict, img: np.ndarray) -> Dict:
    """
    Clinically precise skin analysis on a detected face ROI.
    Uses zone-based analysis (forehead, cheeks, nose, chin, T-zone,
    perioral) and maps findings to exact ICD-10-coded conditions.
    """
    roi_color = face["face_roi_color"]
    roi_gray = face["face_roi_gray"]
    bbox = face["bbox"]
    eyes = face["eyes"]
    fh, fw = roi_color.shape[:2]

    # Segment skin within face ROI
    skin_mask, skin_ratio = _segment_skin(roi_color)
    skin_stats = _analyze_skin_region(roi_color, skin_mask)

    # ── Per-zone analysis ──
    zones = _get_face_zones(fh, fw)
    z = {name: _zone_stats(roi_color, skin_mask, rect) for name, rect in zones.items()}

    conditions: List[Dict] = []
    visible: List[str] = []

    x, y, w, h = bbox
    visible.append(f"Face detected at ({x},{y}) — {w}×{h}px")
    if eyes:
        visible.append(f"{len(eyes)} eye(s) detected")
    if face["smile_detected"]:
        visible.append("Smile detected — patient appears relaxed")

    redness = skin_stats.get("redness", 0)
    texture = skin_stats.get("texture_score", 0)
    uniformity = skin_stats.get("uniformity", 1)
    dark_ratio = skin_stats.get("dark_ratio", 0)
    bright_ratio = skin_stats.get("bright_ratio", 0)

    # Global brightness for Fitzpatrick estimation
    skin_v = skin_stats.get("skin_pixels", 0)
    mean_val = z["forehead"].get("mean_val", 130) if z["forehead"]["skin_px"] > 0 else 130
    fitzpatrick_label, fitz_type = _estimate_fitzpatrick(mean_val)
    visible.append(f"Estimated skin phototype: {fitzpatrick_label}")

    # Skin type estimation from T-zone
    t_zone = z["t_zone"]
    skin_type = _detect_skin_type(t_zone["mean_sat"], t_zone["mean_val"], t_zone["oiliness"])
    visible.append(f"Skin type: {skin_type.capitalize()}")

    # ─────────────────────────────────────────────────
    #  ACNE VULGARIS  (L70.0)  — GAGS zone-based grading
    # ─────────────────────────────────────────────────
    gags_zones = {"forehead": 2, "right_cheek": 2, "left_cheek": 2, "nose": 1, "chin": 1}
    total_gags = 0
    acne_zones_hit: List[str] = []
    total_spots = 0
    for zone_name, factor in gags_zones.items():
        sp = z[zone_name]["spots"]
        total_spots += sp
        if sp >= 1:
            if sp < 5:
                local_score = 1  # comedones
            elif sp < 10:
                local_score = 2  # papules
            elif sp < 15:
                local_score = 3  # pustules
            else:
                local_score = 4  # nodular / conglobate
            total_gags += local_score * factor
            acne_zones_hit.append(f"{zone_name.replace('_',' ')} ({sp} lesions)")

    if total_spots >= 3 and texture > 300:
        if total_gags <= 18:
            acne_severity = "mild"
            acne_grade = "Grade I (Comedonal)"
        elif total_gags <= 30:
            acne_severity = "moderate"
            acne_grade = "Grade II (Papulopustular)"
        elif total_gags <= 38:
            acne_severity = "moderate"
            acne_grade = "Grade III (Pustular)"
        else:
            acne_severity = "severe"
            acne_grade = "Grade IV (Nodulocystic)"

        conf = round(min(92, 50 + total_spots * 2 + texture / 60), 1)
        conditions.append({
            "name": "Acne Vulgaris (L70.0)",
            "confidence": conf,
            "description": (
                f"{acne_grade} — Detected {total_spots} acne-like lesions across "
                f"{len(acne_zones_hit)} facial zone(s): {', '.join(acne_zones_hit)}. "
                f"GAGS score: {total_gags}/44. Texture variance: {texture:.0f}."
            ),
            "severity": acne_severity,
            "specialist": "Dermatologist",
        })
        visible.append(f"Acne: {total_spots} lesions — {acne_grade} (GAGS {total_gags})")

    # ─────────────────────────────────────────────────
    #  ROSACEA  (L71.x)  — Cheek-nose butterfly pattern
    # ─────────────────────────────────────────────────
    cheek_avg_red = (z["left_cheek"]["redness"] + z["right_cheek"]["redness"]) / 2
    nose_red = z["nose"]["redness"]
    forehead_red = z["forehead"]["redness"]
    # Butterfly pattern: cheeks+nose red, forehead less so
    if cheek_avg_red > 0.25 and nose_red > 0.20:
        # Sub-classify rosacea type
        if cheek_avg_red > 0.45:
            rosacea_type = "Subtype II (Papulopustular Rosacea, L71.1)"
            ros_sev = "moderate"
        elif cheek_avg_red > 0.35:
            rosacea_type = "Subtype I (Erythematotelangiectatic Rosacea, L71.0)"
            ros_sev = "moderate"
        else:
            rosacea_type = "Rosacea — Early/Mild (L71.9)"
            ros_sev = "mild"
        conf = round(min(85, 42 + cheek_avg_red * 80 + nose_red * 40), 1)
        conditions.append({
            "name": f"Rosacea — {rosacea_type}",
            "confidence": conf,
            "description": (
                f"Butterfly-pattern redness detected: left cheek {z['left_cheek']['redness']*100:.0f}%, "
                f"right cheek {z['right_cheek']['redness']*100:.0f}%, nose {nose_red*100:.0f}%, "
                f"forehead {forehead_red*100:.0f}%. Central facial erythema with relative "
                f"forehead sparing is consistent with rosacea."
            ),
            "severity": ros_sev,
            "specialist": "Dermatologist",
        })
        visible.append(f"Butterfly redness pattern — cheeks {cheek_avg_red*100:.0f}%, nose {nose_red*100:.0f}%")
    elif redness > 0.20:
        # General diffuse facial redness
        if redness > 0.40:
            red_name = "Acute Facial Erythema (L53.9)"
            red_sev = "moderate"
        else:
            red_name = "Facial Erythema / Irritation (L53.9)"
            red_sev = "mild"
        conditions.append({
            "name": red_name,
            "confidence": min(78, 35 + redness * 140),
            "description": (
                f"Diffuse facial redness detected: overall {redness*100:.0f}% of skin pixels. "
                f"May indicate contact dermatitis, sunburn, allergic reaction, or irritation."
            ),
            "severity": red_sev,
            "specialist": "Dermatologist",
        })
        visible.append(f"Facial redness: {redness*100:.0f}%")

    # ─────────────────────────────────────────────────
    #  SEBORRHEIC DERMATITIS  (L21.x)  — T-zone oiliness + redness
    # ─────────────────────────────────────────────────
    tzone_oil = t_zone["oiliness"]
    tzone_red = t_zone["redness"]
    nose_oil = z["nose"]["oiliness"]
    if tzone_oil > 0.05 and tzone_red > 0.15 and nose_oil > 0.04:
        conf = round(min(78, 38 + tzone_oil * 200 + tzone_red * 80), 1)
        conditions.append({
            "name": "Seborrheic Dermatitis (L21.0)",
            "confidence": conf,
            "description": (
                f"T-zone oiliness ({tzone_oil*100:.1f}%) combined with redness ({tzone_red*100:.0f}%) "
                f"and nasal oiliness ({nose_oil*100:.1f}%). Pattern is consistent with seborrheic dermatitis — "
                f"a chronic inflammatory condition affecting sebaceous-rich areas."
            ),
            "severity": "mild" if tzone_oil < 0.10 else "moderate",
            "specialist": "Dermatologist",
        })
        visible.append(f"T-zone oiliness+redness: {tzone_oil*100:.1f}% oil, {tzone_red*100:.0f}% red")

    # ─────────────────────────────────────────────────
    #  MELASMA  (L81.1)  — Bilateral symmetrical cheek pigmentation
    # ─────────────────────────────────────────────────
    lc_dark = z["left_cheek"]["dark"]
    rc_dark = z["right_cheek"]["dark"]
    fh_dark = z["forehead"]["dark"]
    if lc_dark > 0.04 and rc_dark > 0.04:
        # Check if bilateral (symmetrical within 2x)
        ratio = max(lc_dark, rc_dark) / max(0.001, min(lc_dark, rc_dark))
        if ratio < 2.5:
            conf = round(min(76, 35 + (lc_dark + rc_dark) * 250), 1)
            if fh_dark > 0.04:
                mel_type = "Centrofacial pattern (cheek + forehead)"
            else:
                mel_type = "Malar pattern (bilateral cheeks)"
            conditions.append({
                "name": "Melasma (L81.1)",
                "confidence": conf,
                "description": (
                    f"{mel_type}: left cheek dark area {lc_dark*100:.1f}%, right cheek {rc_dark*100:.1f}%, "
                    f"forehead {fh_dark*100:.1f}%. Bilateral symmetrical hyperpigmentation is "
                    f"characteristic of melasma — common in Fitzpatrick types III-VI."
                ),
                "severity": "mild",
                "specialist": "Dermatologist",
            })
            visible.append(f"Bilateral cheek pigmentation: L {lc_dark*100:.1f}% / R {rc_dark*100:.1f}%")
    elif dark_ratio > 0.05:
        # Asymmetric or general hyperpigmentation
        conditions.append({
            "name": "Post-Inflammatory Hyperpigmentation (L81.0)",
            "confidence": min(70, 30 + dark_ratio * 500),
            "description": (
                f"Dark patches detected on {dark_ratio*100:.1f}% of facial skin. "
                f"Distribution does not suggest melasma. May indicate post-inflammatory "
                f"hyperpigmentation (PIH) from prior acne, injury, or sun damage."
            ),
            "severity": "mild",
            "specialist": "Dermatologist",
        })
        visible.append(f"Dark spots: {dark_ratio*100:.1f}% of skin")

    # ─────────────────────────────────────────────────
    #  VITILIGO  (L80)  — Depigmented patches
    # ─────────────────────────────────────────────────
    if bright_ratio > 0.08:
        # Check if patchy or widespread
        lc_bright = z["left_cheek"]["bright"]
        rc_bright = z["right_cheek"]["bright"]
        if lc_bright > 0.05 and rc_bright > 0.05:
            vit_pattern = "Bilateral (suggests vitiligo vulgaris)"
        elif bright_ratio > 0.15:
            vit_pattern = "Widespread depigmentation"
        else:
            vit_pattern = "Focal/segmental pattern"
        conditions.append({
            "name": "Vitiligo / Depigmented Patches (L80)",
            "confidence": min(68, 25 + bright_ratio * 350),
            "description": (
                f"{vit_pattern}: {bright_ratio*100:.1f}% of facial skin shows depigmented "
                f"(very light) areas. Vitiligo is an autoimmune condition causing loss of "
                f"melanocytes. Differential: pityriasis alba, post-inflammatory hypopigmentation."
            ),
            "severity": "mild",
            "specialist": "Dermatologist",
        })
        visible.append(f"Depigmented patches: {bright_ratio*100:.1f}%")

    # ─────────────────────────────────────────────────
    #  PERIORAL DERMATITIS  (L71.0)  — Redness around mouth
    # ─────────────────────────────────────────────────
    perioral = z["perioral"]
    chin = z["chin"]
    if perioral["redness"] > 0.25 and perioral["spots"] >= 2:
        conf = round(min(72, 35 + perioral["redness"] * 100 + perioral["spots"] * 3), 1)
        conditions.append({
            "name": "Perioral Dermatitis (L71.0)",
            "confidence": conf,
            "description": (
                f"Redness ({perioral['redness']*100:.0f}%) and papule-like spots "
                f"({perioral['spots']}) around the mouth and chin area. Perioral "
                f"dermatitis presents as grouped erythematous papules and micro-vesicles "
                f"in the perioral region."
            ),
            "severity": "mild" if perioral["spots"] < 5 else "moderate",
            "specialist": "Dermatologist",
        })
        visible.append(f"Perioral redness: {perioral['redness']*100:.0f}% with {perioral['spots']} papules")

    # ─────────────────────────────────────────────────
    #  OILY SKIN / SEBORRHEA  (L21.9)
    # ─────────────────────────────────────────────────
    if skin_type == "oily" and not any("Seborrheic" in c["name"] for c in conditions):
        all_oil = [z[zn]["oiliness"] for zn in ("forehead", "nose", "left_cheek", "right_cheek", "chin")]
        avg_oil = sum(all_oil) / len(all_oil)
        if avg_oil > 0.05:
            conditions.append({
                "name": "Seborrhea / Excess Sebum Production (L21.9)",
                "confidence": min(72, 35 + avg_oil * 400),
                "description": (
                    f"Specular highlights / oily sheen: forehead {z['forehead']['oiliness']*100:.1f}%, "
                    f"nose {z['nose']['oiliness']*100:.1f}%, cheeks "
                    f"{((z['left_cheek']['oiliness']+z['right_cheek']['oiliness'])/2)*100:.1f}%. "
                    f"Excess sebum production increases acne risk and may reflect hormonal factors."
                ),
                "severity": "mild",
                "specialist": "Dermatologist",
            })
            visible.append(f"Oily skin — avg shine {avg_oil*100:.1f}%")

    # ─────────────────────────────────────────────────
    #  DRY SKIN / XERODERMA  (L85.3)
    # ─────────────────────────────────────────────────
    if skin_type == "dry":
        mean_sat_all = sum(z[zn]["mean_sat"] for zn in zones if z[zn]["skin_px"] > 0) / max(1, sum(1 for zn in zones if z[zn]["skin_px"] > 0))
        if mean_sat_all < 45:
            conditions.append({
                "name": "Xeroderma / Dry Skin (L85.3)",
                "confidence": min(68, 32 + (50 - mean_sat_all) * 2),
                "description": (
                    f"Low skin saturation ({mean_sat_all:.0f} avg HSV-S) across all zones "
                    f"indicates dehydrated or dry skin. Dry skin can cause flaking, itching, "
                    f"and increased sensitivity. Commonly worsened by low humidity or harsh products."
                ),
                "severity": "mild",
                "specialist": "Dermatologist",
            })
            visible.append(f"Dry skin indicator — mean saturation {mean_sat_all:.0f}")

    # ─────────────────────────────────────────────────
    #  WRINKLES / PHOTO-AGING  (L57.4)
    # ─────────────────────────────────────────────────
    wrinkle_count = _detect_wrinkles(roi_gray, zones["forehead"])
    if wrinkle_count >= 3:
        if wrinkle_count >= 8:
            aging_class = "Glogau Type III-IV (Advanced photoaging)"
            aging_sev = "moderate"
        elif wrinkle_count >= 5:
            aging_class = "Glogau Type II-III (Moderate photoaging)"
            aging_sev = "mild"
        else:
            aging_class = "Glogau Type I-II (Early photoaging)"
            aging_sev = "mild"
        conditions.append({
            "name": "Photoaging / Wrinkles (L57.4)",
            "confidence": min(75, 35 + wrinkle_count * 5),
            "description": (
                f"{aging_class} — Detected {wrinkle_count} horizontal forehead "
                f"lines via Sobel edge analysis. Photoaging is cumulative UV damage "
                f"causing collagen breakdown, fine lines, and uneven pigmentation."
            ),
            "severity": aging_sev,
            "specialist": "Dermatologist",
        })
        visible.append(f"Forehead wrinkles: {wrinkle_count} lines — {aging_class}")

    # ─────────────────────────────────────────────────
    #  UNEVEN SKIN TONE  (L81.9)
    # ─────────────────────────────────────────────────
    if uniformity < 0.45:
        conditions.append({
            "name": "Dyschromia / Uneven Skin Tone (L81.9)",
            "confidence": min(62, 30 + (1 - uniformity) * 65),
            "description": (
                f"Skin brightness uniformity score: {uniformity*100:.0f}% (below 50% threshold). "
                f"Indicates significant tone variation possibly from sun damage, "
                f"post-inflammatory changes, or hormonal factors."
            ),
            "severity": "mild",
            "specialist": "Dermatologist",
        })

    # ─────────────────────────────────────────────────
    #  JAUNDICE INDICATOR  (R17)  — Yellowish skin hue
    # ─────────────────────────────────────────────────
    forehead_hue = z["forehead"]["mean_hue"]
    cheek_hue = (z["left_cheek"]["mean_hue"] + z["right_cheek"]["mean_hue"]) / 2
    avg_hue = (forehead_hue + cheek_hue) / 2
    # Yellow hues in HSV: ~20-35
    if 20 < avg_hue < 38 and z["forehead"]["mean_sat"] > 50:
        conditions.append({
            "name": "Possible Jaundice / Icterus (R17)",
            "confidence": min(65, 30 + (avg_hue - 20) * 2),
            "description": (
                f"Yellowish skin tint detected: mean hue {avg_hue:.0f}° (yellow range 20-38°) "
                f"with saturation {z['forehead']['mean_sat']:.0f}. Jaundice may indicate "
                f"liver dysfunction, biliary obstruction, or hemolysis. Scleral icterus "
                f"should be checked clinically."
            ),
            "severity": "moderate",
            "specialist": "Hepatologist / Gastroenterologist",
        })
        visible.append(f"Yellowish hue: {avg_hue:.0f}° — possible jaundice")

    # ─────────────────────────────────────────────────
    #  PALLOR / ANEMIA SIGN  (D64.9)
    # ─────────────────────────────────────────────────
    overall_val = sum(z[zn]["mean_val"] for zn in ("forehead", "left_cheek", "right_cheek") if z[zn]["skin_px"] > 0)
    n_val_zones = sum(1 for zn in ("forehead", "left_cheek", "right_cheek") if z[zn]["skin_px"] > 0)
    avg_val = overall_val / max(1, n_val_zones)
    overall_sat = sum(z[zn]["mean_sat"] for zn in ("forehead", "left_cheek", "right_cheek") if z[zn]["skin_px"] > 0)
    avg_sat = overall_sat / max(1, n_val_zones)
    # Pallor: high brightness, very low saturation
    if avg_val > 175 and avg_sat < 30 and redness < 0.10:
        conditions.append({
            "name": "Facial Pallor — Possible Anemia (D64.9)",
            "confidence": min(62, 28 + (180 - avg_sat) / 3),
            "description": (
                f"Pale facial skin: high brightness (V={avg_val:.0f}) with very low "
                f"colour saturation (S={avg_sat:.0f}) and minimal redness ({redness*100:.0f}%). "
                f"Pallor is a clinical sign of anemia. CBC with iron studies recommended."
            ),
            "severity": "moderate",
            "specialist": "Hematologist / General Physician",
        })
        visible.append(f"Pallor: V={avg_val:.0f}, S={avg_sat:.0f} — anemia indicator")

    # ─────────────────────────────────────────────────
    #  PERIORBITAL DARK CIRCLES  (L81.4)  — Under-eye pigmentation
    # ─────────────────────────────────────────────────
    if len(eyes) >= 2:
        eye_health = _analyze_eyes(roi_color, eyes)
        if eye_health.get("redness", 0) > 0.15:
            eye_red = eye_health["redness"]
            if eye_red > 0.30:
                eye_cond = "Conjunctivitis (Bacterial/Viral) (H10.9)"
                eye_sev = "moderate"
            elif eye_red > 0.20:
                eye_cond = "Allergic Conjunctivitis (H10.1)"
                eye_sev = "mild"
            else:
                eye_cond = "Eye Redness — Conjunctival Injection (H11.4)"
                eye_sev = "mild"
            conditions.append({
                "name": eye_cond,
                "confidence": min(68, 30 + eye_red * 180),
                "description": (
                    f"Eye redness ratio: {eye_red*100:.0f}%. Possible causes include "
                    f"allergic conjunctivitis, viral/bacterial conjunctivitis, digital "
                    f"eye strain, dry eye syndrome, or fatigue."
                ),
                "severity": eye_sev,
                "specialist": "Ophthalmologist",
            })
            visible.append(f"Eye redness: {eye_red*100:.0f}%")

        if eye_health.get("dark_circles", False):
            conditions.append({
                "name": "Periorbital Hyperpigmentation (L81.4)",
                "confidence": 58,
                "description": (
                    "Dark circles detected under eyes. Causes include: thin periorbital "
                    "skin with underlying vasculature, fatigue, dehydration, allergic "
                    "shiners (allergic rhinitis), or genetic predisposition."
                ),
                "severity": "mild",
                "specialist": "Dermatologist / General Physician",
            })
            visible.append("Periorbital dark circles detected")
    elif len(eyes) == 1:
        eye_health = _analyze_eyes(roi_color, eyes)
        if eye_health.get("dark_circles", False):
            visible.append("Dark circle noted under visible eye")

    # ─────────────────────────────────────────────────
    #  SUNBURN  (L55.x)  — Acute photodamage
    # ─────────────────────────────────────────────────
    # Sunburn: very high redness + high brightness on forehead/nose
    fh_red = z["forehead"]["redness"]
    nose_red_val = z["nose"]["redness"]
    if fh_red > 0.35 and nose_red_val > 0.30 and mean_val > 150:
        if fh_red > 0.50:
            burn_grade = "Second-Degree Sunburn (L55.1)"
            burn_sev = "moderate"
        else:
            burn_grade = "First-Degree Sunburn (L55.0)"
            burn_sev = "mild"
        conditions.append({
            "name": burn_grade,
            "confidence": min(75, 40 + fh_red * 60 + nose_red_val * 40),
            "description": (
                f"Acute photodamage pattern: forehead redness {fh_red*100:.0f}%, "
                f"nose {nose_red_val*100:.0f}% with high skin brightness (V={mean_val:.0f}). "
                f"UV-exposed prominences (forehead, nose, cheeks) are most affected."
            ),
            "severity": burn_sev,
            "specialist": "Dermatologist",
        })
        visible.append(f"Sunburn pattern — forehead {fh_red*100:.0f}%, nose {nose_red_val*100:.0f}%")

    # ─────────────────────────────────────────────────
    #  HEALTHY SKIN — only if nothing flagged
    # ─────────────────────────────────────────────────
    if not conditions:
        conditions.append({
            "name": "Healthy Skin — No Pathology Detected",
            "confidence": 80,
            "description": (
                f"Face detected with no significant dermatological abnormalities. "
                f"Skin type: {skin_type.capitalize()}. Phototype: {fitzpatrick_label}. "
                f"Skin uniformity: {uniformity*100:.0f}%. Redness: {redness*100:.0f}%. "
                f"Texture variance: {texture:.0f}. All zones within normal limits."
            ),
            "severity": "mild",
            "specialist": "General Physician",
        })
        visible.append("Skin appears healthy — all zones within normal limits")

    return {
        "conditions": conditions,
        "visible": visible,
        "skin_stats": skin_stats,
        "skin_type": skin_type,
        "fitzpatrick": fitzpatrick_label,
    }


def _count_skin_spots(gray: np.ndarray, skin_mask: np.ndarray) -> int:
    """Count acne-like spots/bumps on face skin using adaptive threshold."""
    masked = cv2.bitwise_and(gray, gray, mask=skin_mask)
    blur = cv2.GaussianBlur(masked, (5, 5), 1)
    thresh = cv2.adaptiveThreshold(
        blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 15, 5
    )
    thresh = cv2.bitwise_and(thresh, skin_mask)

    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    min_area = gray.size * 0.0005
    max_area = gray.size * 0.05
    spot_count = 0
    for c in contours:
        area = cv2.contourArea(c)
        if min_area < area < max_area:
            perimeter = cv2.arcLength(c, True)
            if perimeter > 0:
                circularity = 4 * math.pi * area / (perimeter * perimeter)
                if circularity > 0.2:
                    spot_count += 1

    return spot_count


def _check_cheek_redness(roi_color: np.ndarray, skin_mask: np.ndarray) -> float:
    """Check redness concentrated in cheek/nose area (rosacea pattern)."""
    h, w = roi_color.shape[:2]
    y1, y2 = int(h * 0.4), int(h * 0.8)
    x1, x2 = int(w * 0.2), int(w * 0.8)

    cheek_roi = roi_color[y1:y2, x1:x2]
    cheek_mask = skin_mask[y1:y2, x1:x2]

    hsv = cv2.cvtColor(cheek_roi, cv2.COLOR_BGR2HSV)
    red1 = cv2.inRange(hsv, np.array([0, 50, 50]), np.array([10, 255, 255]))
    red2 = cv2.inRange(hsv, np.array([170, 50, 50]), np.array([180, 255, 255]))
    red_on_cheek = cv2.bitwise_and(red1 | red2, cheek_mask)

    total_skin = max(1, np.count_nonzero(cheek_mask))
    return float(np.count_nonzero(red_on_cheek)) / total_skin


def _analyze_eyes(roi_color: np.ndarray, eyes: list) -> Dict:
    """Analyse eye regions for redness and dark circles."""
    result = {"redness": 0.0, "dark_circles": False}
    if len(eyes) == 0:
        return result

    total_red = 0.0
    dark_circle_count = 0

    for (ex, ey, ew, eh) in eyes[:2]:
        eye_roi = roi_color[ey:ey+eh, ex:ex+ew]
        if eye_roi.size == 0:
            continue

        hsv = cv2.cvtColor(eye_roi, cv2.COLOR_BGR2HSV)
        red1 = cv2.inRange(hsv, np.array([0, 40, 40]), np.array([10, 255, 255]))
        red2 = cv2.inRange(hsv, np.array([170, 40, 40]), np.array([180, 255, 255]))
        red_ratio = float(np.count_nonzero(red1 | red2)) / max(1, eye_roi.shape[0] * eye_roi.shape[1])
        total_red += red_ratio

        below_y = ey + eh
        below_h = min(eh // 2, roi_color.shape[0] - below_y)
        if below_h > 5:
            below_roi = roi_color[below_y:below_y+below_h, ex:ex+ew]
            gray_below = cv2.cvtColor(below_roi, cv2.COLOR_BGR2GRAY)
            if np.mean(gray_below) < 80:
                dark_circle_count += 1

    result["redness"] = total_red / max(1, min(2, len(eyes)))
    result["dark_circles"] = dark_circle_count >= 1
    return result


# ═══════════════════════════════════════════════════════════
#  Low-level feature extractors (for X-ray / CT / general)
# ═══════════════════════════════════════════════════════════

def _colour_stats(img_bgr: np.ndarray) -> Dict:
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    h, s, v = cv2.split(hsv)
    b, g, r = cv2.split(img_bgr)

    hist_h = cv2.calcHist([hsv], [0], None, [180], [0, 180]).flatten()
    dominant_hue = int(np.argmax(hist_h))

    return {
        "r_mean": float(np.mean(r)), "g_mean": float(np.mean(g)), "b_mean": float(np.mean(b)),
        "r_std": float(np.std(r)),   "g_std": float(np.std(g)),   "b_std": float(np.std(b)),
        "h_mean": float(np.mean(h)), "s_mean": float(np.mean(s)), "v_mean": float(np.mean(v)),
        "dominant_hue": dominant_hue,
        "saturation_mean": float(np.mean(s)),
        "brightness_mean": float(np.mean(v)),
    }


def _texture_stats(gray: np.ndarray) -> Dict:
    lap = cv2.Laplacian(gray, cv2.CV_64F)
    return {"laplacian_variance": float(lap.var()), "local_std": float(np.std(gray))}


def _edge_density(gray: np.ndarray) -> float:
    edges = cv2.Canny(gray, 50, 150)
    return float(np.count_nonzero(edges) / edges.size)


def _redness_ratio(img_bgr: np.ndarray) -> float:
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    lo1 = np.array([0, 50, 50]);   hi1 = np.array([10, 255, 255])
    lo2 = np.array([170, 50, 50]); hi2 = np.array([180, 255, 255])
    mask = cv2.inRange(hsv, lo1, hi1) | cv2.inRange(hsv, lo2, hi2)
    return float(np.count_nonzero(mask) / mask.size)


def _dark_region_ratio(gray: np.ndarray, thresh: int = 60) -> float:
    return float(np.count_nonzero(gray < thresh) / gray.size)


def _bright_region_ratio(gray: np.ndarray, thresh: int = 200) -> float:
    return float(np.count_nonzero(gray > thresh) / gray.size)


def _contour_count(gray: np.ndarray) -> int:
    _, bw = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    cnts, _ = cv2.findContours(bw, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_area = gray.size * 0.001
    return sum(1 for c in cnts if cv2.contourArea(c) > min_area)


def _symmetry_score(gray: np.ndarray) -> float:
    h, w = gray.shape
    left = gray[:, :w // 2].astype(float)
    right = np.flip(gray[:, w // 2:w // 2 * 2], axis=1).astype(float)
    min_w = min(left.shape[1], right.shape[1])
    left = left[:, :min_w]
    right = right[:, :min_w]
    diff = np.abs(left - right)
    return max(0.0, 1.0 - float(np.mean(diff) / 128.0))


# ═══════════════════════════════════════════════════════════
#  Condition-Specific Clinical Recommendations
# ═══════════════════════════════════════════════════════════

def _get_condition_recommendations(condition_name: str, skin_type: str = "normal") -> List[str]:
    """Return targeted clinical recommendations based on the detected condition."""
    name_lower = condition_name.lower()

    base = ["Consult a dermatologist for clinical confirmation and treatment plan"]

    if "acne" in name_lower:
        recs = [
            "Use a gentle, non-comedogenic cleanser twice daily",
            "Apply benzoyl peroxide 2.5-5% or salicylic acid 2% to affected areas",
            "Avoid touching, picking, or squeezing lesions — increases scarring risk",
            "Use oil-free, non-comedogenic moisturizer and SPF 30+ sunscreen",
            "Consider retinoid (adapalene 0.1%) for comedonal acne",
            "Track lesion count weekly to monitor treatment response",
        ]
        if skin_type == "oily":
            recs.append("Use mattifying products and blotting papers for excess oil")
        return base + recs

    if "rosacea" in name_lower:
        return base + [
            "Identify and avoid personal triggers (heat, spicy food, alcohol, stress)",
            "Use fragrance-free, gentle skincare products only",
            "Apply SPF 30+ broad-spectrum sunscreen daily — UV is a major trigger",
            "Topical metronidazole or azelaic acid may be prescribed",
            "Avoid hot beverages, saunas, and extreme temperature changes",
            "Keep a trigger diary to identify patterns",
        ]

    if "seborrheic" in name_lower:
        return base + [
            "Use medicated shampoo containing ketoconazole or selenium sulfide on face",
            "Apply antifungal cream (ketoconazole 2%) to affected T-zone areas",
            "Avoid oily, heavy moisturizers — use light, oil-free formulas",
            "Manage stress — seborrheic dermatitis flares with stress",
            "Low-potency topical corticosteroid for acute flares (short-term only)",
        ]

    if "melasma" in name_lower:
        return base + [
            "Strict daily sunscreen SPF 50+ — UV is the primary driver of melasma",
            "Consider hydroquinone 4% (prescription) or azelaic acid 20%",
            "Vitamin C serum (L-ascorbic acid 10-20%) as adjunct depigmenting agent",
            "Avoid hormonal triggers if possible (OCP changes, HRT)",
            "Chemical peels (glycolic acid) may help — only under dermatologist guidance",
            "Expect slow improvement: 3-6 months of consistent treatment is typical",
        ]

    if "hyperpigmentation" in name_lower or "PIH" in condition_name:
        return base + [
            "Daily broad-spectrum SPF 30+ sunscreen to prevent darkening",
            "Niacinamide 5% serum to reduce melanin transfer",
            "Vitamin C serum for antioxidant protection and brightening",
            "Avoid picking or scratching — the #1 cause of PIH",
            "Alpha hydroxy acids (glycolic/lactic acid) for gentle exfoliation",
        ]

    if "vitiligo" in name_lower or "depigment" in name_lower:
        return base + [
            "Apply high-SPF sunscreen to depigmented areas — very sun-sensitive",
            "Topical tacrolimus or pimecrolimus may be prescribed",
            "Narrow-band UVB phototherapy is first-line for widespread vitiligo",
            "Consider cosmetic camouflage products for visible areas",
            "Join a support group — vitiligo has psychosocial impact",
        ]

    if "perioral" in name_lower:
        return base + [
            "STOP all topical steroids — they worsen perioral dermatitis",
            "Switch to zero-therapy (gentle cleanser + moisturizer only) for 2 weeks",
            "Topical metronidazole or erythromycin may be prescribed",
            "Avoid fluorinated toothpaste — switch to non-fluoride brand",
            "Avoid heavy cosmetics/foundation on the perioral area",
        ]

    if "sunburn" in name_lower:
        return base + [
            "Apply cool compresses and aloe vera gel to affected areas",
            "Take ibuprofen or aspirin (if not contraindicated) for inflammation",
            "Drink extra water — sunburn increases fluid loss",
            "Avoid further sun exposure until fully healed",
            "Use SPF 50+ and protective clothing to prevent recurrence",
            "Monitor for blistering — second-degree burns need medical attention",
        ]

    if "wrinkle" in name_lower or "photoaging" in name_lower:
        return base + [
            "Daily broad-spectrum SPF 30-50 — most important anti-aging step",
            "Topical retinoid (tretinoin 0.025-0.05%) — gold standard for photoaging",
            "Vitamin C serum in the morning for collagen support",
            "Consider hyaluronic acid or peptide-based serums for hydration",
            "Adequate sleep (7-9h) and hydration support skin repair",
        ]

    if "jaundice" in name_lower or "icterus" in name_lower:
        return [
            "SEEK MEDICAL ATTENTION — jaundice indicates potential liver/biliary disease",
            "Blood tests needed: liver function panel (ALT, AST, bilirubin, ALP)",
            "Avoid alcohol and hepatotoxic medications",
            "Abdominal ultrasound may be ordered to evaluate biliary system",
            "Monitor urine color (dark urine) and stool color (pale stools)",
        ]

    if "pallor" in name_lower or "anemia" in name_lower:
        return [
            "Blood work recommended: CBC with differential, iron studies, ferritin",
            "Check for fatigue, dizziness, shortness of breath — common anemia symptoms",
            "Iron-rich diet: red meat, spinach, lentils, fortified cereals",
            "Vitamin C with iron-rich foods enhances absorption",
            "Avoid tea/coffee with meals — inhibits iron absorption",
        ]

    if "conjunctivitis" in name_lower or "eye redness" in name_lower:
        return base + [
            "Avoid touching or rubbing eyes — increases spread and irritation",
            "Use preservative-free artificial tears for symptomatic relief",
            "If discharge is present, see ophthalmologist for bacterial vs viral assessment",
            "Wash hands frequently to prevent spread",
            "Remove contact lenses until redness resolves",
        ]

    if "dry" in name_lower or "xeroderma" in name_lower:
        return base + [
            "Apply ceramide-based moisturizer immediately after washing (damp skin)",
            "Use lukewarm water — hot water strips natural oils",
            "Humidifier in bedroom during dry seasons",
            "Avoid harsh soaps and SLS-containing cleansers",
            "Drink adequate water (2-3L/day) for systemic hydration",
        ]

    if "oily" in name_lower or "seborrhea" in name_lower or "sebum" in name_lower:
        return base + [
            "Cleanse twice daily with salicylic acid-based cleanser",
            "Use lightweight, oil-free, non-comedogenic moisturizer",
            "Clay or charcoal masks 1-2x/week to absorb excess oil",
            "Use blotting papers throughout the day instead of over-washing",
            "Niacinamide serum regulates sebum production",
        ]

    if "healthy" in name_lower:
        return [
            "Skin appears healthy — maintain your current routine",
            "Continue daily SPF 30+ sunscreen for prevention",
            "Stay hydrated and eat antioxidant-rich foods",
            "Annual skin check with dermatologist for early detection",
            "Take photos every 3-6 months to track changes over time",
        ]

    # Generic fallback
    return base + [
        "Keep the affected area clean and moisturized",
        "Avoid direct sun exposure on affected areas",
        "Take close-up photos in consistent lighting to track changes",
        "Stay hydrated and maintain a balanced diet for skin health",
    ]


def _get_when_to_see_doctor(condition_name: str) -> List[str]:
    """Return condition-specific urgency guidance."""
    name_lower = condition_name.lower()

    if "jaundice" in name_lower:
        return [
            "SEE A DOCTOR IMMEDIATELY — jaundice can indicate serious liver disease",
            "Urgent if accompanied by abdominal pain, fever, or confusion",
            "Emergency if skin/eyes rapidly turn yellow",
        ]
    if "pallor" in name_lower or "anemia" in name_lower:
        return [
            "Schedule appointment within 1-2 days for blood work",
            "Urgent if experiencing chest pain, rapid heartbeat, or fainting",
            "Emergency if severe shortness of breath at rest",
        ]
    if "acne" in name_lower:
        return [
            "If over-the-counter treatments fail after 6-8 weeks",
            "If acne leaves scars or dark marks",
            "If acne is painful, deep (cystic/nodular), or widespread",
            "If acne is impacting self-esteem or mental health",
        ]
    if "rosacea" in name_lower:
        return [
            "If redness is persistent (not just transient flushing)",
            "If bumps/pustules appear on the face",
            "If eyes become red, dry, or gritty (ocular rosacea)",
            "If nose skin thickens (rhinophyma risk)",
        ]
    if "sunburn" in name_lower:
        return [
            "If blisters cover a large area (>10% body surface)",
            "If you develop fever, chills, or nausea after sun exposure",
            "If affected area shows signs of infection (pus, increasing pain)",
        ]
    if "conjunctivitis" in name_lower or "eye" in name_lower:
        return [
            "If eye redness persists more than 48 hours",
            "If vision changes, severe pain, or sensitivity to light",
            "If there is thick yellow/green discharge",
            "If you wear contact lenses and develop eye redness",
        ]
    return [
        "If the condition spreads or worsens over days",
        "If you experience pain, itching, or burning",
        "If lesions change in size, shape, or color",
        "If over-the-counter treatment doesn't help within a week",
    ]


def _get_suggested_symptoms(condition_name: str) -> List[str]:
    """Return symptoms the user should check for, given the condition."""
    name_lower = condition_name.lower()

    if "acne" in name_lower:
        return ["oily skin", "blackheads", "whiteheads", "painful bumps", "facial scarring"]
    if "rosacea" in name_lower:
        return ["facial flushing", "burning sensation", "visible blood vessels", "eye irritation", "skin sensitivity"]
    if "seborrheic" in name_lower:
        return ["flaky skin", "dandruff", "greasy scales", "itching", "redness in folds"]
    if "melasma" in name_lower or "hyperpigmentation" in name_lower:
        return ["dark patches", "uneven skin tone", "pregnancy mask", "sun sensitivity"]
    if "vitiligo" in name_lower:
        return ["white patches", "loss of skin color", "premature hair graying", "sensitivity to sun"]
    if "perioral" in name_lower:
        return ["bumps around mouth", "burning around lips", "skin scaling", "redness around nose"]
    if "sunburn" in name_lower:
        return ["skin redness", "peeling skin", "blistering", "pain to touch", "fever after sun exposure"]
    if "wrinkle" in name_lower or "photoaging" in name_lower:
        return ["fine lines", "deep wrinkles", "age spots", "skin laxity", "rough texture"]
    if "jaundice" in name_lower:
        return ["yellow skin", "yellow eyes", "dark urine", "pale stools", "abdominal pain", "fatigue"]
    if "pallor" in name_lower or "anemia" in name_lower:
        return ["fatigue", "dizziness", "shortness of breath", "pale nails", "cold hands/feet", "rapid heartbeat"]
    if "conjunctivitis" in name_lower or "eye" in name_lower:
        return ["eye redness", "eye discharge", "itchy eyes", "watery eyes", "light sensitivity"]
    if "dry" in name_lower or "xeroderma" in name_lower:
        return ["flaking skin", "itching", "tight feeling", "roughness", "cracking"]
    if "oily" in name_lower or "sebum" in name_lower:
        return ["shiny skin", "large pores", "frequent breakouts", "greasy feeling"]
    if "healthy" in name_lower:
        return []
    return ["itching", "burning sensation", "skin peeling", "swelling", "dryness"]


# ═══════════════════════════════════════════════════════════
#  Skin / Dermatological (with face detection)
# ═══════════════════════════════════════════════════════════

def _analyze_skin(img: np.ndarray, gray: np.ndarray, ctx: str) -> Dict:
    """
    Real-time skin analysis using face detection + skin segmentation.
    Detects real people's faces, then analyses skin health on each face.
    """
    faces = _detect_faces(img, gray)

    print(f"[CV Skin] Detected {len(faces)} face(s)")

    # ── If faces found → analyse each face's skin ──
    if faces:
        all_conditions: List[Dict] = []
        all_visible: List[str] = [f"OpenCV Face Detection: {len(faces)} face(s) found"]
        skin_type_info = "normal"
        fitzpatrick_info = ""

        for i, face in enumerate(faces):
            result = _analyze_face_skin(face, img)
            prefix = f"Face {i+1}: " if len(faces) > 1 else ""
            for c in result["conditions"]:
                c["name"] = prefix + c["name"] if prefix else c["name"]
                all_conditions.append(c)
            for v in result["visible"]:
                all_visible.append(f"{prefix}{v}" if prefix else v)
            # Capture extra metadata from first face
            if i == 0:
                skin_type_info = result.get("skin_type", "normal")
                fitzpatrick_info = result.get("fitzpatrick", "")

        if not all_conditions:
            all_conditions.append({
                "name": "Healthy Skin — No Pathology Detected",
                "confidence": 80,
                "description": "No significant skin abnormalities detected on detected faces. All zones within normal limits.",
                "severity": "mild",
                "specialist": "General Physician",
            })

        all_conditions.sort(key=lambda c: c["confidence"], reverse=True)
        top = all_conditions[0]

        urgency = "low"
        if top["severity"] == "severe":
            urgency = "high"
        elif top["severity"] == "moderate":
            urgency = "moderate"

        # ── Condition-specific recommendations ──
        recommendations = _get_condition_recommendations(top["name"], skin_type_info)

        # ── Condition-specific when_to_see_doctor ──
        when_to_see = _get_when_to_see_doctor(top["name"])

        # ── Condition-specific suggested symptoms ──
        suggested_sx = _get_suggested_symptoms(top["name"])

        # ── Draw green bounding boxes on the image (like the demo) ──
        annotated = _draw_face_detections(img, faces)
        annotated_b64 = _encode_annotated(annotated)

        # Build face_detections data for frontend overlay
        face_detections = []
        for face in faces:
            bx, by, bw, bh = face["bbox"]
            face_detections.append({
                "x": bx, "y": by, "width": bw, "height": bh,
                "eyes": [{"x": bx + ex, "y": by + ey, "width": ew, "height": eh}
                          for (ex, ey, ew, eh) in face.get("eyes", [])],
                "smile": face.get("smile_detected", False),
            })

        return {
            "detected_condition": top["name"],
            "confidence": round(top["confidence"], 1),
            "category": "Dermatological",
            "description": top["description"],
            "visible_symptoms": all_visible[:12],
            "possible_conditions": all_conditions[:8],
            "recommendations": recommendations,
            "urgency": urgency,
            "when_to_see_doctor": when_to_see,
            "suggested_symptoms": suggested_sx,
            "annotated_image": annotated_b64,
            "face_detections": face_detections,
            "skin_type": skin_type_info,
            "fitzpatrick_type": fitzpatrick_info,
        }

    # ── No face found: fall back to full-image skin analysis ──
    print("[CV Skin] No face detected — analysing full image skin region")
    return _analyze_skin_no_face(img, gray, ctx)


def _analyze_skin_no_face(img: np.ndarray, gray: np.ndarray, ctx: str) -> Dict:
    """Skin analysis when no face is detected (e.g. photo of arm, hand)."""
    skin_mask, skin_ratio = _segment_skin(img)
    skin_stats = _analyze_skin_region(img, skin_mask)

    cs = _colour_stats(img)
    ts = _texture_stats(gray)
    redness = skin_stats.get("redness", _redness_ratio(img))
    edges = _edge_density(gray)
    n_lesions = _contour_count(gray)

    conditions: List[Dict] = []
    visible: List[str] = []

    if skin_ratio > 0.1:
        visible.append(f"Skin region detected: {skin_ratio*100:.0f}% of image")
    else:
        visible.append("Limited skin area detected — no face found")

    if redness > 0.35:
        conditions.append({
            "name": "Contact Dermatitis",
            "confidence": min(90, 55 + redness * 80),
            "description": "Significant redness detected — may indicate inflammatory or allergic skin reaction.",
            "severity": "moderate" if redness < 0.55 else "severe",
            "specialist": "Dermatologist",
        })
    if redness > 0.15:
        conditions.append({
            "name": "Eczema (Atopic Dermatitis)",
            "confidence": min(85, 40 + redness * 70),
            "description": "Red, possibly inflamed patches detected consistent with eczema patterns.",
            "severity": "mild" if redness < 0.25 else "moderate",
            "specialist": "Dermatologist",
        })
        visible.append(f"Skin redness: {redness*100:.0f}%")

    if ts["laplacian_variance"] > 800 and n_lesions >= 3:
        conditions.append({
            "name": "Acne Vulgaris",
            "confidence": min(80, 45 + n_lesions * 4),
            "description": f"Multiple textured lesions detected ({n_lesions} regions).",
            "severity": "mild" if n_lesions < 6 else "moderate",
            "specialist": "Dermatologist",
        })

    if cs["dominant_hue"] > 15 and cs["dominant_hue"] < 35 and cs["s_mean"] < 80:
        conditions.append({
            "name": "Fungal Infection (Tinea)",
            "confidence": 55,
            "description": "Low-saturation yellowish tones may suggest fungal skin infection.",
            "severity": "mild",
            "specialist": "Dermatologist",
        })

    if edges > 0.18 and n_lesions >= 2:
        conditions.append({
            "name": "Psoriasis",
            "confidence": min(70, 40 + edges * 150),
            "description": "Sharply defined lesion borders detected, which may indicate psoriatic plaques.",
            "severity": "moderate",
            "specialist": "Dermatologist",
        })
        visible.append("Sharp lesion borders detected")

    if n_lesions >= 2:
        visible.append(f"{n_lesions} distinct lesion regions")

    if not conditions:
        conditions.append({
            "name": "Normal Skin Appearance",
            "confidence": 70,
            "description": "No significant abnormalities detected by computer-vision analysis.",
            "severity": "mild",
            "specialist": "General Physician",
        })

    conditions.sort(key=lambda c: c["confidence"], reverse=True)
    top = conditions[0]

    urgency = "low"
    if top["severity"] == "severe":
        urgency = "high"
    elif top["severity"] == "moderate":
        urgency = "moderate"

    if not visible:
        visible.append("No prominent visual findings")

    return {
        "detected_condition": top["name"],
        "confidence": round(top["confidence"], 1),
        "category": "Dermatological",
        "description": top["description"],
        "visible_symptoms": visible,
        "possible_conditions": conditions[:5],
        "recommendations": [
            "Consult a dermatologist for clinical confirmation",
            "Keep the affected area clean and dry",
            "Avoid scratching or irritating the area",
            "Take a close-up photo in good lighting for comparison over time",
        ],
        "urgency": urgency,
        "when_to_see_doctor": [
            "If the area is spreading or worsening",
            "If you develop fever, pain, or swelling",
            "If over-the-counter treatment does not improve it within a week",
        ],
        "suggested_symptoms": ["itching", "burning sensation", "skin peeling", "swelling"],
    }


# ═══════════════════════════════════════════════════════════
#  X-ray / Radiological Analysis
# ═══════════════════════════════════════════════════════════

def _analyze_xray(img: np.ndarray, gray: np.ndarray, ctx: str) -> Dict:
    cs = _colour_stats(img)
    ts = _texture_stats(gray)
    edges = _edge_density(gray)
    dark = _dark_region_ratio(gray)
    bright = _bright_region_ratio(gray)
    sym = _symmetry_score(gray)
    n_contours = _contour_count(gray)

    conditions: List[Dict] = []

    if dark < 0.25 and cs["v_mean"] > 120:
        conditions.append({
            "name": "Lung Opacity / Consolidation",
            "confidence": min(80, 50 + (1 - dark) * 50),
            "description": "Reduced dark lung fields may indicate consolidation, effusion, or infiltrate.",
            "severity": "moderate",
            "specialist": "Pulmonologist",
        })

    if sym < 0.65:
        conditions.append({
            "name": "Asymmetric Density (Unilateral Finding)",
            "confidence": min(75, 40 + (1 - sym) * 80),
            "description": "Left-right asymmetry detected, may indicate unilateral lung pathology.",
            "severity": "moderate",
            "specialist": "Radiologist",
        })

    if edges > 0.20:
        conditions.append({
            "name": "Possible Fracture / Cortical Disruption",
            "confidence": min(70, 35 + edges * 200),
            "description": "Prominent edge patterns found which may indicate a fracture line.",
            "severity": "severe",
            "specialist": "Orthopedic Surgeon",
        })

    h, w = gray.shape
    centre = gray[h // 4: 3 * h // 4, w // 4: 3 * w // 4]
    centre_bright = float(np.mean(centre))
    if centre_bright > 150 and cs["v_mean"] < 130:
        conditions.append({
            "name": "Cardiomegaly (Enlarged Heart Silhouette)",
            "confidence": 50,
            "description": "Bright central region may suggest an enlarged cardiac silhouette.",
            "severity": "moderate",
            "specialist": "Cardiologist",
        })

    if bright > 0.30:
        conditions.append({
            "name": "Calcification / High-Density Region",
            "confidence": 45,
            "description": "Areas of high brightness may represent calcifications or metallic implants.",
            "severity": "mild",
            "specialist": "Radiologist",
        })

    if not conditions:
        conditions.append({
            "name": "No Obvious Radiological Abnormality",
            "confidence": 65,
            "description": "Computer vision did not detect prominent abnormalities. Clinical correlation advised.",
            "severity": "mild",
            "specialist": "Radiologist",
        })

    conditions.sort(key=lambda c: c["confidence"], reverse=True)
    top = conditions[0]
    urgency = "high" if top["severity"] == "severe" else ("moderate" if top["severity"] == "moderate" else "low")

    visible = []
    if dark < 0.30:
        visible.append("Reduced lucency in lung fields")
    if sym < 0.70:
        visible.append(f"Left-right asymmetry score {sym:.2f}")
    if edges > 0.18:
        visible.append("Prominent edge / discontinuity lines")
    if bright > 0.25:
        visible.append("High-density bright regions")
    if not visible:
        visible.append("Symmetric, well-aerated lung fields")

    return {
        "detected_condition": top["name"],
        "confidence": round(top["confidence"], 1),
        "category": "Radiological",
        "description": top["description"],
        "visible_symptoms": visible,
        "possible_conditions": conditions[:5],
        "recommendations": [
            "Have the X-ray reviewed by a qualified radiologist",
            "Correlate with clinical symptoms and history",
            "Additional imaging (CT) may be needed for confirmation",
            "Follow up with the referring physician",
        ],
        "urgency": urgency,
        "when_to_see_doctor": [
            "If you have chest pain, difficulty breathing, or persistent cough",
            "If you experienced recent trauma",
            "For routine follow-up on any detected abnormality",
        ],
        "suggested_symptoms": ["chest pain", "shortness of breath", "cough", "bone pain"],
    }


# ═══════════════════════════════════════════════════════════
#  CT / MRI Analysis
# ═══════════════════════════════════════════════════════════

def _analyze_ct_mri(img: np.ndarray, gray: np.ndarray, ctx: str) -> Dict:
    ts = _texture_stats(gray)
    edges = _edge_density(gray)
    dark = _dark_region_ratio(gray)
    bright = _bright_region_ratio(gray)
    n_contours = _contour_count(gray)

    conditions: List[Dict] = []

    if bright > 0.15 and n_contours >= 2:
        conditions.append({
            "name": "Hyper-Intense Region (Possible Mass / Lesion)",
            "confidence": min(75, 40 + bright * 150),
            "description": "Bright focal areas detected which may represent a mass, cyst, or contrast-enhancing lesion.",
            "severity": "moderate",
            "specialist": "Radiologist",
        })

    if dark > 0.40:
        conditions.append({
            "name": "Fluid Collection / Cystic Area",
            "confidence": min(65, 35 + dark * 60),
            "description": "Large dark regions may indicate fluid collection, cyst, or CSF space enlargement.",
            "severity": "moderate",
            "specialist": "Radiologist",
        })

    if ts["laplacian_variance"] > 1000 and edges > 0.15:
        conditions.append({
            "name": "Tissue Heterogeneity",
            "confidence": 55,
            "description": "High texture variation suggests heterogeneous tissue.",
            "severity": "moderate",
            "specialist": "Radiologist",
        })

    if not conditions:
        conditions.append({
            "name": "No Obvious Abnormality Detected",
            "confidence": 60,
            "description": "Computer vision analysis did not flag prominent abnormalities.",
            "severity": "mild",
            "specialist": "Radiologist",
        })

    conditions.sort(key=lambda c: c["confidence"], reverse=True)
    top = conditions[0]
    urgency = "moderate" if top["severity"] != "mild" else "low"

    visible = []
    if bright > 0.12:
        visible.append("High-intensity focal regions")
    if dark > 0.35:
        visible.append("Low-density / fluid-like areas")
    if edges > 0.15:
        visible.append("Complex tissue boundaries")
    if not visible:
        visible.append("Uniform tissue density")

    return {
        "detected_condition": top["name"],
        "confidence": round(top["confidence"], 1),
        "category": "Advanced Imaging",
        "description": top["description"],
        "visible_symptoms": visible,
        "possible_conditions": conditions[:5],
        "recommendations": [
            "Have the scan reviewed by a radiologist",
            "Correlate with clinical symptoms",
            "Further imaging with contrast may be necessary",
        ],
        "urgency": urgency,
        "when_to_see_doctor": [
            "If experiencing unexplained symptoms such as pain or weakness",
            "For follow-up on any detected abnormality",
        ],
        "suggested_symptoms": ["headache", "numbness", "unexplained pain", "fatigue"],
    }


# ═══════════════════════════════════════════════════════════
#  General / Auto-detect (with face detection)
# ═══════════════════════════════════════════════════════════

def _analyze_general(img: np.ndarray, gray: np.ndarray, ctx: str) -> Dict:
    """
    Smart auto-detect: tries face detection first, then auto-routes
    to skin/xray/ct analysis based on image characteristics.
    """
    cs = _colour_stats(img)

    # ── Step 1: Try face detection first ──
    faces = _detect_faces(img, gray)
    if faces:
        print(f"[CV General] Auto-detected {len(faces)} face(s) → routing to skin analysis")
        return _analyze_skin(img, gray, ctx)

    # ── Step 2: Check if it's an X-ray (mostly grayscale) ──
    is_grayscale = cs["s_mean"] < 25 and cs["r_std"] < 15
    if is_grayscale:
        print("[CV General] Auto-detected grayscale → routing to X-ray analysis")
        return _analyze_xray(img, gray, ctx)

    # ── Step 3: Check for skin / body parts (skin-tone detection) ──
    _, skin_ratio = _segment_skin(img)
    if skin_ratio > 0.15:
        print(f"[CV General] Skin detected ({skin_ratio*100:.0f}%) → routing to skin analysis")
        return _analyze_skin(img, gray, ctx)

    # ── Step 4: Check if colourful (skin photo) ──
    redness = _redness_ratio(img)
    if redness > 0.12 or cs["s_mean"] > 60:
        print("[CV General] Colour pattern → routing to skin analysis")
        return _analyze_skin(img, gray, ctx)

    # ── Step 5: Fallback ──
    edges = _edge_density(gray)
    n_contours = _contour_count(gray)

    conditions: List[Dict] = []
    if n_contours >= 3:
        conditions.append({
            "name": "Multiple Regions of Interest",
            "confidence": 50,
            "description": "Several distinct regions detected. Select a specific category for better results.",
            "severity": "moderate",
            "specialist": "General Physician",
        })

    if not conditions:
        conditions.append({
            "name": "Image Analyzed — No Specific Condition Identified",
            "confidence": 40,
            "description": "The image does not clearly match a known medical pattern. Try selecting Skin, X-ray, or CT/MRI.",
            "severity": "mild",
            "specialist": "General Physician",
        })

    top = conditions[0]
    return {
        "detected_condition": top["name"],
        "confidence": round(top["confidence"], 1),
        "category": "General",
        "description": top["description"],
        "visible_symptoms": [
            f"Mean brightness: {cs['v_mean']:.0f}",
            f"Edge density: {edges * 100:.1f}%",
            f"Distinct regions: {n_contours}",
        ],
        "possible_conditions": conditions[:5],
        "recommendations": [
            "For best results, select the correct image category (Skin, X-ray, CT/MRI)",
            "Ensure the image is well-lit and in focus",
            "Consult a healthcare professional for proper diagnosis",
        ],
        "urgency": "low",
        "when_to_see_doctor": ["If symptoms persist or cause concern, see a doctor"],
        "suggested_symptoms": [],
    }


# ═══════════════════════════════════════════════════════════
#  Main entry point
# ═══════════════════════════════════════════════════════════

CATEGORY_FN = {
    "skin": _analyze_skin,
    "xray": _analyze_xray,
    "ct_mri": _analyze_ct_mri,
    "general": _analyze_general,
}


def _analyze_image_sync(
    image_base64: str,
    image_type: str = "image/jpeg",
    additional_context: str = "",
    image_category: str = "general",
) -> Dict:
    """
    Synchronous CV analysis (runs in thread pool).
    Uses Haar Cascade face detection + skin segmentation + heuristic analysis.

    image_category: "xray" | "ct_mri" | "skin" | "general"
    """
    try:
        img = _decode_image(image_base64)
    except Exception as e:
        print(f"[Image Analysis] Decode error: {e}")
        return _fallback_response("Could not decode the uploaded image.")

    # Resize for analysis (keep 640px for good face detection)
    h, w = img.shape[:2]
    scale = 640 / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Histogram equalization for better detection in varying light
    gray_eq = cv2.equalizeHist(gray)

    # ═══ SMART ROUTING: Always detect faces first ═══
    # If a real person's face is in the image, ALWAYS route to skin/face
    # analysis with green bounding boxes — no matter which category the
    # user picked.  This prevents a camera selfie from being analysed as
    # an X-ray or CT scan and giving nonsense results.
    if image_category in ("xray", "ct_mri", "general"):
        faces = _detect_faces(img, gray_eq)
        if faces:
            print(f"[Image Analysis] SMART: {len(faces)} face(s) detected in "
                  f"'{image_category}' mode → overriding to SKIN analysis "
                  f"with green bounding boxes")
            # Force skin analysis so the user gets face detection + green boxes
            image_category = "skin"

    analyse_fn = CATEGORY_FN.get(image_category, _analyze_general)
    try:
        result = analyse_fn(img, gray_eq, additional_context)
        result = _validate_image_response(result)
        print(f"[Image Analysis] CV Result — {result['detected_condition']} "
              f"({result['confidence']}%) | urgency: {result['urgency']}")
        return result
    except Exception as e:
        print(f"[Image Analysis] Processing error: {e}")
        traceback.print_exc()
        return _fallback_response(f"Error during image processing: {e}")


async def analyze_image_ai(
    image_base64: str,
    image_type: str = "image/jpeg",
    additional_context: str = "",
    image_category: str = "general",
) -> Dict:
    """Async wrapper — offloads CPU-heavy CV work to thread pool."""
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(
        _cv_pool,
        _analyze_image_sync,
        image_base64,
        image_type,
        additional_context,
        image_category,
    )


def _validate_image_response(data: Dict) -> Dict:
    if not isinstance(data.get("detected_condition"), str):
        data["detected_condition"] = "Unidentified Condition"

    try:
        data["confidence"] = min(max(float(data.get("confidence", 50)), 0), 100)
    except (TypeError, ValueError):
        data["confidence"] = 50.0

    if not isinstance(data.get("category"), str):
        data["category"] = "General"
    if not isinstance(data.get("description"), str):
        data["description"] = "Analysis could not generate a detailed description."

    for field in ("visible_symptoms", "recommendations", "when_to_see_doctor", "suggested_symptoms"):
        if not isinstance(data.get(field), list):
            data[field] = []

    if data.get("urgency") not in ("low", "moderate", "high", "emergency"):
        data["urgency"] = "moderate"

    conditions = data.get("possible_conditions", [])
    if not isinstance(conditions, list):
        conditions = []

    validated = []
    for c in conditions:
        if not isinstance(c, dict):
            continue
        validated.append({
            "name": str(c.get("name", "Unknown")),
            "confidence": min(max(float(c.get("confidence", 30)), 0), 100),
            "description": str(c.get("description", "")),
            "severity": c.get("severity", "moderate") if c.get("severity") in ("mild", "moderate", "severe") else "moderate",
            "specialist": str(c.get("specialist", "General Physician")),
        })
    data["possible_conditions"] = validated
    return data


def _fallback_response(error_msg: str) -> Dict:
    return {
        "detected_condition": "Analysis Unavailable",
        "confidence": 0,
        "category": "General",
        "description": f"Image analysis could not be completed. {error_msg}",
        "visible_symptoms": [],
        "possible_conditions": [],
        "recommendations": [
            "Please consult a healthcare professional for proper diagnosis",
            "Try uploading a clearer, well-lit image",
            "Describe your symptoms in the text input for AI analysis",
        ],
        "urgency": "moderate",
        "when_to_see_doctor": ["If symptoms persist or worsen, see a doctor immediately"],
        "suggested_symptoms": [],
        "error": error_msg,
    }
