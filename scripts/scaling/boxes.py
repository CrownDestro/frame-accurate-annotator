"""540,000 boxes on the 108,000 frames of hour.mp4: query time with and without the index, and size.
Run in the app container, after make_hour.py."""
import statistics
import sys
import time

sys.path.insert(0, "/app")
import db

ONE_FRAME = "SELECT * FROM boxes WHERE video_id = %s AND frame_index = %s"
NEARBY = "SELECT * FROM boxes WHERE video_id = %s AND frame_index BETWEEN %s AND %s"


def timed(conn, name, sql, values):
    runs = []
    for _ in range(21):
        start = time.perf_counter()
        rows = conn.execute(sql, values).fetchall()
        runs.append((time.perf_counter() - start) * 1000)
    print(f"{name}: {len(rows)} boxes, median {statistics.median(runs):.2f} ms, slowest {max(runs):.2f} ms")
    for row in conn.execute("EXPLAIN (ANALYZE, COSTS OFF) " + sql, values).fetchall():
        print("    " + row["QUERY PLAN"])


video_id = next(video["id"] for video in db.list_videos() if video["name"] == "hour.mp4")
with db.connect() as conn:
    start = time.perf_counter()
    conn.execute(
        """INSERT INTO boxes (video_id, frame_index, label, x, y, w, h)
           SELECT %s, frame, 'boat', box * 200, 100, 150, 80
           FROM generate_series(0, 107999) frame, generate_series(0, 4) box""", (video_id,))
    print(f"insert 540,000 boxes: {time.perf_counter() - start:.1f} s")
with db.connect() as conn:
    conn.execute("ANALYZE boxes")
    timed(conn, "one frame, with the index", ONE_FRAME, (video_id, 77323))
    timed(conn, "301 nearby frames, with the index", NEARBY, (video_id, 77173, 77473))
    sizes = conn.execute(
        """SELECT count(*) AS boxes, pg_table_size('boxes') AS data, pg_relation_size('boxes_by_frame') AS by_frame,
                  pg_total_relation_size('boxes') AS total FROM boxes""").fetchone()
    print(f"{sizes['boxes']} boxes: table {sizes['data'] / 1e6:.1f} MB, frame index {sizes['by_frame'] / 1e6:.1f} MB, "
          f"all together {sizes['total'] / 1e6:.1f} MB")
    conn.execute("DROP INDEX boxes_by_frame")
    timed(conn, "one frame, without the index", ONE_FRAME, (video_id, 77323))
    conn.rollback()  # brings the index back
