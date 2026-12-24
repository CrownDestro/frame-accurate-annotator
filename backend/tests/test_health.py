import psycopg

import db


def test_health_is_200_when_database_answers(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_is_503_when_database_is_down(client, monkeypatch):
    def fail():
        raise psycopg.OperationalError("database is down")

    monkeypatch.setattr(db, "check_connection", fail)
    assert client.get("/health").status_code == 503
