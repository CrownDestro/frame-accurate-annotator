import psycopg
from fastapi import FastAPI
from fastapi.responses import JSONResponse

import db

app = FastAPI(title="Frame-accurate annotator")


@app.get("/health")
def health():
    try:
        db.check_connection()
    except psycopg.Error:
        return JSONResponse({"status": "error", "database": "not reachable"}, 503)
    return {"status": "ok", "database": "ok"}
