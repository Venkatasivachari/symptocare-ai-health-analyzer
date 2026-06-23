"""
Medical Shops and Pharmacies Routes for SymptoCare
"""
from fastapi import APIRouter, Depends, Query
from typing import Optional

from ..auth import get_current_user
from ..models import User
from ..schemas import (
    PharmacySearchRequest,
    PharmacyNameSearchRequest,
    PharmacyListResponse,
    PharmacyResponse
)
from ..medical_shop_db import (
    get_nearby_pharmacies,
    search_pharmacies,
    get_24x7_pharmacies
)

router = APIRouter(prefix="/api/pharmacies", tags=["Medical Shops"])


# ──── Public Pharmacy List ────────────────────────────────────

@router.get("")
async def list_pharmacies():
    """Get list of major pharmacies (public endpoint)."""
    from ..medical_shop_db import get_all_pharmacies
    pharmacies = get_all_pharmacies()
    return pharmacies


# ──── Find Nearby Pharmacies ──────────────────────────────────

@router.post("/nearby", response_model=PharmacyListResponse)
async def find_nearby_pharmacies(
    request: PharmacySearchRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Find nearby medical shops/pharmacies based on user's location.
    
    - **latitude**: User's current latitude
    - **longitude**: User's current longitude  
    - **radius_km**: Search radius in kilometers (default: 10km, max: 50km)
    - **limit**: Maximum number of results (default: 20, max: 100)
    """
    pharmacies = get_nearby_pharmacies(
        latitude=request.latitude,
        longitude=request.longitude,
        radius_km=request.radius_km,
        limit=request.limit
    )
    
    return PharmacyListResponse(
        total=len(pharmacies),
        pharmacies=[PharmacyResponse(**p) for p in pharmacies],
        search_location={
            "latitude": request.latitude,
            "longitude": request.longitude,
            "radius_km": request.radius_km
        }
    )


@router.post("/search", response_model=PharmacyListResponse)
async def search_pharmacies_by_name(
    request: PharmacyNameSearchRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Search for pharmacies by name near a location.
    
    - **name**: Pharmacy name or brand to search for
    - **latitude**: User's current latitude
    - **longitude**: User's current longitude
    - **limit**: Maximum number of results (default: 10, max: 50)
    """
    results = search_pharmacies(
        name=request.name,
        latitude=request.latitude,
        longitude=request.longitude,
        limit=request.limit
    )
    
    return PharmacyListResponse(
        total=len(results),
        pharmacies=[PharmacyResponse(**p) for p in results],
        search_location={
            "latitude": request.latitude,
            "longitude": request.longitude,
            "search_query": request.name
        }
    )


@router.get("/24x7", response_model=PharmacyListResponse)
async def find_24x7_pharmacies(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=15.0, ge=1, le=50),
    limit: int = Query(default=10, ge=1, le=50),
    current_user: User = Depends(get_current_user)
):
    """
    Find 24x7 pharmacies near user's location.
    Useful for emergency medicine needs.
    
    - **latitude**: User's current latitude
    - **longitude**: User's current longitude
    - **radius_km**: Search radius in kilometers (default: 15km, max: 50km)
    - **limit**: Maximum number of results (default: 10, max: 50)
    """
    pharmacies = get_24x7_pharmacies(
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km,
        limit=limit
    )
    
    return PharmacyListResponse(
        total=len(pharmacies),
        pharmacies=[PharmacyResponse(**p) for p in pharmacies],
        search_location={
            "latitude": latitude,
            "longitude": longitude,
            "radius_km": radius_km,
            "filter": "24x7"
        }
    )


@router.get("/quick-find", response_model=PharmacyListResponse)
async def quick_find_pharmacies(
    lat: float = Query(..., ge=-90, le=90, description="Latitude"),
    lon: float = Query(..., ge=-180, le=180, description="Longitude"),
    radius: float = Query(default=5.0, ge=1, le=20, description="Search radius in km"),
    current_user: User = Depends(get_current_user)
):
    """
    Quick pharmacy finder with simplified parameters.
    Returns the 10 nearest pharmacies within the specified radius.
    
    - **lat**: Latitude
    - **lon**: Longitude  
    - **radius**: Search radius in km (default: 5km)
    """
    pharmacies = get_nearby_pharmacies(
        latitude=lat,
        longitude=lon,
        radius_km=radius,
        limit=10
    )
    
    return PharmacyListResponse(
        total=len(pharmacies),
        pharmacies=[PharmacyResponse(**p) for p in pharmacies],
        search_location={
            "latitude": lat,
            "longitude": lon,
            "radius_km": radius
        }
    )
