from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings
from app.core.database import init_db, SessionLocal
from app.core.logging import setup_logging, logger
from app.api.v1.router import api_router
from app.repositories.screening_repo import ScreeningRepository

setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing database schema...")
    try:
        init_db()
        db = SessionLocal()
        try:
            repo = ScreeningRepository(db)
            repo.get_or_create_default_config()
        finally:
            db.close()
        logger.info("Database initialized successfully.")
    except Exception as e:
        logger.warning(f"Database initialization deferred (database not ready or offline): {e}")
    yield
    logger.info("Application shutting down.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Automatic Technical Discovery Engine for Indian Stocks (NIFTY 500)",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware for React Vite Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows local dev from Vite http://localhost:5173
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Central exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.url}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred.", "error": str(exc)}
    )

# Include API v1 router
app.include_router(api_router, prefix=settings.API_V1_STR)

from app.fundamental.api.router import router as fundamental_router
app.include_router(fundamental_router, prefix="/api/v1/fundamental", tags=["Fundamental Analysis"])

from app.news.api.router import router as news_router
app.include_router(news_router, prefix="/api/v1/news", tags=["News & Market Intelligence"])

from app.ownership.api.router import router as ownership_router
app.include_router(ownership_router, prefix="/api/v1/ownership", tags=["Institutional Ownership & Money Flow"])

from app.combined.api.router import router as combined_router
app.include_router(combined_router, prefix="/api/v1/combined", tags=["Combined AI Filtering & Opportunity Engine"])




@app.get("/health")
def health_check():
    return {
        "status": "UP",
        "service": settings.PROJECT_NAME,
        "api_prefix": settings.API_V1_STR
    }
