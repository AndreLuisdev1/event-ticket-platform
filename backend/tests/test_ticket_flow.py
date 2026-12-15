from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from main import app
from seed import SEED_USERS


def login(client, role):
    user = next(user for user in SEED_USERS if user["role"] == role)
    login_response = client.post(
        "/auth/login", json={"email": user["email"], "password": user["password"]}
    )
    assert login_response.status_code == 200
    return {"Authorization": f"Bearer {login_response.json()['access_token']}"}


def test_create_hold_buy_and_validate_ticket():
    with TestClient(app) as client:
        organizer = login(client, "ORGANIZER")
        buyer = login(client, "CLIENT")
        starts_at = (datetime.now(timezone.utc) + timedelta(days=1)).replace(microsecond=0)

        created = client.post(
            "/events",
            headers=organizer,
            json={
                "title": "Sessão de teste",
                "date": starts_at.isoformat(),
                "location": "Sala de teste",
                "price": 20,
                "capacity": 2,
            },
        )
        assert created.status_code == 201, created.text
        event = created.json()
        assert datetime.fromisoformat(event["date"]) == starts_at
        seats = client.get(f"/events/{event['id']}/seats").json()
        assert len(seats) == 2 and all(seat["status"] == "AVAILABLE" for seat in seats)

        seat_id = seats[0]["id"]
        held = client.post("/seats/hold", headers=buyer, json={"seat_id": seat_id})
        assert held.status_code == 200
        assert held.json()["status"] == "HELD"

        purchase = client.post(
            "/tickets/checkout", headers=buyer, json={"event_id": event["id"], "seat_id": seat_id}
        )
        assert purchase.status_code == 201, purchase.text
        ticket = purchase.json()

        details = client.get(f"/tickets/{ticket['ticket_id']}", headers=buyer)
        assert details.status_code == 200
        assert details.json()["ticket_code"] == ticket["ticket_code"]
        assert details.json()["event_id"] == event["id"]

        validated = client.post(
            "/tickets/validate", headers=organizer, json={"ticket_code": ticket["ticket_code"]}
        )
        assert validated.status_code == 200
        assert validated.json()["status"] == "AUTHORIZED"
        assert client.get(f"/tickets/{ticket['ticket_id']}", headers=buyer).json()["status"] == "USED"
