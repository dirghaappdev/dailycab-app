from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.database import get_db
from app.db.models import BackendConfig, User
from app.schemas.schemas import BackendConfigOut, BackendConfigUpdateRequest

router = APIRouter(prefix="/config", tags=["Backend Rules & Config"])


@router.get("/rules", response_model=BackendConfigOut)
def get_backend_rules(db: Session = Depends(get_db)):
    """Publicly readable backend-controlled rules & parcel pricing matrix for booking confirmations."""
    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    if not cfg:
        raise HTTPException(status_code=500, detail="Backend config missing")
    return BackendConfigOut.model_validate(cfg, from_attributes=True)


@router.put("/rules", response_model=BackendConfigOut)
def update_backend_rules(
    payload: BackendConfigUpdateRequest,
    _: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    if not cfg:
        raise HTTPException(status_code=500, detail="Backend config missing")

    cfg.booking_rules = payload.booking_rules
    cfg.parcel_rules = payload.parcel_rules
    cfg.parcel_weights = payload.parcel_weights
    if payload.alternative_travel_baseline_per_trip is not None:
        cfg.alternative_travel_baseline_per_trip = payload.alternative_travel_baseline_per_trip
    if payload.route_points is not None:
        cfg.route_points = payload.route_points

    db.commit()
    db.refresh(cfg)
    return BackendConfigOut.model_validate(cfg, from_attributes=True)
