from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field, field_validator

from scr.schemas.event_time import aware_event_time


class TicketCheckoutRequest(BaseModel):
    event_id: int = Field(gt=0)
    seat_id: int = Field(gt=0)
    
    @field_validator("event_id", "seat_id")
    @classmethod
    def validate_positive_ids(cls, v):
        if v <= 0:
            raise ValueError("ID deve ser um número positivo")
        return v


class TicketEventDate(BaseModel):
	event_date: datetime

	@field_validator("event_date")
	@classmethod
	def add_timezone(cls, value: datetime) -> datetime:
		return aware_event_time(value)


class BatchCheckoutRequest(BaseModel):
	event_id: int = Field(gt=0)
	seat_ids: list[int] = Field(min_length=1, max_length=6)
	expected_price: Decimal = Field(gt=0, max_digits=8, decimal_places=2)

	@field_validator("seat_ids")
	@classmethod
	def validate_seats(cls, values):
		if any(value <= 0 for value in values) or len(set(values)) != len(values):
			raise ValueError("Selecione assentos válidos e sem duplicatas")
		return values


class TicketResponse(TicketEventDate):
	id: int
	event_id: int
	seat_id: int | None
	user_id: int
	ticket_code: str
	qr_code_hash: str
	status: str
	created_at: datetime
	used_at: datetime | None = None
	event_title: str
	event_location: str
	seat_number: str | None = None
	user_name: str
	price_paid: Decimal | None = None


class TicketCheckoutResponse(BaseModel):
	message: str
	ticket_id: int
	ticket_code: str
	qr_code_hash: str
	status: str


class TicketValidateRequest(BaseModel):
    ticket_code: str = Field(min_length=1, max_length=255)
    
    @field_validator("ticket_code")
    @classmethod
    def validate_not_empty(cls, v):
        if not v.strip():
            raise ValueError("Código do ticket não pode ser vazio")
        return v


class TicketShareResponse(TicketEventDate):
	ticket_code: str
	status: str
	event_title: str
	event_location: str
	seat_number: str | None = None


class TicketValidationResponse(BaseModel):
	status: str
	message: str
	event: str
	attendee: str
	seat: str | None = None
