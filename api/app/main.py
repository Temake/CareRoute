from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGIN_REGEX, CORS_ORIGINS, DATA_LABELS, DATABASE_URL
from .db import init_db
from .routers import analytics, facilities, impact, operations, referrals


@asynccontextmanager
async def lifespan(_):
    # Postgres schema is created by the pipeline; skip DDL on serverless cold starts
    if DATABASE_URL.startswith("sqlite"):
        init_db()
    yield


app = FastAPI(title="CareRoute API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_origin_regex=CORS_ORIGIN_REGEX,
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.include_router(analytics.router)
app.include_router(facilities.router)
app.include_router(operations.router)
app.include_router(referrals.router)
app.include_router(impact.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "labels": DATA_LABELS}
