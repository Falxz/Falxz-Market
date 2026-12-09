from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from .database import engine

app = FastAPI(
    title="FALXZ MARKET API",
    description="Backend resmi FALXZ MARKET",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "success": True,
        "project": "FALXZ MARKET",
        "message": "API is running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "falxz-market-api"
    }


@app.get("/health/database")
def database_health():
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("SELECT current_database(), current_user")
            ).one()

        return {
            "status": "connected",
            "database": result[0],
            "user": result[1]
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )

from .auth import router as auth_router
app.include_router(auth_router)
