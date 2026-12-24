CREATE TABLE IF NOT EXISTS videos (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  file_path    TEXT NOT NULL,
  width        INT  NOT NULL,
  height       INT  NOT NULL,
  frame_count  INT  NOT NULL,
  created_at   TIMESTAMPTZ DEFAULT now()
);

-- One row per real frame. frame_index starts at 0.
CREATE TABLE IF NOT EXISTS frames (
  video_id     INT REFERENCES videos(id) ON DELETE CASCADE,
  frame_index  INT,
  time_s       DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (video_id, frame_index)
);

-- x, y, w and h are original video pixels, never screen pixels.
CREATE TABLE IF NOT EXISTS boxes (
  id           SERIAL PRIMARY KEY,
  video_id     INT NOT NULL,
  frame_index  INT NOT NULL,
  label        TEXT NOT NULL CHECK (label <> ''),
  x            DOUBLE PRECISION NOT NULL CHECK (x >= 0),
  y            DOUBLE PRECISION NOT NULL CHECK (y >= 0),
  w            DOUBLE PRECISION NOT NULL CHECK (w > 0),
  h            DOUBLE PRECISION NOT NULL CHECK (h > 0),
  version      INT NOT NULL DEFAULT 1,
  -- A box cannot point at a frame that does not exist.
  FOREIGN KEY (video_id, frame_index) REFERENCES frames ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS boxes_by_frame ON boxes (video_id, frame_index);
