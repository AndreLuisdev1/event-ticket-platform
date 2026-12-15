import json
from uuid import uuid4

def test_registration_login_and_profile(client):
    email = f"client-{uuid4().hex}@example.com"
    credentials = {"email": email, "password": "test-only-password"}
    created = client.post("/auth/register", json={"name": "Novo cliente", **credentials})
    assert created.status_code == 201
    assert created.json()["role"] == "CLIENT"
    assert "password" not in created.json()
    assert client.post("/auth/register", json={"name": "Duplicado", **credentials}).status_code == 409
    assert client.post("/auth/login", json={**credentials, "password": "wrong-password"}).status_code == 401

    session = client.post("/auth/login", json=credentials)
    assert session.status_code == 200
    headers = {"Authorization": f"Bearer {session.json()['access_token']}"}
    assert client.get("/auth/me", headers=headers).json() == created.json()
    assert client.get("/tickets/me", headers=headers).json() == []


def test_role_and_ownership_contracts(client, buyer, organizer, create_event):
    event = create_event()
    url = f"/events/{event['id']}"
    assert client.delete(url, headers=buyer).status_code == 403
    assert client.get("/events/mine", headers=buyer).status_code == 403
    assert client.get("/auth/me").status_code in (401, 403)
    assert client.get("/tickets/me").status_code in (401, 403)

    assert client.put(url, headers=organizer, json={"capacity": 0}).status_code == 422
    assert client.put(url, headers=organizer, json={"capacity": 101}).status_code == 409
    assert client.get(url).json()["capacity"] == event["capacity"]


def test_health_and_sanitized_database_error(client, caplog, monkeypatch):
    assert client.get("/health").json() == {"status": "ok"}

    async def unavailable():
        raise RuntimeError("exemplo-segredo-que-nao-deve-ser-registrado")

    monkeypatch.setattr("scr.routes.events.list_events", unavailable)
    response = client.get("/events")
    assert response.status_code == 500
    assert response.json() == {"detail": "Erro interno ao buscar eventos"}
    record = json.loads(caplog.records[-1].getMessage())
    assert record["route"] == "/events" and record["status"] == 500
    assert record["error_type"] == "RuntimeError"
    assert "exemplo-segredo" not in caplog.text


def test_readiness_checks_database_without_leaking_details(client, monkeypatch, caplog):
    monkeypatch.setenv("RENDER_GIT_COMMIT", "a" * 40)
    assert client.get("/ready").json() == {"status": "ok", "revision": "a" * 40}
    monkeypatch.setenv("RENDER_GIT_COMMIT", "invalid")
    assert client.get("/ready").json()["revision"] is None

    async def unavailable(*args):
        raise RuntimeError("credencial secreta")

    monkeypatch.setattr("main.fetch_one", unavailable)
    response = client.get("/ready")
    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}
    assert response.headers["cache-control"] == "no-store"
    assert "credencial" not in response.text
    assert "credencial" not in caplog.text


def test_unhandled_error_uses_public_response(client, caplog, monkeypatch, organizer, create_event):
    event = create_event()

    async def unavailable(*args, **kwargs):
        raise RuntimeError("detalhe interno")

    monkeypatch.setattr("scr.routes.events.update_event", unavailable)
    response = client.put(f"/events/{event['id']}", headers=organizer, json={"title": "Teste"})
    assert response.status_code == 500
    assert response.json() == {"detail": "Erro interno do servidor"}
    assert json.loads(caplog.records[-1].getMessage())["route"] == "/events/{event_id}"
    assert "detalhe interno" not in caplog.text
