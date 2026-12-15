from datetime import datetime, timezone
from typing import Any, NamedTuple

from db import fetch_all, fetch_one, transaction


EVENT_FIELDS = """
    SELECT id, title, description, date, location, price, capacity,
           tmdb_id, poster_url, organizer_id, created_at, cancelled_at
    FROM events
"""

EDITABLE_FIELDS = (
    "title", "description", "date", "location", "price", "capacity", "tmdb_id", "poster_url"
)


class EventNotFoundError(Exception):
    pass


class EventOwnershipError(Exception):
    pass


class EventConflictError(Exception):
    pass


class LockedEvent(NamedTuple):
    organizer_id: int
    capacity: int
    cancelled_at: datetime | None


async def list_events() -> list[dict[str, Any]]:
    return await fetch_all(EVENT_FIELDS + " WHERE cancelled_at IS NULL ORDER BY date ASC")


async def list_by_organizer(organizer_id: int, *, include_cancelled: bool = False) -> list[dict[str, Any]]:
    filter_cancelled = "" if include_cancelled else " AND cancelled_at IS NULL"
    return await fetch_all(
        EVENT_FIELDS + " WHERE organizer_id = %s" + filter_cancelled + " ORDER BY date ASC",
        (organizer_id,),
    )


async def get_by_id(event_id: int, *, include_cancelled: bool = False) -> dict[str, Any] | None:
    filter_cancelled = "" if include_cancelled else " AND cancelled_at IS NULL"
    return await fetch_one(EVENT_FIELDS + " WHERE id = %s" + filter_cancelled, (event_id,))


async def lock_event(cur, event_id: int) -> LockedEvent | None:
    # Reservation, checkout, validation, capacity changes and cancellation take this lock first.
    await cur.execute(
        "SELECT organizer_id, capacity, cancelled_at FROM events WHERE id = %s FOR UPDATE",
        (event_id,),
    )
    row = await cur.fetchone()
    return LockedEvent(*row) if row else None


async def lock_owned_event(cur, event_id: int, organizer_id: int) -> LockedEvent:
    event = await lock_event(cur, event_id)
    if event is None:
        raise EventNotFoundError("Evento não encontrado")
    if event.organizer_id != organizer_id:
        raise EventOwnershipError("Você não tem permissão para alterar este evento")
    return event


async def create_event(
    title: str,
    description: str | None,
    date,
    location: str,
    price: float,
    capacity: int,
    organizer_id: int,
    tmdb_id: int | None,
    poster_url: str | None,
) -> int:
    async with transaction() as cur:
        await cur.execute(
            """
            INSERT INTO events (
                title, description, date, location, price, capacity,
                tmdb_id, poster_url, organizer_id
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (title, description, date, location, price, capacity, tmdb_id, poster_url, organizer_id),
        )
        event_id = cur.lastrowid
        await insert_event_seats(cur, event_id, range(1, capacity + 1))
        return event_id


async def insert_event_seats(cur, event_id: int, numbers: range) -> None:
    await cur.executemany(
        "INSERT INTO seats (event_id, seat_number, status) VALUES (%s, %s, 'AVAILABLE')",
        [(event_id, str(number)) for number in numbers],
    )


async def create_event_seats(event_id: int) -> None:
    async with transaction() as cur:
        event = await lock_event(cur, event_id)
        if event is None or event.cancelled_at is not None:
            return
        await cur.execute("SELECT 1 FROM seats WHERE event_id = %s LIMIT 1", (event_id,))
        if await cur.fetchone() is None:
            await insert_event_seats(cur, event_id, range(1, event.capacity + 1))


async def resize_seats(cur, event_id: int, capacity: int) -> None:
    await cur.execute(
        """
        SELECT s.id, s.seat_number,
               ((s.status = 'AVAILABLE' OR (s.status = 'HELD' AND (s.held_until IS NULL OR s.held_until <= NOW())))
                AND NOT EXISTS (SELECT 1 FROM tickets WHERE seat_id = s.id))
        FROM seats s WHERE s.event_id = %s
        ORDER BY CAST(s.seat_number AS UNSIGNED) DESC, s.id DESC FOR UPDATE
        """,
        (event_id,),
    )
    seats = await cur.fetchall()
    difference = capacity - len(seats)
    if difference > 0:
        highest = max((int(label) for _, label, _ in seats if label.isascii() and label.isdecimal()), default=0)
        await insert_event_seats(cur, event_id, range(highest + 1, highest + 1 + difference))
    elif difference < 0:
        free_seats = [seat_id for seat_id, _, available in seats if available]
        remove_count = -difference
        if len(free_seats) < remove_count:
            raise EventConflictError("A capacidade não pode ficar abaixo do total de assentos vendidos ou reservados")
        await cur.executemany(
            "DELETE FROM seats WHERE id = %s",
            [(seat_id,) for seat_id in free_seats[:remove_count]],
        )


async def update_event(event_id: int, organizer_id: int, data: dict[str, Any]) -> None:
    async with transaction() as cur:
        event = await lock_owned_event(cur, event_id, organizer_id)
        if event.cancelled_at is not None:
            raise EventConflictError("Sessões canceladas não podem ser editadas")

        capacity = data.get("capacity")
        if capacity is not None:
            if capacity > max(event.capacity, 100):
                raise EventConflictError("O aumento de capacidade está limitado a 100 assentos")
            await resize_seats(cur, event_id, capacity)

        fields = [key for key in EDITABLE_FIELDS if key in data]
        if fields:
            assignments = ", ".join(f"{key} = %s" for key in fields)
            await cur.execute(
                f"UPDATE events SET {assignments} WHERE id = %s",
                (*[data[key] for key in fields], event_id),
            )


async def cancel_event(event_id: int, organizer_id: int) -> datetime:
    async with transaction() as cur:
        event = await lock_owned_event(cur, event_id, organizer_id)
        if event.cancelled_at is not None:
            return event.cancelled_at
        cancelled_at = datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)
        await cur.execute("UPDATE events SET cancelled_at = %s WHERE id = %s", (cancelled_at, event_id))
        await cur.execute(
            "UPDATE tickets SET status = 'CANCELLED' WHERE event_id = %s AND status = 'VALID'",
            (event_id,),
        )
        await cur.execute(
            """
            UPDATE seats SET status = 'AVAILABLE', held_by_user_id = NULL, held_until = NULL
            WHERE event_id = %s AND status = 'HELD'
            """,
            (event_id,),
        )
        return cancelled_at
