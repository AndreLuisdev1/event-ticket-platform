import os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from dotenv import load_dotenv

load_dotenv()
EVENT_TIMEZONE = ZoneInfo(os.getenv("EVENT_TIMEZONE", "America/Sao_Paulo"))


def aware_event_time(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=EVENT_TIMEZONE)
    return value.astimezone(EVENT_TIMEZONE)


def validate_future_event_time(value: datetime) -> datetime:
    local_time = aware_event_time(value)
    if local_time.astimezone(timezone.utc) <= datetime.now(timezone.utc):
        raise ValueError("Data do evento deve ser no futuro")
    # Preserve the wall-clock convention of existing MySQL DATETIME rows.
    return local_time.replace(tzinfo=None)
