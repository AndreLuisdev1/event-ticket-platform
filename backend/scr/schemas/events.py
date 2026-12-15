from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator

from scr.schemas.event_time import aware_event_time, validate_future_event_time


class EventCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = Field(None, max_length=1000)
    date: datetime
    location: str = Field(min_length=1, max_length=255)
    price: float = Field(gt=0, le=999999.99)
    capacity: int = Field(gt=0, le=100)
    tmdb_id: int | None = None
    poster_url: str | None = Field(None, max_length=500)
    
    @field_validator("date")
    @classmethod
    def validate_date_future(cls, v):
        return validate_future_event_time(v)
    
    @field_validator("title", "location")
    @classmethod
    def validate_not_only_spaces(cls, v):
        if v and not v.strip():
            raise ValueError("Campo não pode conter apenas espaços")
        return v


class EventUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(None, max_length=1000)
    date: datetime | None = None
    location: str | None = Field(default=None, min_length=1, max_length=255)
    price: float | None = Field(default=None, gt=0, le=999999.99)
    capacity: int | None = Field(default=None, gt=0, le=10000)
    tmdb_id: int | None = None
    poster_url: str | None = Field(None, max_length=500)
    
    @field_validator("date")
    @classmethod
    def validate_date_future(cls, v):
        return validate_future_event_time(v) if v is not None else None
    
    @field_validator("title", "location")
    @classmethod
    def validate_not_only_spaces(cls, v):
        if v and not v.strip():
            raise ValueError("Campo não pode conter apenas espaços")
        return v


class EventResponse(BaseModel):
    id: int
    title: str
    description: str | None = None
    date: datetime
    location: str
    price: float
    capacity: int
    tmdb_id: int | None = None
    poster_url: str | None = None
    organizer_id: int
    created_at: datetime | None = None
    cancelled_at: datetime | None = None


    @field_validator("date")
    @classmethod
    def add_timezone(cls, value: datetime) -> datetime:
        return aware_event_time(value)


    @field_validator("cancelled_at")
    @classmethod
    def add_cancellation_timezone(cls, value: datetime | None) -> datetime | None:
        return value.replace(tzinfo=timezone.utc) if value is not None else None
