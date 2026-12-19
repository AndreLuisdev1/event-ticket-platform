import os
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, UUID4

from auth.dependencies import get_ticket_buyer
from scr.services.simulated_orders_service import create_order, resolve_order
from scr.repository.tickets_repository import CheckoutConflict
from scr.schemas.tickets import BatchCheckoutRequest


class SandboxRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request: Request):
            if (
                os.getenv("CINEPASS_SIMULATED_PAYMENTS") != "true"
                or os.getenv("DB_HOST") != "127.0.0.1"
                or os.getenv("DB_NAME") not in {"cinepass_test", "cinepass_sandbox"}
            ):
                raise HTTPException(404, "Simulação indisponível")
            try:
                return await handler(request)
            except RequestValidationError:
                raise HTTPException(422, "Use somente os dados previstos para o pedido de teste") from None

        return handle


router = APIRouter(prefix="/simulated-orders", tags=["simulated orders"], route_class=SandboxRoute)


class OrderRequest(BatchCheckoutRequest):
    model_config = ConfigDict(extra="forbid")
    id: UUID4


class SimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    outcome: Literal["approve", "decline"]


class OrderResponse(BaseModel):
    id: UUID4
    status: Literal["PENDING", "APPROVED", "DECLINED", "EXPIRED"]
    ticket_ids: list[int]


@router.post("", status_code=201, response_model=OrderResponse)
async def create(payload: OrderRequest, buyer: dict = Depends(get_ticket_buyer)):
    try:
        return await create_order(str(payload.id), buyer["id"], payload.event_id, payload.seat_ids, payload.expected_price)
    except CheckoutConflict:
        raise HTTPException(409, "Sessão indisponível ou pedido de teste divergente") from None


@router.post("/{order_id}/simulate", response_model=OrderResponse)
async def simulate(order_id: UUID4, payload: SimulationRequest, buyer: dict = Depends(get_ticket_buyer)):
    order = await resolve_order(str(order_id), buyer["id"], payload.outcome == "approve")
    if order is None:
        raise HTTPException(404, "Pedido de teste não encontrado")
    return order
