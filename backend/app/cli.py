"""CLI helpers for DailyCab backend (e.g. bootstrapping the single Super Admin)."""

import argparse
from app.core.config import settings
from app.core.security import get_password_hash
from app.db.database import Base, SessionLocal, engine
from app.db.models import User


def create_superadmin() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.role == "superadmin").first()
        if existing:
            print(f"Super Admin already exists: {existing.name} ({existing.phone} / {existing.email})")
            return

        superadmin = User(
            id="usr_superadmin_1",
            role="superadmin",
            name=settings.SUPERADMIN_NAME,
            phone=settings.SUPERADMIN_PHONE,
            email=settings.SUPERADMIN_EMAIL.strip().lower(),
            password_hash=get_password_hash(settings.SUPERADMIN_PASSWORD),
            city=settings.SUPERADMIN_CITY,
            is_active=True,
        )
        db.add(superadmin)
        db.commit()
        print(f"Created single Super Admin: {superadmin.name} ({superadmin.phone} / {superadmin.email})")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="DailyCab Admin CLI")
    parser.add_argument("command", choices=["create-superadmin"], help="CLI action to run")
    args = parser.parse_args()
    if args.command == "create-superadmin":
        create_superadmin()
