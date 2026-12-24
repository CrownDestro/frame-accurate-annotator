import os
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

SCHEMA_FILE = Path(__file__).parent / "schema.sql"


def connect():
    # Without a timeout, a database that accepts no connections would hang the request.
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=3, row_factory=dict_row)


def check_connection():
    with connect() as conn:
        conn.execute("SELECT 1")


def create_tables():
    with connect() as conn:
        conn.execute(SCHEMA_FILE.read_text())


def add_video(name, file_path, width, height, times):
    # One transaction: a video is never saved without its frames.
    with connect() as conn:
        video_id = conn.execute(
            """INSERT INTO videos (name, file_path, width, height, frame_count)
               VALUES (%s, %s, %s, %s, %s) RETURNING id""",
            (name, file_path, width, height, len(times)),
        ).fetchone()["id"]
        conn.cursor().executemany(
            "INSERT INTO frames (video_id, frame_index, time_s) VALUES (%s, %s, %s)",
            [(video_id, index, time) for index, time in enumerate(times)],
        )
    return video_id


def list_videos():
    with connect() as conn:
        return conn.execute(
            "SELECT id, name, width, height, frame_count FROM videos ORDER BY id"
        ).fetchall()


def get_video(video_id):
    """Return the video, or None if there is no such id."""
    with connect() as conn:
        return conn.execute("SELECT * FROM videos WHERE id = %s", (video_id,)).fetchone()


def get_frame_times(video_id):
    with connect() as conn:
        rows = conn.execute(
            "SELECT time_s FROM frames WHERE video_id = %s ORDER BY frame_index", (video_id,)
        ).fetchall()
    return [row["time_s"] for row in rows]


BOX_COLUMNS = "id, frame_index, label, x, y, w, h, version"


def list_boxes(video_id, frame=None):
    sql = f"SELECT {BOX_COLUMNS} FROM boxes WHERE video_id = %s"
    values = [video_id]
    if frame is not None:
        sql += " AND frame_index = %s"
        values.append(frame)
    with connect() as conn:
        return conn.execute(sql + " ORDER BY id", values).fetchall()


def get_box(video_id, box_id):
    """Return the box, or None if this video has no such box."""
    with connect() as conn:
        return conn.execute(
            f"SELECT {BOX_COLUMNS} FROM boxes WHERE video_id = %s AND id = %s", (video_id, box_id)
        ).fetchone()


def add_box(video_id, box):
    with connect() as conn:
        return conn.execute(
            f"""INSERT INTO boxes (video_id, frame_index, label, x, y, w, h)
                VALUES (%(video_id)s, %(frame_index)s, %(label)s, %(x)s, %(y)s, %(w)s, %(h)s)
                RETURNING {BOX_COLUMNS}""",
            {**box, "video_id": video_id},
        ).fetchone()


def update_box(box):
    """Save the box, or return None if its version is no longer the stored one."""
    # The version check and the save are one statement, so two saves cannot both win.
    with connect() as conn:
        return conn.execute(
            f"""UPDATE boxes
                SET frame_index = %(frame_index)s, label = %(label)s,
                    x = %(x)s, y = %(y)s, w = %(w)s, h = %(h)s, version = version + 1
                WHERE id = %(id)s AND version = %(version)s
                RETURNING {BOX_COLUMNS}""",
            box,
        ).fetchone()


def delete_box(video_id, box_id):
    """Return True if a box was deleted."""
    with connect() as conn:
        result = conn.execute(
            "DELETE FROM boxes WHERE video_id = %s AND id = %s", (video_id, box_id)
        )
        return result.rowcount == 1
