import asyncio
import concurrent.futures
import io
import logging
import os
import secrets
import tempfile
import time
import zipfile
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

import engine

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
jobs = {}
pool = concurrent.futures.ThreadPoolExecutor(max_workers=2)
MAX = 240 * 1024**2


def release(key):
    job = jobs.pop(key, None)
    if job:
        job["cancel"] = True
        if job["status"] == "upload":
            job["tmp"].close()


async def cleanup():
    while True:
        await asyncio.sleep(30)
        for key, item in list(jobs.items()):
            if time.monotonic() - item["touch"] > 600:
                release(key)


@asynccontextmanager
async def lifespan(app):
    timer = asyncio.create_task(cleanup())
    yield
    timer.cancel()
    for key in list(jobs):
        release(key)


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def private(req: Request, next_handler):
    if (
        req.url.path.startswith("/api/")
        and req.headers.get("sec-fetch-site") == "cross-site"
        and req.method != "GET"
    ):
        return Response(status_code=403)
    res = await next_handler(req)
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["Referrer-Policy"] = "no-referrer"
    if req.url.path.startswith("/api/"):
        res.headers["Cache-Control"] = "no-store"
    return res


@app.get("/api/health")
def health():
    return {
        "voice": (engine.ROOT / "voice.onnx").is_file(),
        "az": (engine.ROOT / "az" / "ready").exists(),
    }


@app.post("/api/profile")
def enroll(audio: UploadFile):
    if not audio.size or audio.size > 20 * 1024**2:
        raise HTTPException(400, "Səs nümunəsi 20 MB-dan böyük ola bilməz.")
    try:
        return engine.profile(engine.decode(audio.file, 120))
    except engine.Notice as err:
        raise HTTPException(422, str(err))


def get(key):
    if key not in jobs:
        raise HTTPException(404, "Emal müddəti bitib. Yenidən cəhd edin.")
    job = jobs[key]
    job["touch"] = time.monotonic()
    return job


@app.post("/api/jobs")
async def create():
    if len(jobs) >= 12:
        raise HTTPException(429, "Emal növbəsi doludur. Bir az sonra cəhd edin.")
    key = secrets.token_urlsafe(24)
    jobs[key] = {
        "status": "upload",
        "tmp": tempfile.TemporaryFile(),  # noqa: SIM115 - shared across requests, closed in run or release
        "touch": time.monotonic(),
        "progress": 0,
        "segments": [],
    }
    return {"id": key}


@app.put("/api/jobs/{key}")
async def put(key: str, request: Request, offset: int):
    job = get(key)
    if job["status"] != "upload" or job.get("writing") or offset != job["tmp"].tell():
        raise HTTPException(409, "Yükləmə ardıcıllığı pozuldu.")
    job["writing"] = True
    try:
        async for block in request.stream():
            if job["tmp"].tell() + len(block) > MAX:
                raise HTTPException(413, "Fayl 240 MB-dan böyükdür.")
            job["tmp"].write(block)
    finally:
        job["writing"] = False
    return {"ok": True}


def run(job, params):
    try:
        with job.pop("tmp") as file:
            audio = engine.decode(file)
        engine.analyze(audio, job, params)
    except engine.Notice as err:
        job.update(status="error", error=str(err))
    except Exception:
        logging.getLogger(__name__).exception("Audio processing failed")
        job.update(
            status="error",
            error="Səsin emalı alınmadı. Faylı və modelin quraşdırılmasını yoxlayın.",
        )


@app.post("/api/jobs/{key}")
async def process(key: str, params: dict):
    job = get(key)
    if job["status"] != "upload" or job.get("writing"):
        raise HTTPException(409, "Yazı artıq emal olunur.")
    if not (engine.ROOT / "az" / "ready").exists():
        raise HTTPException(503, "Transkripsiya modeli hələ hazır deyil.")
    job["status"] = "queued"
    pool.submit(run, job, params)
    return {"ok": True}


@app.get("/api/jobs/{key}")
async def check(key: str, after: int = 0):
    job = get(key)
    data = {
        k: job[k]
        for k in ["status", "progress", "duration", "error", "centers"]
        if k in job
    }
    data["segments"] = job["segments"][max(after, 0) :]
    return data


@app.delete("/api/jobs/{key}")
async def forget(key: str):
    release(key)
    return {"ok": True}


@app.get("/seda.zip")
def source():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in [
            "server.py",
            "engine.py",
            "setup_models.py",
            "requirements.txt",
            "README.md",
            "package.json",
            "package-lock.json",
            "prepare-browser.mjs",
            "vite.config.js",
            "index.html",
            "Dockerfile",
            ".dockerignore",
            "src",
            "public",
        ]:
            path = Path(name)
            for f in path.rglob("*") if path.is_dir() else [path]:
                if f.is_file() and not f.is_symlink() and "runtime" not in f.parts:
                    archive.write(f, "Seda/" + str(f))
    return Response(
        buf.getvalue(),
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="Seda.zip"'},
    )


app.mount("/", StaticFiles(directory="dist", html=True), name="client")
