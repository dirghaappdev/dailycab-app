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
    platform: str = Query(default="web", description="Client platform: android | ios | web"),
    db: Session = Depends(get_db),
):
    """Public Config API called on splash screen: checks Force Update Code first, then Soft Update Code (Android APK & iOS IPA only)."""
    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    if not cfg:
        raise HTTPException(status_code=500, detail="Backend config missing")

    legacy_policy = (cfg.update_policy or "none").strip().lower()
    soft_enabled = bool(cfg.soft_update_enabled) if cfg.soft_update_enabled is not None else (legacy_policy == "soft")
    soft_code = int(cfg.soft_update_version_code or cfg.version_code or 30)
    force_enabled = bool(cfg.force_update_enabled) if cfg.force_update_enabled is not None else (legacy_policy == "force")
    force_code = int(cfg.force_update_version_code or 25)

    plat = (platform or "web").strip().lower() or "web"
    android_url = (cfg.android_store_url or cfg.update_url or "https://play.google.com/store/apps/details?id=in.co.dailycab").strip()
    ios_url = (cfg.ios_store_url or cfg.update_url or "https://apps.apple.com/app/dailycab").strip()
    store_url = ios_url if plat == "ios" else android_url

    soft_msg = (cfg.soft_update_message or cfg.update_message or "A new update of DailyCab is available. Tap OK to continue.").strip()
    force_msg = (cfg.force_update_message or cfg.update_message or "Please update the DailyCab application from the store to continue.").strip()

    update_type = "none"
    if plat in ("android", "ios") and version_code is not None:
        if force_enabled and int(version_code) <= force_code:
            update_type = "force"
        elif soft_enabled and int(version_code) <= soft_code:
            update_type = "soft"

    return AppSplashConfigOut(
        ok=True,
        client_version_code=version_code,
        version_code=max(soft_code, force_code),
        soft_update_enabled=soft_enabled,
        soft_update_version_code=soft_code,
        force_update_enabled=force_enabled,
        force_update_version_code=force_code,
        platform=plat,
        update_policy="force" if force_enabled else ("soft" if soft_enabled else "none"),
        update_type=update_type,
        soft_update=(update_type == "soft"),
        force_update=(update_type == "force"),
        update_message=force_msg if update_type == "force" else soft_msg,
        soft_update_message=soft_msg,
        force_update_message=force_msg,
        android_store_url=android_url,
        ios_store_url=ios_url,
        store_url=store_url,
        update_url=store_url,
        share_app_title=(cfg.share_app_title or "DailyCab — Daily Cab & Parcel App").strip(),
        share_app_message=(
            cfg.share_app_message
            or "Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!"
        ).strip(),
        share_app_url=(cfg.share_app_url or "https://dailycab.co.in").strip(),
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
            payload.soft_update_enabled,
            payload.soft_update_version_code,
            payload.force_update_enabled,
            payload.force_update_version_code,
            payload.soft_update_message,
            payload.force_update_message,
            payload.version_code,
            payload.update_policy,
            payload.update_message,
            payload.android_store_url,
            payload.ios_store_url,
            payload.update_url,
            payload.share_app_title,
            payload.share_app_message,
            payload.share_app_url,
        )
    )
    if version_fields_sent:
        if current_user.role != "superadmin":
            raise HTTPException(status_code=403, detail="Only Super Admin can configure app version codes, update policy, or share content.")
        if payload.soft_update_enabled is not None:
            cfg.soft_update_enabled = bool(payload.soft_update_enabled)
        if payload.soft_update_version_code is not None:
            cfg.soft_update_version_code = int(payload.soft_update_version_code)
        if payload.force_update_enabled is not None:
            cfg.force_update_enabled = bool(payload.force_update_enabled)
        if payload.force_update_version_code is not None:
            cfg.force_update_version_code = int(payload.force_update_version_code)
        if payload.soft_update_message is not None:
            cfg.soft_update_message = payload.soft_update_message.strip()
        if payload.force_update_message is not None:
            cfg.force_update_message = payload.force_update_message.strip()
        if payload.version_code is not None:
            cfg.version_code = int(payload.version_code)
        else:
            cfg.version_code = max(int(cfg.soft_update_version_code or 30), int(cfg.force_update_version_code or 25))
        if payload.update_policy is not None:
            cfg.update_policy = payload.update_policy.strip().lower()
        else:
            cfg.update_policy = "force" if cfg.force_update_enabled else ("soft" if cfg.soft_update_enabled else "none")
        if payload.update_message is not None:
            cfg.update_message = payload.update_message.strip()
        if payload.android_store_url is not None:
            cfg.android_store_url = payload.android_store_url.strip()
            cfg.update_url = cfg.android_store_url
        if payload.ios_store_url is not None:
            cfg.ios_store_url = payload.ios_store_url.strip()
        if payload.update_url is not None:
            cfg.update_url = payload.update_url.strip()
        if payload.share_app_title is not None:
            cfg.share_app_title = payload.share_app_title.strip() or "DailyCab — Daily Cab & Parcel App"
        if payload.share_app_message is not None:
            cleaned_share = payload.share_app_message.strip()
            if not cleaned_share:
                raise HTTPException(status_code=400, detail="Share app message cannot be empty.")
            cfg.share_app_message = cleaned_share
        if payload.share_app_url is not None:
            cleaned_url = payload.share_app_url.strip()
            if not cleaned_url:
                raise HTTPException(status_code=400, detail="Share app URL cannot be empty.")
            cfg.share_app_url = cleaned_url

    db.commit()
    db.refresh(cfg)
    return BackendConfigOut.model_validate(cfg, from_attributes=True)
