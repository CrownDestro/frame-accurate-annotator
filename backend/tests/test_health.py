import psycopg
from fastapi.testclient import TestClient

import db
from main import app

client = TestClient(app)


def test_health_is_200_when_database_answers():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_is_503_when_database_is_down(monkeypatch):
    def fail():
        raise psycopg.OperationalError("database is down")

    monkeypatch.setattr(db, "check_connection", fail)
    assert client.get("/health").status_code == 503
