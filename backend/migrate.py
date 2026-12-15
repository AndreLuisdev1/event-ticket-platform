import asyncio
from hashlib import sha256
from pathlib import Path

import db


async def apply_migrations():
    async with db.pool.acquire() as connection, connection.cursor() as cursor:
        await cursor.execute("SELECT DATABASE()")
        (database,) = await cursor.fetchone()
        lock = sha256(f"cinepass:{database}".encode()).hexdigest()
        await cursor.execute("SELECT GET_LOCK(%s, 30)", (lock,))
        if await cursor.fetchone() != (1,):
            raise RuntimeError("Não foi possível obter o bloqueio de migrações")

        try:
            await cursor.execute("""
                SELECT 1 FROM information_schema.TABLES
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'schema_migrations'
            """)
            if await cursor.fetchone() is None:
                await cursor.execute("""
                    CREATE TABLE schema_migrations (
                        version INT PRIMARY KEY,
                        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                """)
            await cursor.execute("SELECT version FROM schema_migrations ORDER BY version")
            versions = [row[0] for row in await cursor.fetchall()]
            if versions not in ([], [1], [1, 2], [1, 2, 3], [1, 2, 3, 4]):
                raise RuntimeError(f"Histórico de migrações incompatível: {versions}")

            if 1 not in versions:
                # The baseline contains only CREATE TABLE IF NOT EXISTS statements.
                baseline = Path(__file__).with_name("schemas.sql").read_text(encoding="utf-8")
                for statement in baseline.split(";"):
                    if statement.strip():
                        await cursor.execute(statement)
                await cursor.execute("INSERT INTO schema_migrations (version) VALUES (1)")

            if 2 not in versions:
                # MySQL commits DDL implicitly. Resume if interrupted before recording the version.
                await cursor.execute("SHOW COLUMNS FROM events LIKE 'cancelled_at'")
                if await cursor.fetchone() is None:
                    await cursor.execute("ALTER TABLE events ADD COLUMN cancelled_at DATETIME NULL")
                await cursor.execute("INSERT INTO schema_migrations (version) VALUES (2)")
            if 3 not in versions:
                await cursor.execute("SHOW COLUMNS FROM tickets LIKE 'price_paid'")
                if await cursor.fetchone() is None:
                    await cursor.execute("ALTER TABLE tickets ADD COLUMN price_paid DECIMAL(10, 2) NULL")
                await cursor.execute("INSERT INTO schema_migrations (version) VALUES (3)")
            if 4 not in versions:
                await cursor.execute("""
                    CREATE TABLE IF NOT EXISTS event_gatekeepers (
                        event_id INT NOT NULL,
                        user_id INT NOT NULL,
                        PRIMARY KEY (event_id, user_id),
                        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
                        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                    )
                """)
                await cursor.execute("INSERT INTO schema_migrations (version) VALUES (4)")
        finally:
            await cursor.execute("SELECT RELEASE_LOCK(%s)", (lock,))


async def main():
    await db.init_db()
    try:
        await apply_migrations()
    finally:
        await db.close_db()


if __name__ == "__main__":
    asyncio.run(main())
