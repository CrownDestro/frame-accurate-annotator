import os
import tempfile

import psycopg
import pytest
from fastapi.testclient import TestClient

# Tests use their own database and folder, so they never touch saved work.
# This runs before main is imported, because main reads these settings.
main_url = os.environ["DATABASE_URL"]
with psycopg.connect(main_url, autocommit=True) as conn:
    conn.execute("DROP DATABASE IF EXISTS annotator_test")
    conn.execute("CREATE DATABASE annotator_test")
os.environ["DATABASE_URL"] = main_url.rsplit("/", 1)[0] + "/annotator_test"
os.environ["DATA_DIR"] = tempfile.mkdtemp()


@pytest.fixture(scope="session")
def client():
    from main import app

    # "with" runs the startup code, which creates the tables.
    with TestClient(app) as test_client:
        yield test_client
