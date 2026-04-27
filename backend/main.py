"""
Unbiased AI Decision — FastAPI entry point.

This module wires the application together:
    * App instantiation with metadata for the auto-generated /docs page
    * CORS so the React frontend (typically on :5173) can call the API
    * Mounting of the v1 API router from `api/routes.py`

The application is intentionally small. Domain logic lives in `services/`
so the transport layer (this file + routes) stays trivially testable.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from api.routes import router as api_router

app = FastAPI(
    title="Unbiased AI Decision API",
    description=(
        "Inspect datasets and AI models for hidden unfairness. "
        "Compute fairness metrics and surface actionable mitigation steps."
    ),
    version="0.1.0",
)

# Frontend dev server origins. Tighten this list in production.
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.get("/", tags=["meta"])
def root() -> dict:
    """Lightweight health/identity probe used by uptime checks."""
    return {
        "service": "unbiased-ai-decision",
        "status": "ok",
        "docs": "/docs",
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8081, reload=True)
