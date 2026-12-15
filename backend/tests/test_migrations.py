from pathlib import Path
import subprocess
import sys
import os

import pymysql


def test_legacy_ticket_survives_repeated_migrations(client):
    # The legacy SQL runs before the app starts. The first lifespan upgrades it.
    for _ in range(2):
        subprocess.run([sys.executable, str(Path(__file__).parents[1] / "migrate.py")], check=True)

    ticket = client.get("/tickets/share/LEGACY-MIGRATION-FIXTURE")
    assert ticket.status_code == 200
    assert ticket.json()["event_title"] == "Sessão anterior à migração"
    assert ticket.json()["status"] == "VALID"
    assert ticket.json()["seat_number"] == "1"
    with pymysql.connect(host="127.0.0.1", port=int(os.getenv("DB_PORT", "3306")),
                         user=os.environ["DB_USER"], password=os.environ["DB_PASSWORD"],
                         database="cinepass_test") as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT price_paid FROM tickets WHERE ticket_code = %s", ("LEGACY-MIGRATION-FIXTURE",))
            assert cursor.fetchone() == (None,)
