import os

import psycopg


def connect():
    # Without a timeout, a database that accepts no connections would hang the request.
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=3)


def check_connection():
    with connect() as conn:
        conn.execute("SELECT 1")
