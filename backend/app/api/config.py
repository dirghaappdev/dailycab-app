import re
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


def _compare_versions(v1: str, v2: str) -> int:
    def _parse(val: str) -> list[int]:
        clean = (val or "0").strip().lstrip("vV")
        parts: list[int] = []
        for seg in clean.split("."):
            match = re.match(r"^(\d+)", seg)
            parts.append(int(match.group(1)) if match else 0)
        return parts

    p1 = _parse(v1)
    p2 = _parse(v2)
    length = max(len(p1), len(p2), 3)
    for i in range(length):
        a = p1[i] if i < len(p1) else 0
        b = p2[i] if i < len(p2) else 0
        if a < b:
            return -1
        if a > b:
            return 1
    return 0


@router.get("/app-config", response_model=AppSplashConfigOut)
def get_app_splash_config(
    version_name: Optional[str] = Query(default=None, description="Client app versionName (e.g. 2.0.0)"),
    platform: str = Query(default="web", description="Client platform: android | ios | web"),
    db: Session = Depends(get_db),
):
    """Public Config API called on splash screen to evaluate soft/force updates and fetch live rules."""
    cfg = db.query(BackendConfig).filter(BackendConfig.id == 1).first()
    if not cfg:
        raise HTTPException(status_code=500, detail="Backend config missing")

    latest = (cfg.latest_version_name or cfg.app_version or "2.0.0").strip()
    min_supported = (cfg.min_supported_version_name or latest).strip()
    policy = (cfg.update_policy or "auto").strip()
    client_clean = (version_name or "").strip() or None

    update_type = "none"
    if client_clean and policy != "none":
        if _compare_versions(client_clean, min_supported) < 0:
            update_type = "force"
        elif _compare_versions(client_clean, latest) < 0:
            update_type = "force" if policy == "force" else "soft"

    return AppSplashConfigOut(
        ok=True,
        client_version_name=client_clean,
        platform=(platform or "web").strip() or "web",
        latest_version_name=latest,
        min_supported_version_name=min_supported,
        update_policy=policy,
        update_type=update_type,
        soft_update=(update_type == "soft"),
        force_update=(update_type == "force"),
        update_message=cfg.update_message or "A new version of DailyCab is available with faster booking and live updates.",
        update_url=cfg.update_url or "https://dailycab.co.in/app.html",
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
            payload.latest_version_name,
            payload.min_supported_version_name,
            payload.update_policy,
            payload.update_message,
            payload.update_url,
        )
    )
    if version_fields_sent:
        if current_user.role != "superadmin":
            raise HTTPException(status_code=403, detail="Only Super Admin can configure app version & update policy.")
        if payload.latest_version_name is not None:
            cfg.latest_version_name = payload.latest_version_name.strip()
            cfg.app_version = cfg.latest_version_name
        if payload.min_supported_version_name is not None:
            cfg.min_supported_version_name = payload.min_supported_version_name.strip()
        if payload.update_policy is not None:
            cfg.update_policy = payload.update_policy.strip()
        if payload.update_message is not None:
            cfg.update_message = payload.update_message.strip()
        if payload.update_url is not None:
            cfg.update_url = payload.update_url.strip()

    db.commit()
    db.refresh(cfg)
    return BackendConfigOut.model_validate(cfg, from_attributes=True)
