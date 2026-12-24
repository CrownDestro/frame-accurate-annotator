import os
from pathlib import Path

import psycopg

SCHEMA_FILE = Path(__file__).parent / "schema.sql"


def connect():
    # Without a timeout, a database that accepts no connections would hang the request.
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=3)


def check_connection():
    with connect() as conn:
        conn.execute("SELECT 1")


def create_tables():
    with connect() as conn:
        conn.execute(SCHEMA_FILE.read_text())
