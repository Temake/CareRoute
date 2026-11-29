from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS, DATA_LABELS
from .db import init_db
from .routers import analytics, facilities

@asynccontextmanager
async def lifespan(_):
    init_db()
    yield


app = FastAPI(title="CareRoute API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(analytics.router)
app.include_router(facilities.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "labels": DATA_LABELS}
