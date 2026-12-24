from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI
from fastapi.responses import JSONResponse

import db


@asynccontextmanager
async def lifespan(app):
    # Runs once at startup, before the first request.
    db.create_tables()
    yield


app = FastAPI(title="Frame-accurate annotator", lifespan=lifespan)


@app.get("/health")
def health():
    try:
        db.check_connection()
    except psycopg.Error:
        return JSONResponse({"status": "error", "database": "not reachable"}, 503)
    return {"status": "ok", "database": "ok"}
