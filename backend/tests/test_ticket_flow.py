from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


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
