from datetime import timezone
from typing import Any

from scr.repository import events_repository
from scr.repository.events_repository import EventNotFoundError


async def list_events() -> list[dict[str, Any]]:
    return await events_repository.list_events()


async def list_events_by_organizer(organizer_id: int, *, include_cancelled: bool = False) -> list[dict[str, Any]]:
    return await events_repository.list_by_organizer(organizer_id, include_cancelled=include_cancelled)


async def get_event(event_id: int) -> dict[str, Any]:
    event = await events_repository.get_by_id(event_id)
    if not event:
        raise EventNotFoundError("Evento não encontrado")
    return event


async def create_event(payload: dict[str, Any]) -> dict[str, Any]:
    event_id = await events_repository.create_event(
        title=payload["title"],
        description=payload.get("description"),
        date=payload["date"],
        location=payload["location"],
        price=payload["price"],
        capacity=payload["capacity"],
        organizer_id=payload["organizer_id"],
        tmdb_id=payload.get("tmdb_id"),
        poster_url=payload.get("poster_url"),
    )
    return await get_event(event_id)


async def update_event(event_id: int, organizer_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    await events_repository.update_event(event_id, organizer_id, payload)
    return await events_repository.get_by_id(event_id, include_cancelled=True)


async def cancel_event(event_id: int, organizer_id: int) -> dict[str, Any]:
    cancelled_at = await events_repository.cancel_event(event_id, organizer_id)
    return {
        "message": "Sessão cancelada com sucesso",
        "event_id": event_id,
        "cancelled_at": cancelled_at.replace(tzinfo=timezone.utc),
    }
