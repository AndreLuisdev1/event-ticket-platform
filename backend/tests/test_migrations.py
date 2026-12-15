from pathlib import Path
import subprocess
import sys


def test_legacy_ticket_survives_repeated_migrations(client):
    # The legacy SQL runs before the app starts. The first lifespan upgrades it.
    for _ in range(2):
        subprocess.run([sys.executable, str(Path(__file__).parents[1] / "migrate.py")], check=True)

    ticket = client.get("/tickets/share/LEGACY-MIGRATION-FIXTURE")
    assert ticket.status_code == 200
    assert ticket.json()["event_title"] == "Sessão anterior à migração"
    assert ticket.json()["status"] == "VALID"
    assert ticket.json()["seat_number"] == "1"
