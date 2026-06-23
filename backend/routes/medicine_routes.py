from fastapi import APIRouter, Depends
from typing import List

from ..auth import get_current_user
from ..models import User
from ..schemas import MedicationSafetyRequest, MedicationSafetyResponse, MedicationWarning
from ..medicine_db import get_medication_warnings


router = APIRouter(prefix="/api/medications", tags=["Medications"])


@router.post("/check", response_model=MedicationSafetyResponse)
def check_medication_safety(
    payload: MedicationSafetyRequest,
    current_user: User = Depends(get_current_user),
):
    warnings_raw = get_medication_warnings(payload.medicines, payload.conditions)
    warnings: List[MedicationWarning] = [MedicationWarning(**w) for w in warnings_raw]

    warned_meds = {w.medicine.strip().lower() for w in warnings}
    safe = [m for m in payload.medicines if m.strip().lower() not in warned_meds]

    return MedicationSafetyResponse(warnings=warnings, safe=safe)
