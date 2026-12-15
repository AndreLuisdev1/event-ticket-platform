from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
from threading import Barrier
from uuid import uuid4

import pymysql

from auth.service import hash_password


def seats_for(client, event_id):
    response = client.get(f"/events/{event_id}/seats")
    assert response.status_code == 200, response.text
    return response.json()


def hold(client, buyer, seat):
    response = client.post("/seats/hold", headers=buyer, json={"seat_id": seat["id"]})
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "HELD"


def buy(client, buyer, seat):
    response = client.post(
        "/tickets/checkout", headers=buyer, json={"event_id": seat["event_id"], "seat_id": seat["id"]}
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_create_hold_buy_and_validate_ticket(client, organizer, buyer, create_event):
    event = create_event()
    assert client.get(f"/events/{event['id']}").json() == event
    assert event["id"] in {item["id"] for item in client.get("/events").json()}
    seats = seats_for(client, event["id"])
    assert len(seats) == 2 and all(seat["status"] == "AVAILABLE" for seat in seats)
    hold(client, buyer, seats[0])
    ticket = buy(client, buyer, seats[0])

    details = client.get(f"/tickets/{ticket['ticket_id']}", headers=buyer)
    assert details.status_code == 200
    assert details.json()["ticket_code"] == ticket["ticket_code"]
    assert details.json()["event_id"] == event["id"]

    share = client.get(f"/tickets/share/{ticket['ticket_code']}")
    assert share.json()["status"] == "VALID"
    assert share.json()["event_title"] == event["title"]
    assert {"user_id", "user_name", "qr_code_hash"}.isdisjoint(share.json())
    validation = {"ticket_code": ticket["qr_code_hash"]}
    assert client.post("/tickets/validate", headers=organizer, json=validation).json()["status"] == "AUTHORIZED"
    assert client.post("/tickets/validate", headers=organizer, json=validation).status_code == 400
    assert client.get(f"/tickets/{ticket['ticket_id']}", headers=buyer).json()["status"] == "USED"


def test_gatekeeper_can_validate_only_assigned_sessions(client, buyer, create_event):
    email = f"gate-{uuid4().hex}@example.com"
    password = "test-only-password"
    with pymysql.connect(
        host="127.0.0.1", port=int(os.getenv("DB_PORT", "3306")),
        user=os.environ["DB_USER"], password=os.environ["DB_PASSWORD"],
        database="cinepass_test", autocommit=True,
    ) as connection, connection.cursor() as cursor:
        cursor.execute(
            "INSERT INTO users (name, email, password, role) VALUES (%s, %s, %s, 'GATEKEEPER')",
            ("Portaria de teste", email, hash_password(password)),
        )
    login = client.post("/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    gatekeeper = {"Authorization": f"Bearer {login.json()['access_token']}"}

    def assignment(command, event):
        cli = Path(__file__).parents[1] / "manage_gatekeeper.py"
        subprocess.run([sys.executable, str(cli), command, "--email", email, "--event", str(event)], check=True)

    def validate(ticket, headers=gatekeeper):
        return client.post("/tickets/validate", headers=headers, json={"ticket_code": ticket["qr_code_hash"]})

    event = create_event()["id"]
    other_event = create_event()["id"]
    first, second = seats_for(client, event)
    other = seats_for(client, other_event)[0]
    for seat in (first, second, other):
        hold(client, buyer, seat)
    ticket, after_revocation, other_ticket = [buy(client, buyer, seat) for seat in (first, second, other)]

    assert validate(ticket, buyer).status_code == 403
    assert validate(ticket).status_code == 404
    assignment("grant", event)
    assignment("grant", event)
    assert validate(other_ticket).status_code == 404
    assert validate(ticket).status_code == 200
    assert validate(ticket).status_code == 400
    assignment("revoke", event)
    assert validate(after_revocation).status_code == 404
    assert client.get("/events/mine", headers=gatekeeper).status_code == 403
    assert client.get("/tickets/me", headers=gatekeeper).status_code == 403
    assert client.post("/seats/hold", headers=gatekeeper, json={"seat_id": first["id"]}).status_code == 403


def test_release_returns_seat_to_catalog(client, buyer, create_event):
    event_id = create_event()["id"]
    seat = seats_for(client, event_id)[0]
    hold(client, buyer, seat)
    release = client.post("/seats/release", headers=buyer, json={"seat_id": seat["id"]})
    assert release.status_code == 200
    assert seats_for(client, event_id)[0]["status"] == "AVAILABLE"
    assert "held_by_user_id" not in seats_for(client, event_id)[0]


def test_resize_updates_inventory_and_preserves_held_and_sold_seats(client, buyer, organizer, create_event):
    event = create_event()
    url = f"/events/{event['id']}"
    a, b = seats_for(client, event["id"])
    hold(client, buyer, a)
    ticket = buy(client, buyer, a)
    hold(client, buyer, b)

    assert client.put(url, headers=organizer, json={"capacity": 11}).json()["capacity"] == 11
    assert [s["seat_number"] for s in seats_for(client, event["id"])] == [str(i) for i in range(1, 12)]

    conflict = client.put(url, headers=organizer, json={"capacity": 1, "title": "Mudança rejeitada"})
    assert conflict.status_code == 409
    assert client.get(url).json()["title"] == event["title"]
    assert len(seats_for(client, event["id"])) == 11

    resized = client.put(url, headers=organizer, json={"capacity": 2, "description": None})
    assert resized.status_code == 200
    assert resized.json()["capacity"] == 2 and resized.json()["description"] is None
    assert [(s["id"], s["status"]) for s in seats_for(client, event["id"])] == [
        (a["id"], "SOLD"), (b["id"], "HELD")
    ]
    assert client.get(f"/tickets/{ticket['ticket_id']}", headers=buyer).json()["seat_number"] == "1"


def test_cancel_preserves_history_and_closes_sales(client, buyer, organizer, create_event):
    event = create_event(capacity=3)
    event_url = f"/events/{event['id']}"
    a, b, c = seats_for(client, event["id"])
    hold(client, buyer, a)
    valid_ticket = buy(client, buyer, a)
    hold(client, buyer, b)
    used_ticket = buy(client, buyer, b)
    client.post("/tickets/validate", headers=organizer, json={"ticket_code": used_ticket["ticket_code"]}).raise_for_status()
    hold(client, buyer, c)

    cancelled = client.delete(event_url, headers=organizer)
    assert cancelled.status_code == 200, cancelled.text
    assert client.delete(event_url, headers=organizer).json() == cancelled.json()
    assert client.get(event_url).status_code == 404
    assert client.get(event_url + "/seats").status_code == 404
    assert event["id"] not in {e["id"] for e in client.get("/events").json()}
    assert event["id"] not in {e["id"] for e in client.get(f"/events/organizer/{event['organizer_id']}").json()}
    assert next(e for e in client.get("/events/mine", headers=organizer).json() if e["id"] == event["id"])["cancelled_at"]
    assert client.put(event_url, headers=organizer, json={"title": "Reaberta"}).status_code == 409
    assert client.post("/seats/hold", headers=buyer, json={"seat_id": c["id"]}).status_code == 409
    assert client.post("/tickets/checkout", headers=buyer, json={"event_id": event["id"], "seat_id": c["id"]}).status_code == 409

    before = {valid_ticket["ticket_id"]: "CANCELLED", used_ticket["ticket_id"]: "USED"}
    history = {ticket["id"]: ticket["status"] for ticket in client.get("/tickets/me", headers=buyer).json()}
    assert {ticket_id: history[ticket_id] for ticket_id in before} == before
    code = valid_ticket["ticket_code"]
    assert client.get(f"/tickets/share/{code}").json()["status"] == "CANCELLED"
    assert client.post("/tickets/validate", headers=organizer, json={"ticket_code": code}).status_code == 400


def test_checkout_racing_cancellation_leaves_no_valid_ticket(client, buyer, organizer, create_event):
    event_id = create_event()["id"]
    seat = seats_for(client, event_id)[0]
    hold(client, buyer, seat)
    start = Barrier(2, timeout=5)

    def cancel():
        start.wait()
        return client.delete(f"/events/{event_id}", headers=organizer)

    def checkout():
        start.wait()
        return client.post(
            "/tickets/checkout", headers=buyer, json={"event_id": event_id, "seat_id": seat["id"]}
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        cancel_result = executor.submit(cancel)
        checkout_result = executor.submit(checkout)
        assert cancel_result.result(timeout=10).status_code == 200
        purchase = checkout_result.result(timeout=10)
        assert purchase.status_code in (201, 409), purchase.text

    history = client.get("/tickets/me", headers=buyer).json()
    sold = [ticket for ticket in history if ticket["event_id"] == event_id]
    assert [ticket["status"] for ticket in sold] == (["CANCELLED"] if purchase.status_code == 201 else [])


def test_batch_checkout_rolls_back_and_keeps_purchase_price(client, buyer, organizer, create_event):
    event = create_event(capacity=3)
    a, b, c = seats_for(client, event["id"])
    hold(client, buyer, a)
    hold(client, buyer, b)
    url = "/tickets/checkout/batch"
    payload = {"event_id": event["id"], "seat_ids": [a["id"], b["id"], c["id"]], "expected_price": 20}
    assert client.post(url, headers=buyer, json=payload).status_code == 409
    assert [s["status"] for s in seats_for(client, event["id"])] == ["HELD", "HELD", "AVAILABLE"]
    assert not [t for t in client.get("/tickets/me", headers=buyer).json() if t["event_id"] == event["id"]]
    payload["seat_ids"] = [a["id"], b["id"]]
    assert client.post(url, headers=buyer, json={**payload, "expected_price": 19}).status_code == 409
    response = client.post(url, headers=buyer, json=payload)
    assert response.status_code == 201
    assert len(response.json()["ticket_ids"]) == 2
    assert client.put(f"/events/{event['id']}", headers=organizer, json={"price": 42}).status_code == 200
    tickets = [t for t in client.get("/tickets/me", headers=buyer).json() if t["event_id"] == event["id"]]
    assert len(tickets) == 2 and all(float(t["price_paid"]) == 20 for t in tickets)
    assert client.post(url, headers=buyer, json=payload).status_code == 409
    assert client.post(url, headers=buyer, json={"event_id": event["id"], "seat_ids": [a["id"], a["id"]], "expected_price": 20}).status_code == 422


def test_concurrent_reservations_respect_limit(client, buyer, create_event):
    event = create_event(capacity=7)
    seats = seats_for(client, event["id"])
    for seat in seats[:5]:
        hold(client, buyer, seat)
    start = Barrier(2, timeout=5)

    def reserve(seat):
        start.wait()
        return client.post("/seats/hold", headers=buyer, json={"seat_id": seat["id"]})

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = list(executor.map(reserve, seats[5:]))
    assert sorted(response.status_code for response in responses) == [200, 409]
    assert sum(s["status"] == "HELD" for s in seats_for(client, event["id"])) == 6


def test_concurrent_batch_checkout_creates_one_set_of_tickets(client, buyer, create_event):
    event = create_event(capacity=2)
    seats = seats_for(client, event["id"])
    for seat in seats:
        hold(client, buyer, seat)
    payload = {"event_id": event["id"], "seat_ids": [s["id"] for s in seats], "expected_price": 20}
    start = Barrier(2, timeout=5)

    def checkout():
        start.wait()
        return client.post("/tickets/checkout/batch", headers=buyer, json=payload)

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = [executor.submit(checkout) for _ in range(2)]
        assert sorted(response.result(timeout=10).status_code for response in responses) == [201, 409]
    tickets = [t for t in client.get("/tickets/me", headers=buyer).json() if t["event_id"] == event["id"]]
    assert len(tickets) == 2
