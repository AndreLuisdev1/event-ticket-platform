from contextlib import asynccontextmanager
import asyncio
import os
import re

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from error_logging import log_failure, log_http_error, log_unhandled_error
from migrate import apply_migrations

from auth.auth import SECRET_KEY
from db import close_db, fetch_one, init_db
from scr.routes.auth import router as auth_router
from scr.routes.events import router as events_router
from scr.routes.seats import router as seats_router
from scr.routes.simulated_orders import router as simulated_orders_router
from scr.routes.tickets import router as tickets_router
from scr.routes.tmdb import router as tmdb_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not SECRET_KEY or len(SECRET_KEY.encode()) < 32 or SECRET_KEY == "replace-with-a-long-random-secret":
        raise RuntimeError("JWT_SECRET_KEY precisa ser um segredo aleatório de pelo menos 32 bytes")
    await init_db()
    try:
        await apply_migrations()
        yield
    finally:
        await close_db()


app = FastAPI(
    title="Cine.Pass",
    description="API para Plataforma de Eventos e Ingressos",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_exception_handler(HTTPException, log_http_error)
app.middleware("http")(log_unhandled_error)

origins = [origin.strip() for origin in os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
).split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(events_router)
app.include_router(seats_router)
app.include_router(tickets_router)
app.include_router(simulated_orders_router)
app.include_router(tmdb_router)


@app.get("/")
async def root() -> dict[str, str]:
    return {"message": "Cine.Pass API"}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready")
async def ready(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    try:
        await asyncio.wait_for(fetch_one("SELECT 1 AS ok"), timeout=3)
    except Exception as error:
        log_failure(request, error, 503)
        return JSONResponse({"status": "unavailable"}, status_code=503, headers={"Cache-Control": "no-store"})
    revision = os.getenv("RENDER_GIT_COMMIT", "")
    return {"status": "ok", "revision": revision if re.fullmatch(r"[0-9a-f]{40}", revision) else None}
