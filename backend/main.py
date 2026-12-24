import os
import shutil
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

import psycopg
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

import db
import video

DATA_DIR = Path(os.environ["DATA_DIR"])
MAX_UPLOAD_MB = 200


@asynccontextmanager
async def lifespan(app):
    # Runs once at startup, before the first request.
    db.create_tables()
    yield


app = FastAPI(title="Frame-accurate annotator", lifespan=lifespan)


def find_video(video_id):
    found = db.get_video(video_id)
    if found is None:
        raise HTTPException(404, f"There is no video with id {video_id}.")
    return found


@app.get("/health")
def health():
    try:
        db.check_connection()
    except psycopg.Error:
        return JSONResponse({"status": "error", "database": "not reachable"}, 503)
    return {"status": "ok", "database": "ok"}


@app.post("/videos", status_code=201)
def upload_video(file: UploadFile):
    if file.size > MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, f"The file is larger than {MAX_UPLOAD_MB} MB. Upload a shorter clip.")

    # Our own file names: the uploaded name could clash or contain a path.
    file_id = uuid4().hex
    original = DATA_DIR / f"{file_id}.upload"
    web_copy = DATA_DIR / f"{file_id}.mp4"
    try:
        with original.open("wb") as saved:
            shutil.copyfileobj(file.file, saved)
        width, height, times = video.prepare(str(original), str(web_copy))
        video_id = db.add_video(file.filename, str(web_copy), width, height, times)
    except Exception as error:
        web_copy.unlink(missing_ok=True)
        if isinstance(error, video.VideoError):
            raise HTTPException(400, str(error))
        raise
    finally:
        original.unlink(missing_ok=True)
    return {"id": video_id, "frame_count": len(times)}


@app.get("/videos")
def list_videos():
    return db.list_videos()


@app.get("/videos/{video_id}")
def get_video(video_id: int):
    found = find_video(video_id)
    del found["file_path"]
    return {**found, "frame_times": db.get_frame_times(video_id)}


@app.get("/videos/{video_id}/file")
def get_video_file(video_id: int):
    # FileResponse answers Range requests, which the browser needs in order to seek.
    return FileResponse(find_video(video_id)["file_path"], media_type="video/mp4")


@app.get("/selfcheck", include_in_schema=False)
def selfcheck_page():
    return FileResponse("static/index.html")


# Must stay last: "/" matches every address the routes above did not.
app.mount("/", StaticFiles(directory="static", html=True))
