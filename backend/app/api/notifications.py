from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing import Optional

from app.api.deps import get_current_user, require_role
from app.db.database import get_db
from app.db.models import DevicePushToken, Notification, User

router = APIRouter(prefix="/notifications", tags=["Push Notifications"])


class RegisterPushTokenRequest(BaseModel):
    token: str = Field(min_length=10, max_length=1024)
    platform: str = Field(default="android", pattern="^(android|ios|expo|web)$")
    provider: str = Field(default="fcm", pattern="^(fcm|expo|webpush)$")
    device_label: str = Field(default="", max_length=120)


class MarkNotificationsReadRequest(BaseModel):
    notification_id: Optional[str] = None


class SendOfferNotificationRequest(BaseModel):
    target_user_id: Optional[str] = None
    title: str = Field(min_length=1, max_length=180)
    body: str = Field(min_length=1, max_length=600)
    promo_code: Optional[str] = Field(default=None, max_length=40)
    target_tab: str = Field(default="search", pattern="^(search|parcel)$")


@router.post("/register-token")
def register_push_token(
    payload: RegisterPushTokenRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Register or refresh an FCM/Expo mobile push token for the signed-in user."""
    token_clean = payload.token.strip()
    provider = "expo" if token_clean.startswith(("ExponentPushToken[", "ExpoPushToken[")) else payload.provider
    existing = (
        db.query(DevicePushToken)
        .filter(DevicePushToken.user_id == current_user.id, DevicePushToken.token == token_clean)
        .first()
    )
    if existing:
        existing.platform = payload.platform
        existing.provider = provider
        if payload.device_label.strip():
            existing.device_label = payload.device_label.strip()
        existing.is_active = True
    else:
        db.add(
            DevicePushToken(
                user_id=current_user.id,
                token=token_clean,
                platform=payload.platform,
                provider=provider,
                device_label=payload.device_label.strip(),
                is_active=True,
            )
        )
    db.commit()
    return {"ok": True, "platform": payload.platform, "provider": provider}


@router.delete("/register-token")
def unregister_push_token(
    token: str = Query(..., min_length=10),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Deactivate a push token on logout or uninstall."""
    db.query(DevicePushToken).filter(
        DevicePushToken.user_id == current_user.id,
        DevicePushToken.token == token.strip(),
    ).update({"is_active": False})
    db.commit()
    return {"ok": True}


@router.get("")
def list_notifications(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return unread count, recent notifications, and registered mobile device metadata."""
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .count()
    )
    items = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    devices = (
        db.query(DevicePushToken)
        .filter(DevicePushToken.user_id == current_user.id, DevicePushToken.is_active == True)  # noqa: E712
        .all()
    )
    return {
        "ok": True,
        "unreadCount": unread_count,
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "body": n.body,
                "eventType": n.event_type,
                "referenceId": n.reference_id,
                "data": n.data,
                "isRead": n.is_read,
                "pushStatus": n.push_status,
                "createdAt": n.created_at.isoformat() if n.created_at else None,
            }
            for n in items
        ],
        "devices": [
            {
                "id": d.id,
                "platform": d.platform,
                "provider": d.provider,
                "deviceLabel": d.device_label,
                "updatedAt": d.updated_at.isoformat() if d.updated_at else None,
            }
            for d in devices
        ],
    }


@router.post("/mark-read")
def mark_notifications_read(
    payload: MarkNotificationsReadRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Notification).filter(Notification.user_id == current_user.id)
    if payload.notification_id:
        q = q.filter(Notification.id == payload.notification_id)
    else:
        q = q.filter(Notification.is_read == False)  # noqa: E712
    q.update({"is_read": True})
    db.commit()
    return {"ok": True}


@router.post("/send-offer")
def send_offer_notification(
    payload: SendOfferNotificationRequest,
    _: User = Depends(require_role("admin", "superadmin")),
    db: Session = Depends(get_db),
):
    """Send an offer notification to a specific user or all active passengers."""
    promo_clean = (payload.promo_code or "").strip() or None
    data = {
        "targetTab": payload.target_tab,
        "promoCode": promo_clean or "",
        "source": "admin_offer",
    }

    if payload.target_user_id and payload.target_user_id.strip():
        target = db.query(User).filter(User.id == payload.target_user_id.strip(), User.is_active == True).first()  # noqa: E712
        if not target:
            raise HTTPException(status_code=404, detail="Target user not found")
        recipients = [target]
    else:
        recipients = db.query(User).filter(User.role == "passenger", User.is_active == True).all()  # noqa: E712

    for u in recipients:
        db.add(
            Notification(
                user_id=u.id,
                title=payload.title.strip(),
                body=payload.body.strip(),
                event_type="offer_promo",
                reference_id=promo_clean,
                data=data,
                is_read=False,
                push_status="pending",
            )
        )
    db.commit()
    return {"ok": True, "count": len(recipients)}
