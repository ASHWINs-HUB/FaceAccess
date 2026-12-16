import os
import secrets
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from services.engine import Engine, VERSION, cosine


@asynccontextmanager
async def lifespan(app):
    if os.getenv("RESEARCH_ONLY") != "yes" or len(os.getenv("AI_TOKEN", "")) < 32:
        raise RuntimeError("Set research acknowledgement and internal service token")
    app.state.engine = Engine(Path(os.getenv("MODEL_DIR", "models")))
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def authenticate(request: Request, call_next):
    token = os.getenv("AI_TOKEN", "")
    auth = request.headers.get("authorization", "")
    if len(token) < 32 or not secrets.compare_digest(auth.encode(), ("Bearer " + token).encode()):
        return JSONResponse({}, 401)
    length = request.headers.get("content-length", "")
    limit = 32 * 1024**2 if request.url.path in ("/extract", "/motion") else 2 * 1024**2
    if not length.isdecimal() or len(length) > 9 or int(length) > limit:
        return JSONResponse({}, 413)
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def invalid(request, error):
    return JSONResponse({}, 422)


@app.post("/extract")
async def extract(request: Request):
    if request.headers.get("content-type") != "image/jpeg":
        raise HTTPException(415)
    try:
        vectors = await run_in_threadpool(app.state.engine.extract, await request.body())
        return {"version": VERSION, "vectors": vectors}
    except (ValueError, cv2.error):
        raise HTTPException(422) from None


class Comparison(BaseModel):
    version: str
    probe: list[float] = Field(min_length=512, max_length=512)
    candidates: list[list[float]] = Field(min_length=1, max_length=64)


@app.post("/match")
def match(batch: Comparison):
    if batch.version != VERSION:
        raise HTTPException(409)
    try:
        return {"scores": [cosine(batch.probe, row) for row in batch.candidates]}
    except (ValueError, OverflowError):
        raise HTTPException(422) from None


class Sequence(BaseModel):
    frames: list[bytes] = Field(min_length=3, max_length=3)
    direction: str
    minimum: float


@app.post("/motion")
def motion(sequence: Sequence):
    from base64 import b64decode
    from services.engine import check_motion
    try:
        frames = [b64decode(data, validate=True) for data in sequence.frames]
        if any(len(frame) > 3 * 1024**2 for frame in frames):
            raise ValueError()
        probe = check_motion(app.state.engine, frames, sequence.direction, sequence.minimum)
        return {"version": VERSION, "vectors": [probe]}
    except (ValueError, cv2.error):
        raise HTTPException(422) from None
