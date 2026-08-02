from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from .database import engine, Base
from .routes.auth_routes import router as auth_router
from .routes.symptom_routes import router as symptom_router
from .routes.chat_routes import router as chat_router
from .routes.hospital_routes import router as hospital_router
from .routes.medicine_routes import router as medicine_router
from .routes.pharmacy_routes import router as pharmacy_router
from .routes.emergency_realtime_routes import router as emergency_router
# from .routes.image_routes import router as image_router  # Temporarily disabled due to opencv-headless issue
import traceback

# ─── Create Database Tables ────────────────────────────────
Base.metadata.create_all(bind=engine)

# ─── App Configuration ─────────────────────────────────────
app = FastAPI(
    title="SymptoCare API",
    description="AI-Powered Symptom Analysis & Medical Guidance Platform",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# ─── GZip Compression Middleware ───────────────────────────
app.add_middleware(GZipMiddleware, minimum_size=1000)

# ─── CORS Middleware ────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:3002",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=3600,
)
# ─── Global Exception Handler ──────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle all exceptions and return detailed error information."""
    print(f"ERROR: {type(exc).__name__}: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={
            "detail": str(exc),
            "error_type": type(exc).__name__,
        }
    )
# ─── Register Routers ──────────────────────────────────────
app.include_router(auth_router)
app.include_router(symptom_router)
app.include_router(chat_router)
app.include_router(hospital_router)
app.include_router(medicine_router)
app.include_router(pharmacy_router)
app.include_router(emergency_router)
# app.include_router(image_router)  # Temporarily disabled due to opencv-headless issue


# ─── Health Check ───────────────────────────────────────────
@app.get("/", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "service": "SymptoCare API",
        "version": "1.0.0",
    }


@app.get("/api/health", tags=["Health"])
async def api_health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        log_level="info",
        access_log=False,
        workers=1,
    )
