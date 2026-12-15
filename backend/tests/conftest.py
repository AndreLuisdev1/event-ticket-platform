import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from main import app
from seed import SEED_USERS


@pytest.fixture
def client():
    if os.getenv("DB_NAME") != "cinepass_test" or os.getenv("DB_HOST") != "127.0.0.1":
        pytest.fail("Use o MySQL descartável cinepass_test em 127.0.0.1")
    with TestClient(app) as test_client:
        yield test_client


def login(client, role):
    user = next(user for user in SEED_USERS if user["role"] == role)
    response = client.post("/auth/login", json={"email": user["email"], "password": user["password"]})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def buyer(client):
    return login(client, "CLIENT")


@pytest.fixture
def organizer(client):
    return login(client, "ORGANIZER")


@pytest.fixture
def create_event(client, organizer):
    def create(capacity=2):
        starts_at = (datetime.now(timezone.utc) + timedelta(days=1)).replace(microsecond=0)
        response = client.post(
            "/events",
            headers=organizer,
            json={
                "title": "Sessão de teste",
                "date": starts_at.isoformat(),
                "location": "Sala de teste",
                "price": 20,
                "capacity": capacity,
                "description": "Sessão criada pelo teste de integração",
            },
        )
        assert response.status_code == 201, response.text
        event = response.json()
        assert datetime.fromisoformat(event["date"]) == starts_at
        return event
    return create
