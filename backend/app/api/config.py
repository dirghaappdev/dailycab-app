from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.database import get_db
from app.db.models import BackendConfig, User
from app.schemas.schemas import AppSplashConfigOut, BackendConfigOut, BackendConfigUpdateRequest

router = APIRouter(prefix="/config", tags=["Backend Rules & Config"])

DEFAULT_REJECTION_REASONS = [
    "Passenger Not Reachable",
    "Duplicate Booking",
    "Travel Plan Cancelled",
    "Seats / Cab Unavailable",
    "Pickup Point Out of Route",
    "Other",
]


@router.get("/app-config", response_model=AppSplashConfigOut)
def get_app_splash_config(
    version_code: Optional[int] = Query(default=None, ge=1, description="Client integer versionCode (e.g. 30)"),
    platform: str = Query(default="android", description="Client platform: android | ios | web"),
    db: Session = Depends(get_db),
):
    """Public Config API called on splash screen to evaluate integer version_code soft/force updates."""
    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    if not cfg:
        raise HTTPException(status_code=500, detail="Backend config missing")

    target_code = int(cfg.version_code or 30)
    policy = (cfg.update_policy or "none").strip().lower()
    plat = (platform or "android").strip().lower() or "android"
    android_url = (cfg.android_store_url or cfg.update_url or "https://play.google.com/store/apps/details?id=in.co.dailycab").strip()
    ios_url = (cfg.ios_store_url or cfg.update_url or "https://apps.apple.com/app/dailycab").strip()
    store_url = ios_url if plat == "ios" else android_url

    update_type = "none"
    if version_code is not None and policy in ("soft", "force") and int(version_code) <= target_code:
        update_type = policy

    return AppSplashConfigOut(
        ok=True,
        client_version_code=version_code,
        version_code=target_code,
        platform=plat,
        update_policy=policy,
        update_type=update_type,
        soft_update=(update_type == "soft"),
        force_update=(update_type == "force"),
        update_message=cfg.update_message or "You need to update the DailyCab application to the latest version.",
        android_store_url=android_url,
        ios_store_url=ios_url,
        store_url=store_url,
        update_url=store_url,
        rejection_reasons=cfg.rejection_reasons or DEFAULT_REJECTION_REASONS,
        booking_rules=cfg.booking_rules or [],
        parcel_rules=cfg.parcel_rules or [],
        route_points=cfg.route_points or {},
    )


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
    current_user: User = Depends(require_role("admin", "superadmin")),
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
    if payload.rejection_reasons is not None:
        cleaned_reasons = [r.strip() for r in payload.rejection_reasons if r and r.strip()]
        if not cleaned_reasons:
            raise HTTPException(status_code=400, detail="At least one rejection reason is required.")
        cfg.rejection_reasons = cleaned_reasons

    version_fields_sent = any(
        val is not None
        for val in (
            payload.version_code,
            payload.update_policy,
            payload.update_message,
            payload.android_store_url,
            payload.ios_store_url,
            payload.update_url,
        )
    )
    if version_fields_sent:
        if current_user.role != "superadmin":
            raise HTTPException(status_code=403, detail="Only Super Admin can configure app version code & update policy.")
        if payload.version_code is not None:
            cfg.version_code = int(payload.version_code)
        if payload.update_policy is not None:
            cfg.update_policy = payload.update_policy.strip().lower()
        if payload.update_message is not None:
            cfg.update_message = payload.update_message.strip()
        if payload.android_store_url is not None:
            cfg.android_store_url = payload.android_store_url.strip()
            cfg.update_url = cfg.android_store_url
        if payload.ios_store_url is not None:
            cfg.ios_store_url = payload.ios_store_url.strip()
        if payload.update_url is not None:
            cfg.update_url = payload.update_url.strip()

    db.commit()
    db.refresh(cfg)
    return BackendConfigOut.model_validate(cfg, from_attributes=True)
