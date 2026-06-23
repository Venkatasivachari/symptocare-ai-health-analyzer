"""
Image Analysis Routes — AI-powered disease prediction from images
"""

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import base64

from ..image_analysis import analyze_image_ai, detect_faces_only

router = APIRouter(prefix="/api/image", tags=["Image Analysis"])


# ─── Response Schema ────────────────────────────────────────

class ImageCondition(BaseModel):
    name: str
    confidence: float
    description: str
    severity: str
    specialist: str


class FaceEye(BaseModel):
    x: int
    y: int
    width: int
    height: int


class FaceDetection(BaseModel):
    x: int
    y: int
    width: int
    height: int
    eyes: List[FaceEye] = []
    smile: bool = False


class ImageAnalysisResponse(BaseModel):
    detected_condition: str
    confidence: float
    category: str
    description: str
    visible_symptoms: List[str]
    possible_conditions: List[ImageCondition]
    recommendations: List[str]
    urgency: str
    when_to_see_doctor: List[str]
    suggested_symptoms: List[str]
    error: Optional[str] = None
    annotated_image: Optional[str] = None
    face_detections: Optional[List[FaceDetection]] = None
    skin_type: Optional[str] = None
    fitzpatrick_type: Optional[str] = None


# ─── Image Analysis Endpoint ───────────────────────────────

@router.post("/analyze", response_model=ImageAnalysisResponse)
async def analyze_image(
    file: UploadFile = File(...),
    context: str = Form(default=""),
    image_category: str = Form(default="general"),
):
    """
    Analyze an uploaded medical image using AI Vision.
    
    - **file**: Image file (JPEG, PNG, WebP)
    - **context**: Optional additional context (e.g., "rash on left arm for 3 days")
    - **image_category**: Type of image: "xray", "ct_mri", "skin", "general"
    
    Returns disease/condition prediction with confidence scores.
    """
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/jpg"]
    content_type = file.content_type or "image/jpeg"
    
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type: {content_type}. Allowed: JPEG, PNG, WebP"
        )

    # Read and validate file size (max 10MB)
    image_bytes = await file.read()
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Image too large. Maximum size is 10MB."
        )

    if len(image_bytes) < 100:
        raise HTTPException(
            status_code=400,
            detail="Image file appears to be empty or corrupted."
        )

    # Convert to base64
    image_base64 = base64.b64encode(image_bytes).decode("utf-8")

    # Validate image_category
    valid_categories = ["xray", "ct_mri", "skin", "general"]
    if image_category not in valid_categories:
        image_category = "general"

    print(f"[Image Route] Analyzing image: {file.filename}, size: {len(image_bytes)//1024}KB, type: {content_type}, category: {image_category}")

    # Run AI analysis
    result = await analyze_image_ai(
        image_base64=image_base64,
        image_type=content_type,
        additional_context=context,
        image_category=image_category,
    )

    print(f"[Image Route] Result: {result.get('detected_condition')} ({result.get('confidence')}%)")

    return ImageAnalysisResponse(**result)


# ─── Base64 Image Analysis (for camera capture) ────────────

class Base64ImageRequest(BaseModel):
    image: str  # base64-encoded image data (with or without data URI prefix)
    context: str = ""
    image_category: str = "general"  # "xray" | "ct_mri" | "skin" | "general"


@router.post("/analyze-base64", response_model=ImageAnalysisResponse)
async def analyze_image_base64(request: Base64ImageRequest):
    """
    Analyze a base64-encoded image (from camera capture).
    
    - **image**: Base64 string (optionally with data:image/...;base64, prefix)
    - **context**: Optional additional context
    """
    image_data = request.image

    # Extract content type and strip data URI prefix if present
    content_type = "image/jpeg"
    if image_data.startswith("data:"):
        # Format: data:image/jpeg;base64,/9j/4AAQ...
        header, image_data = image_data.split(",", 1)
        if "image/png" in header:
            content_type = "image/png"
        elif "image/webp" in header:
            content_type = "image/webp"

    # Validate base64
    try:
        decoded = base64.b64decode(image_data)
        if len(decoded) < 50:
            raise HTTPException(status_code=400, detail="Image data appears empty or corrupted.")
        if len(decoded) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image too large. Maximum size is 10MB.")
    except Exception as e:
        if isinstance(e, HTTPException):
            raise
        raise HTTPException(status_code=400, detail="Invalid base64 image data.")

    # Validate image_category
    img_category = request.image_category
    if img_category not in ("xray", "ct_mri", "skin", "general"):
        img_category = "general"

    print(f"[Image Route] Analyzing base64 image, size: {len(decoded)//1024}KB, type: {content_type}, category: {img_category}")

    result = await analyze_image_ai(
        image_base64=image_data,
        image_type=content_type,
        additional_context=request.context,
        image_category=img_category,
    )

    print(f"[Image Route] Result: {result.get('detected_condition')} ({result.get('confidence')}%)")

    return ImageAnalysisResponse(**result)


# ─── Real-Time Face Detection (lightweight, for camera overlay) ────────

class DetectFacesRequest(BaseModel):
    image: str  # base64-encoded frame from camera


class DetectFacesResponse(BaseModel):
    faces: List[FaceDetection]
    count: int
    error: Optional[str] = None


@router.post("/detect-faces", response_model=DetectFacesResponse)
async def realtime_detect_faces(request: DetectFacesRequest):
    """
    Lightweight real-time face detection for camera overlay.
    Returns face bounding boxes + eye positions (no medical analysis).
    Call this every ~200-300ms from the camera feed for green box overlay.
    """
    image_data = request.image
    if image_data.startswith("data:"):
        _, image_data = image_data.split(",", 1)

    result = await detect_faces_only(image_data)

    faces = []
    for f in result.get("faces", []):
        faces.append(FaceDetection(
            x=f["x"], y=f["y"], width=f["width"], height=f["height"],
            eyes=[FaceEye(**e) for e in f.get("eyes", [])],
            smile=f.get("smile", False),
        ))

    return DetectFacesResponse(faces=faces, count=len(faces), error=result.get("error"))
