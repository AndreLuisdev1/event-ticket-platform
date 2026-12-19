from typing import Any
from decimal import Decimal

from db import fetch_all, fetch_one, transaction
from scr.repository.events_repository import lock_event


TICKET_DETAILS_QUERY = """
	SELECT t.id, t.event_id, t.seat_id, t.user_id, t.ticket_code,
		   t.qr_code_hash,
		   t.status, t.created_at, t.used_at, t.price_paid,
		   e.title AS event_title, e.date AS event_date,
		   e.location AS event_location, s.seat_number,
		   u.name AS user_name
	FROM tickets t
	JOIN events e ON t.event_id = e.id
	LEFT JOIN seats s ON t.seat_id = s.id
	JOIN users u ON t.user_id = u.id
"""


async def find_seat_for_checkout(seat_id: int, event_id: int) -> dict[str, Any] | None:
	return await fetch_one(
		"""
		SELECT id, status, held_by_user_id
		FROM seats
		WHERE id = %s AND event_id = %s
		""",
		(seat_id, event_id),
	)


async def issue_ticket(
	event_id: int,
	seat_id: int,
	user_id: int,
	ticket_code: str,
	qr_code_hash: str,
) -> int | None:
	result = await issue_tickets(event_id, user_id, [(seat_id, ticket_code, qr_code_hash)])
	return result[0] if result else None


class CheckoutConflict(Exception):
	pass


async def issue_tickets(event_id: int, user_id: int, tickets: list[tuple[int, str, str]], expected_price: Decimal | None = None) -> list[int] | None:
	try:
		async with transaction() as cur:
			return await issue_tickets_in_transaction(cur, event_id, user_id, tickets, expected_price)
	except CheckoutConflict:
		return None


async def issue_tickets_in_transaction(
	cur, event_id: int, user_id: int, tickets: list[tuple[int, str, str]],
	expected_price: Decimal | None, *, simulated: bool = False,
) -> list[int]:
	event = await lock_event(cur, event_id)
	if event is None or event.cancelled_at is not None:
		raise CheckoutConflict()
	await cur.execute("SELECT price FROM events WHERE id = %s FOR UPDATE", (event_id,))
	(price,) = await cur.fetchone()
	if expected_price is not None and price != expected_price:
		raise CheckoutConflict()
	ids = []
	for seat_id, ticket_code, qr_code_hash in sorted(tickets):
		await cur.execute(
			"""
			UPDATE seats
			SET status = 'SOLD', held_by_user_id = NULL, held_until = NULL
			WHERE id = %s AND event_id = %s AND status = 'HELD'
			  AND held_by_user_id = %s AND held_until > NOW()
			""",
			(seat_id, event_id, user_id),
		)
		if cur.rowcount != 1:
			raise CheckoutConflict()
		await cur.execute(
			"""
			INSERT INTO tickets
				(event_id, seat_id, user_id, ticket_code, qr_code_hash, status, price_paid)
			VALUES (%s, %s, %s, %s, %s, 'VALID', %s)
			""",
			(event_id, seat_id, user_id, ticket_code, qr_code_hash, None if simulated else price),
		)
		ids.append(cur.lastrowid)
	return ids


async def find_user_tickets(user_id: int) -> list[dict[str, Any]]:
	return await fetch_all(
		TICKET_DETAILS_QUERY + " WHERE t.user_id = %s ORDER BY t.created_at DESC",
		(user_id,),
	)


async def find_ticket_by_id(ticket_id: int, user_id: int) -> dict[str, Any] | None:
	return await fetch_one(TICKET_DETAILS_QUERY + " WHERE t.id = %s AND t.user_id = %s", (ticket_id, user_id))


async def find_ticket_to_share(ticket_code: str) -> dict[str, Any] | None:
	return await fetch_one(
		"""
		SELECT t.ticket_code, t.status, e.title AS event_title,
			   e.date AS event_date, e.location AS event_location,
			   s.seat_number
		FROM tickets t
		JOIN events e ON t.event_id = e.id
		LEFT JOIN seats s ON t.seat_id = s.id
		WHERE t.ticket_code = %s
		""",
		(ticket_code,),
	)


async def find_ticket_for_validation(ticket_code: str, validator_id: int) -> dict[str, Any] | None:
	return await fetch_one(
		"""
		SELECT t.id, t.event_id, t.status, t.ticket_code, e.title AS event_title,
			   s.seat_number, u.name AS user_name
		FROM tickets t
		JOIN events e ON t.event_id = e.id
		LEFT JOIN seats s ON t.seat_id = s.id
		JOIN users u ON t.user_id = u.id
		JOIN users validator ON validator.id = %s
		WHERE (t.ticket_code = %s OR t.qr_code_hash = %s)
		  AND ((validator.role = 'ORGANIZER' AND e.organizer_id = validator.id)
		       OR (validator.role = 'GATEKEEPER' AND EXISTS (
		           SELECT 1 FROM event_gatekeepers
		           WHERE event_id = e.id AND user_id = validator.id
		       )))
		""",
		(validator_id, ticket_code, ticket_code),
	)


async def mark_ticket_used(ticket_id: int, event_id: int, validator_id: int) -> str:
	async with transaction() as cur:
		event = await lock_event(cur, event_id)
		if event is None or event.cancelled_at is not None:
			return "CANCELLED"
		await cur.execute("""
			SELECT 1 FROM users
			WHERE id = %s AND ((role = 'ORGANIZER' AND id = %s)
			    OR (role = 'GATEKEEPER' AND EXISTS (
			        SELECT 1 FROM event_gatekeepers WHERE event_id = %s AND user_id = users.id
			    )))
		""", (validator_id, event.organizer_id, event_id))
		if await cur.fetchone() is None:
			return "NOT_FOUND"
		await cur.execute(
			"UPDATE tickets SET status = 'USED', used_at = NOW() WHERE id = %s AND status = 'VALID'",
			(ticket_id,),
		)
		return "USED" if cur.rowcount == 1 else "ALREADY_USED"
