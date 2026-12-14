from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analytics, auth, bookings, config, notifications, parcels, rides, users
from app.core.config import settings
from app.db.database import Base, SessionLocal, engine
from app.db.seed import seed_database


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(users.router, prefix=settings.API_V1_PREFIX)
app.include_router(rides.router, prefix=settings.API_V1_PREFIX)
app.include_router(bookings.router, prefix=settings.API_V1_PREFIX)
app.include_router(parcels.router, prefix=settings.API_V1_PREFIX)
app.include_router(config.router, prefix=settings.API_V1_PREFIX)
app.include_router(analytics.router, prefix=settings.API_V1_PREFIX)
app.include_router(notifications.router, prefix=settings.API_V1_PREFIX)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.APP_VERSION,
        "build": settings.BUILD_NUMBER,
    }


@app.get(f"{settings.API_V1_PREFIX}/policies/{{slug}}")
def get_policy(slug: str):
    policies = {
        "privacy": {
            "slug": "privacy",
            "title": "Privacy Policy",
            "url": "https://dailycab.co.in/policies/privacy",
            "content": [
                "DailyCab collects your name, mobile number, email, and pickup/drop locations solely to coordinate cab rides, parcel transit, and partner vendor dispatch.",
                "Your contact details are shared only with the assigned DailyCab dispatch admin, helper, or verified partner vendor fulfilling your trip.",
                "You may edit or permanently delete your profile anytime from Settings > Delete Profile.",
            ],
        },
        "about": {
            "slug": "about",
            "title": "About DailyCab",
            "url": "https://dailycab.co.in/policies/about",
            "content": [
                "DailyCab connects daily commuters, families, and parcel senders across Shrirampur, Sangamner, Rahuri, Ahilyanagar, and Pune.",
                "Our unified platform seamlessly connects passengers, dispatch admins, hub helpers, and trusted fleet vendors.",
                "Helpline: +91 9529657004 | Email: support@dailycab.co.in",
            ],
        },
        "terms": {
            "slug": "terms",
            "title": "Terms of Service",
            "url": "https://dailycab.co.in/policies/terms",
            "content": [
                "Seat bookings and parcel requests are subject to admin verification and scheduled vehicle availability.",
                "During high-demand slots, confirmed overflow bookings may be served by verified DailyCab partner vendors at the agreed fare.",
                "Parcel bookings must comply with prohibited-item guidelines displayed on the parcel confirmation screen.",
            ],
        },
    }
    return policies.get(slug, policies["about"])
