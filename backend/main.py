import os
import shutil
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated
from uuid import uuid4

import psycopg
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints

import coco
import db
import seed
import video

DATA_DIR = Path(os.environ["DATA_DIR"])
MAX_UPLOAD_MB = 200


@asynccontextmanager
async def lifespan(app):
    # Runs once at startup, before the first request.
    db.create_tables()
    seed.load_demo(DATA_DIR)
    yield


app = FastAPI(title="Frame-accurate annotator", lifespan=lifespan)


def find_video(video_id):
    found = db.get_video(video_id)
    if found is None:
        raise HTTPException(404, f"There is no video with id {video_id}.")
    return found


# FastAPI answers with a list of details. This makes it one sentence, like every other error here.
@app.exception_handler(RequestValidationError)
def handle_invalid_request(request, error):
    problem = error.errors()[0]
    field = problem["loc"][-1]
    if problem["type"] == "json_invalid":
        message = "The request body is not valid JSON."
    elif problem["type"] == "missing":
        message = f"'{field}' is missing."
    else:
        message = f"'{field}' is not valid. {problem['msg']}."
    return JSONResponse({"detail": message}, 422)


# A value the database cannot hold, such as a number that is far too large.
@app.exception_handler(psycopg.DataError)
def handle_bad_value(request, error):
    return JSONResponse({"detail": "One of the values cannot be stored. Check it and try again."}, 422)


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

    if file.size == 0:
        raise HTTPException(400, "The file is empty. Choose another file.")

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


Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Position = Annotated[float, Field(ge=0, allow_inf_nan=False)]
Size = Annotated[float, Field(gt=0, allow_inf_nan=False)]


class NewBox(BaseModel):
    frame_index: int
    label: Label
    x: Position
    y: Position
    w: Size
    h: Size


class BoxId(BaseModel):
    id: int | None = None


class BoxChanges(BoxId):
    version: int | None = None
    # These have no None in their type, so a field can be left out but not cleared.
    frame_index: int = None
    label: Label = None
    x: Position = None
    y: Position = None
    w: Size = None
    h: Size = None


def check_inside_picture(video, box):
    if box["x"] + box["w"] > video["width"] or box["y"] + box["h"] > video["height"]:
        raise HTTPException(
            422, f"The box goes outside the picture, which is {video['width']} x {video['height']} pixels."
        )


def missing_frame(video, frame_index):
    last = video["frame_count"] - 1
    return HTTPException(422, f"Frame {frame_index} does not exist. This video has frames 0 to {last}.")


def find_box(video_id, box_id):
    if box_id is None:
        raise HTTPException(422, "Say which box: send its id in the body, or add ?box_id= to the address.")
    box = db.get_box(video_id, box_id)
    if box is None:
        raise HTTPException(404, f"Video {video_id} has no box with id {box_id}.")
    return box


@app.get("/videos/{video_id}/boxes")
def list_boxes(video_id: int, frame: int | None = None):
    find_video(video_id)
    return db.list_boxes(video_id, frame)


@app.post("/videos/{video_id}/boxes", status_code=201)
def add_box(video_id: int, box: NewBox):
    video = find_video(video_id)
    check_inside_picture(video, box.model_dump())
    try:
        return db.add_box(video_id, box.model_dump())
    except psycopg.errors.ForeignKeyViolation:
        raise missing_frame(video, box.frame_index)


# The brief does not say where the box id goes, so all three places work:
# in the path, in ?box_id=, or as "id" in the body.
@app.patch("/videos/{video_id}/boxes/{box_id}")
@app.patch("/videos/{video_id}/boxes")
def change_box(video_id: int, changes: BoxChanges, box_id: int | None = None):
    video = find_video(video_id)
    current = find_box(video_id, box_id if box_id is not None else changes.id)
    new_values = changes.model_dump(exclude_unset=True, exclude={"id", "version"})
    changed = {**current, **new_values}
    check_inside_picture(video, changed)

    saved = None
    if changes.version in (None, current["version"]):
        try:
            saved = db.update_box(changed)
        except psycopg.errors.ForeignKeyViolation:
            raise missing_frame(video, changed["frame_index"])
    if saved is None:
        latest = find_box(video_id, current["id"])
        message = "Someone else changed this box first. Their version is in 'current'."
        return JSONResponse({"detail": message, "current": latest}, 409)
    return saved


@app.delete("/videos/{video_id}/boxes/{box_id}", status_code=204)
@app.delete("/videos/{video_id}/boxes", status_code=204)
def delete_box(video_id: int, box_id: int | None = None, body: BoxId = BoxId()):
    find_video(video_id)
    box = find_box(video_id, box_id if box_id is not None else body.id)
    db.delete_box(video_id, box["id"])


@app.get("/videos/{video_id}/export")
def export_coco(video_id: int):
    video = find_video(video_id)
    content = coco.build_coco(video, db.list_boxes(video_id), db.get_frame_times(video_id))
    # attachment makes the browser download the file instead of showing it.
    file_name = f"video_{video_id}_coco.json"
    return JSONResponse(content, headers={"Content-Disposition": f'attachment; filename="{file_name}"'})


@app.get("/selfcheck", include_in_schema=False)
def selfcheck_page():
    return FileResponse("static/index.html")


# Must stay last: "/" matches every address the routes above did not.
app.mount("/", StaticFiles(directory="static", html=True))
