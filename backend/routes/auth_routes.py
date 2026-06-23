from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User
from ..schemas import SignupRequest, LoginRequest, AuthResponse, UserResponse, ProfileUpdateRequest, PasswordChangeRequest
from ..auth import hash_password, verify_password, create_access_token, get_current_user
from datetime import datetime, timezone

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(request: SignupRequest, db: Session = Depends(get_db)):
    """Register a new user account."""
    # Check if email already exists
    existing = db.query(User).filter(User.email == request.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    # Create user
    user = User(
        name=request.name,
        email=request.email,
        hashed_password=hash_password(request.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Generate token
    token = create_access_token(user.id, user.email)

    return AuthResponse(
        token=token,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=AuthResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate user and return JWT token."""
    user = db.query(User).filter(User.email == request.email).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(user.id, user.email)

    return AuthResponse(
        token=token,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    """Get the current authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    request: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the current authenticated user's profile."""
    # Update only provided fields
    if request.name is not None:
        current_user.name = request.name
    if request.phone is not None:
        current_user.phone = request.phone
    if request.age is not None:
        current_user.age = request.age
    if request.gender is not None:
        current_user.gender = request.gender
    if request.blood_group is not None:
        current_user.blood_group = request.blood_group
    if request.address is not None:
        current_user.address = request.address
    if request.city is not None:
        current_user.city = request.city
    if request.country is not None:
        current_user.country = request.country
    if request.allergies is not None:
        current_user.allergies = request.allergies
    if request.chronic_conditions is not None:
        current_user.chronic_conditions = request.chronic_conditions
    if request.current_medications is not None:
        current_user.current_medications = request.current_medications
    if request.emergency_contact_name is not None:
        current_user.emergency_contact_name = request.emergency_contact_name
    if request.emergency_contact_phone is not None:
        current_user.emergency_contact_phone = request.emergency_contact_phone
    if request.preferred_language is not None:
        current_user.preferred_language = request.preferred_language
    if request.notifications_enabled is not None:
        current_user.notifications_enabled = request.notifications_enabled

    current_user.updated_at = datetime.now(timezone.utc)
    
    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    print(f"[User Profile] Updated profile for {current_user.email}")
    return UserResponse.model_validate(current_user)


@router.post("/change-password")
def change_password(
    request: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change the current authenticated user's password."""
    # Verify current password
    if not verify_password(request.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect",
        )

    # Update password
    current_user.hashed_password = hash_password(request.new_password)
    current_user.updated_at = datetime.now(timezone.utc)
    
    db.add(current_user)
    db.commit()

    print(f"[User Profile] Password changed for {current_user.email}")
    return {"message": "Password changed successfully"}
