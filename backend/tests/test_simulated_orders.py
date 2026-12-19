from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest


@pytest.fixture
def sandbox(monkeypatch, client, buyer, create_event):
    monkeypatch.setenv("CINEPASS_SIMULATED_PAYMENTS", "true")
    event_id = create_event()["id"]
    seats = client.get(f"/events/{event_id}/seats").json()
    payload = {
        "id": str(uuid4()), "event_id": event_id,
        "seat_ids": sorted(seat["id"] for seat in seats), "expected_price": 20,
    }
    return payload


def create(client, buyer, payload):
    response = client.post("/simulated-orders", json=payload, headers=buyer)
    assert response.status_code == 201, response.text
    return response.json()


def simulate(client, order_id, headers, outcome):
    return client.post(f"/simulated-orders/{order_id}/simulate", json={"outcome": outcome}, headers=headers)


def tickets_for(client, buyer, event_id):
    response = client.get("/tickets/me", headers=buyer)
    assert response.status_code == 200
    return [ticket for ticket in response.json() if ticket["event_id"] == event_id]


def test_simulation_blocks_non_sandbox_requests_and_rejects_unknown_data(client, buyer, sandbox, monkeypatch):
    unexpected = "placeholder-only"
    extra = {**sandbox, "unexpected": unexpected}
    rejected = client.post("/simulated-orders", json=extra, headers=buyer)
    assert rejected.status_code == 422
    assert unexpected not in rejected.text
    with monkeypatch.context() as blocked:
        blocked.setenv("DB_NAME", "cinema_db")
        assert client.post("/simulated-orders", json=extra, headers=buyer).status_code == 404
    monkeypatch.setenv("CINEPASS_SIMULATED_PAYMENTS", "false")
    assert client.post("/simulated-orders", json=extra, headers=buyer).status_code == 404


def test_pending_decline_and_ownership(client, buyer, organizer, sandbox):
    pending = create(client, buyer, sandbox)
    assert pending == {"id": sandbox["id"], "status": "PENDING", "ticket_ids": []}
    assert tickets_for(client, buyer, sandbox["event_id"]) == []
    assert simulate(client, pending["id"], organizer, "approve").status_code == 404
    refused = simulate(client, pending["id"], buyer, "decline")
    assert refused.status_code == 200
    assert refused.json() == {**pending, "status": "DECLINED"}
    assert simulate(client, pending["id"], buyer, "approve").json() == refused.json()
    assert create(client, buyer, sandbox) == refused.json()
    assert tickets_for(client, buyer, sandbox["event_id"]) == []


def test_approval_retries_issue_only_one_batch_and_record_no_payment(client, buyer, sandbox):
    for seat_id in sandbox["seat_ids"]:
        assert client.post("/seats/hold", headers=buyer, json={"seat_id": seat_id}).status_code == 200
    pending = create(client, buyer, sandbox)
    with ThreadPoolExecutor(max_workers=2) as executor:
        requests = [executor.submit(simulate, client, pending["id"], buyer, "approve") for _ in range(2)]
        replies = [task.result() for task in requests]
    assert all(reply.status_code == 200 for reply in replies)
    result = replies[0].json()
    assert result == replies[1].json()
    assert result["status"] == "APPROVED"
    tickets = tickets_for(client, buyer, sandbox["event_id"])
    assert len(tickets) == 2
    assert {ticket["id"] for ticket in tickets} == set(result["ticket_ids"])
    assert all(ticket["price_paid"] is None for ticket in tickets)


def test_unavailable_seat_expires_order_and_rolls_back_entire_batch(client, buyer, sandbox):
    first = sandbox["seat_ids"][0]
    assert client.post("/seats/hold", headers=buyer, json={"seat_id": first}).status_code == 200
    create(client, buyer, sandbox)
    reply = simulate(client, sandbox["id"], buyer, "approve")
    assert reply.status_code == 200
    assert reply.json() == {"id": sandbox["id"], "status": "EXPIRED", "ticket_ids": []}
    assert tickets_for(client, buyer, sandbox["event_id"]) == []
    seats = client.get(f"/events/{sandbox['event_id']}/seats").json()
    assert {seat["id"]: seat["status"] for seat in seats}[first] == "HELD"
