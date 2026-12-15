from typing import Any
from db import execute_update, fetch_all, fetch_one, transaction
from scr.repository.events_repository import lock_event

MAX_HELD_SEATS = 6


async def expire_held_seats(event_id: int) -> None:
    await execute_update(
        """
        UPDATE seats
        SET status = 'AVAILABLE', held_by_user_id = NULL, held_until = NULL
        WHERE event_id = %s AND status = 'HELD'
          AND (held_until IS NULL OR held_until <= NOW())
        """,
        (event_id,),
    )


async def find_by_event(event_id: int) -> list[dict[str, Any]]:
    return await fetch_all(
        """
        SELECT id, event_id, seat_number, status, held_by_user_id, held_until
        FROM seats
        WHERE event_id = %s
        ORDER BY CAST(seat_number AS UNSIGNED), seat_number
        """,
        (event_id,),
    )


async def find_by_id(seat_id: int) -> dict[str, Any] | None:
    return await fetch_one(
        """
        SELECT id, event_id, seat_number, status, held_by_user_id, held_until
        FROM seats
        WHERE id = %s
        """,
        (seat_id,),
    )


async def hold_if_available(seat_id: int, event_id: int, user_id: int):
    async with transaction() as cur:
        event = await lock_event(cur, event_id)
        if event is None or event.cancelled_at is not None:
            return None
        await cur.execute(
            "SELECT COUNT(*) FROM seats WHERE event_id = %s AND held_by_user_id = %s AND status = 'HELD' AND held_until > NOW()",
            (event_id, user_id),
        )
        if (await cur.fetchone())[0] >= MAX_HELD_SEATS:
            return None
        await cur.execute(
            """
            UPDATE seats
            SET status = 'HELD', held_by_user_id = %s,
                held_until = DATE_ADD(NOW(), INTERVAL 10 MINUTE)
            WHERE id = %s AND event_id = %s
              AND (
                  status = 'AVAILABLE'
                  OR (status = 'HELD' AND (held_until IS NULL OR held_until <= NOW()))
              )
            """,
            (user_id, seat_id, event_id),
        )
        if cur.rowcount != 1:
            return None
        await cur.execute("SELECT held_until FROM seats WHERE id = %s", (seat_id,))
        (held_until,) = await cur.fetchone()
        return held_until


async def release_for_user(seat_id: int, user_id: int) -> int:
    return await execute_update(
        """
        UPDATE seats
        SET status = 'AVAILABLE', held_by_user_id = NULL, held_until = NULL
        WHERE id = %s AND status = 'HELD' AND held_by_user_id = %s
        """,
        (seat_id, user_id),
    )
