from fastapi import APIRouter, Depends, HTTPException, status
from auth.dependencies import get_current_organizer, get_current_user
from scr.schemas.tickets import (
    BatchCheckoutRequest,
    TicketCheckoutRequest,
    TicketCheckoutResponse,
    TicketResponse,
    TicketShareResponse,
    TicketValidateRequest,
    TicketValidationResponse
)
from scr.services.tickets_service import (
    SeatNotHeldError,
    TicketAlreadyUsedError,
    TicketCancelledError,
    TicketNotFoundError,
    checkout_ticket,
    checkout_tickets,
    get_ticket,
    list_user_tickets,
    share_ticket,
    validate_ticket
)


router = APIRouter(prefix="/tickets", tags=["tickets"])


@router.post("/checkout/batch", status_code=status.HTTP_201_CREATED)
async def checkout_batch(payload: BatchCheckoutRequest, current_user: dict = Depends(get_current_user)):
    try:
        return await checkout_tickets(payload.event_id, payload.seat_ids, current_user["id"], payload.expected_price)
    except SeatNotHeldError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error


@router.post("/checkout", response_model=TicketCheckoutResponse, status_code=status.HTTP_201_CREATED)
async def checkout(payload: TicketCheckoutRequest, current_user: dict = Depends(get_current_user)) -> TicketCheckoutResponse:
    try:
        return await checkout_ticket(payload.event_id, payload.seat_id, current_user["id"])
    except TicketNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except SeatNotHeldError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao processar compra do ingresso"
        ) from error


@router.get("/me", response_model=list[TicketResponse])
async def my_tickets(current_user: dict = Depends(get_current_user)) -> list[TicketResponse]:
    try:
        return await list_user_tickets(current_user["id"])
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar ingressos"
        ) from error


@router.get("/share/{ticket_code}", response_model=TicketShareResponse)
async def shared_ticket(ticket_code: str) -> TicketShareResponse:
    try:
        return await share_ticket(ticket_code)
    except TicketNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar ingresso compartilhado"
        ) from error


@router.get("/{ticket_id}", response_model=TicketResponse)
async def ticket_by_id(
    ticket_id: int, current_user: dict = Depends(get_current_user)
) -> TicketResponse:
    try:
        return await get_ticket(ticket_id, current_user["id"])
    except TicketNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar ingresso"
        ) from error


@router.post("/validate", response_model=TicketValidationResponse)
async def validate(payload: TicketValidateRequest, current_user: dict = Depends(get_current_organizer)) -> TicketValidationResponse:
    try:
        return await validate_ticket(payload.ticket_code, current_user["id"])
    except TicketNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except (TicketAlreadyUsedError, TicketCancelledError) as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao validar ingresso"
        ) from error
