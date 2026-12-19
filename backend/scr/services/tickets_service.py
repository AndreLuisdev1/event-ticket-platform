import hashlib
import uuid
from decimal import Decimal
from typing import Any

from scr.repository import tickets_repository


class TicketNotFoundError(Exception):
	pass


class SeatNotHeldError(Exception):
	pass


class TicketAlreadyUsedError(Exception):
	pass


class TicketCancelledError(Exception):
	pass


def build_ticket_codes(event_id: int, user_id: int, seat_ids: list[int]) -> list[tuple[int, str, str]]:
	tickets = []
	for seat_id in sorted(seat_ids):
		code = f"TKT-{uuid.uuid4().hex[:10].upper()}"
		qr_hash = hashlib.sha256(f"{code}-{event_id}-{user_id}".encode()).hexdigest()
		tickets.append((seat_id, code, qr_hash))
	return tickets


async def checkout_tickets(event_id: int, seat_ids: list[int], user_id: int, expected_price: Decimal) -> dict[str, Any]:
	tickets = build_ticket_codes(event_id, user_id, seat_ids)
	ids = await tickets_repository.issue_tickets(event_id, user_id, tickets, expected_price)
	if ids is None:
		raise SeatNotHeldError("Uma reserva ou o preço mudou; nenhuma compra foi concluída. Atualize o catálogo e tente novamente")
	return {"message": "Compra confirmada com sucesso!", "ticket_ids": ids}


async def checkout_ticket(event_id: int, seat_id: int, user_id: int) -> dict[str, Any]:
	seat = await tickets_repository.find_seat_for_checkout(seat_id, event_id)
	if not seat:
		raise TicketNotFoundError("Assento não encontrado para este evento")
	if seat["status"] == "SOLD":
		raise SeatNotHeldError("Este assento já foi comprado por outro usuário")
	if seat["status"] != "HELD" or seat["held_by_user_id"] != user_id:
		raise SeatNotHeldError("Selecione e reserve este assento antes de finalizar a compra")

	ticket_code = f"TKT-{uuid.uuid4().hex[:10].upper()}"
	qr_code_hash = hashlib.sha256(
		f"{ticket_code}-{event_id}-{user_id}".encode()
	).hexdigest()
	ticket_id = await tickets_repository.issue_ticket(
		event_id, seat_id, user_id, ticket_code, qr_code_hash
	)
	if ticket_id is None:
		raise SeatNotHeldError("O assento não está mais reservado por este usuário")
	return {
		"message": "Compra confirmada com sucesso!",
		"ticket_id": ticket_id,
		"ticket_code": ticket_code,
		"qr_code_hash": qr_code_hash,
		"status": "VALID",
	}


async def list_user_tickets(user_id: int) -> list[dict[str, Any]]:
	return await tickets_repository.find_user_tickets(user_id)


async def get_ticket(ticket_id: int, user_id: int) -> dict[str, Any]:
	ticket = await tickets_repository.find_ticket_by_id(ticket_id, user_id)
	if not ticket:
		raise TicketNotFoundError("Ingresso não encontrado")
	return ticket


async def share_ticket(ticket_code: str) -> dict[str, Any]:
	ticket = await tickets_repository.find_ticket_to_share(ticket_code)
	if not ticket:
		raise TicketNotFoundError("Ingresso não encontrado")
	return ticket


async def validate_ticket(ticket_code: str, organizer_id: int) -> dict[str, str | None]:
	ticket = await tickets_repository.find_ticket_for_validation(ticket_code, organizer_id)
	if not ticket:
		raise TicketNotFoundError("QR Code inválido: Ingresso não encontrado no sistema")
	if ticket["status"] == "USED":
		raise TicketAlreadyUsedError(
			f"Este ingresso já foi utilizado ({ticket['user_name']} - Assento {ticket['seat_number']})"
		)
	if ticket["status"] == "CANCELLED":
		raise TicketCancelledError("Este ingresso foi cancelado e não permite entrada")
	result = await tickets_repository.mark_ticket_used(ticket["id"], ticket["event_id"], organizer_id)
	if result == "NOT_FOUND":
		raise TicketNotFoundError("QR Code inválido: Ingresso não encontrado no sistema")
	if result == "CANCELLED":
		raise TicketCancelledError("A sessão foi cancelada e não permite entrada")
	if result == "ALREADY_USED":
		raise TicketAlreadyUsedError("Este ingresso já foi utilizado por outra validação")
	return {
		"status": "AUTHORIZED",
		"message": "Entrada Liberada!",
		"event": ticket["event_title"],
		"attendee": ticket["user_name"],
		"seat": ticket["seat_number"],
	}
