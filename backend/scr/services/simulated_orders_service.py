import json
from decimal import Decimal

from db import transaction
from scr.repository.events_repository import lock_event
from scr.repository.tickets_repository import CheckoutConflict, issue_tickets_in_transaction
from scr.services.tickets_service import build_ticket_codes


async def create_order(order_id: str, user_id: int, event_id: int, seat_ids: list[int], price: Decimal) -> dict:
    seats = sorted(seat_ids)
    async with transaction() as cur:
        event = await lock_event(cur, event_id)
        if event is None:
            raise CheckoutConflict()
        await cur.execute("""
            INSERT INTO simulated_orders (id, user_id, event_id, seat_ids, expected_price)
            VALUES (%s, %s, %s, %s, %s) ON DUPLICATE KEY UPDATE id = simulated_orders.id
        """, (order_id, user_id, event_id, json.dumps(seats), price))
        await cur.execute("""
            SELECT event_id, seat_ids, expected_price, status, ticket_ids FROM simulated_orders
            WHERE user_id = %s AND id = %s FOR UPDATE
        """, (user_id, order_id))
        saved_event, saved_seats, saved_price, status, ticket_ids = await cur.fetchone()
        if (saved_event, json.loads(saved_seats), saved_price) != (event_id, seats, price):
            raise CheckoutConflict()
        if event.cancelled_at is not None and status == "PENDING":
            raise CheckoutConflict()
        return {"id": order_id, "status": status, "ticket_ids": json.loads(ticket_ids) if ticket_ids else []}


async def resolve_order(order_id: str, user_id: int, approve: bool) -> dict | None:
    async with transaction() as cur:
        await cur.execute("SELECT event_id FROM simulated_orders WHERE user_id = %s AND id = %s", (user_id, order_id))
        event = await cur.fetchone()
        if event is None:
            return None
        (event_id,) = event
        await lock_event(cur, event_id)
        await cur.execute("""
            SELECT seat_ids, expected_price, status, ticket_ids FROM simulated_orders
            WHERE user_id = %s AND id = %s FOR UPDATE
        """, (user_id, order_id))
        row = await cur.fetchone()
        if row is None:
            return None
        seat_ids, price, status, saved_tickets = row
        if status != "PENDING":
            return {"id": order_id, "status": status, "ticket_ids": json.loads(saved_tickets) if saved_tickets else []}

        ticket_ids = []
        status = "DECLINED"
        if approve:
            # A late conflict must undo every ticket while preserving the final order state.
            await cur.execute("SAVEPOINT issue_simulated_tickets")
            try:
                tickets = build_ticket_codes(event_id, user_id, json.loads(seat_ids))
                ticket_ids = await issue_tickets_in_transaction(cur, event_id, user_id, tickets, price, simulated=True)
                status = "APPROVED"
            except CheckoutConflict:
                await cur.execute("ROLLBACK TO SAVEPOINT issue_simulated_tickets")
                status = "EXPIRED"
        await cur.execute("""
            UPDATE simulated_orders SET status = %s, ticket_ids = %s WHERE user_id = %s AND id = %s
        """, (status, json.dumps(ticket_ids), user_id, order_id))
        return {"id": order_id, "status": status, "ticket_ids": ticket_ids}
