from fastapi import APIRouter, Depends, HTTPException, status
from auth.dependencies import get_current_organizer
from scr.repository.events_repository import EventConflictError, EventNotFoundError, EventOwnershipError
from scr.schemas.events import EventCreateRequest, EventResponse, EventUpdateRequest
from scr.services.events_services import (
    create_event,
    cancel_event,
    get_event,
    list_events,
    list_events_by_organizer,
    update_event
)


router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
async def all_events() -> list[EventResponse]:
    try:
        return await list_events()
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar eventos",
        ) from error


@router.get("/organizer/{organizer_id}", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
async def events_by_organizer(organizer_id: int) -> list[EventResponse]:
    try:
        return await list_events_by_organizer(organizer_id)
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar eventos do organizador",
        ) from error


@router.get("/mine", response_model=list[EventResponse])
async def my_events(current_user: dict = Depends(get_current_organizer)):
    return await list_events_by_organizer(current_user["id"], include_cancelled=True)


@router.get("/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
async def event_by_id(event_id: int) -> EventResponse:
    try:
        return await get_event(event_id)
    except EventNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao buscar evento",
        ) from error


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
async def create_event_route(payload: EventCreateRequest, current_user: dict = Depends(get_current_organizer)) -> EventResponse:
    try:
        data = payload.model_dump()
        data["organizer_id"] = current_user["id"]
        return await create_event(data)
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno ao criar evento"
        ) from error


@router.put("/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
async def update_event_route(event_id: int, payload: EventUpdateRequest, current_user: dict = Depends(get_current_organizer)) -> EventResponse:
    data = payload.model_dump(exclude_unset=True)
    data = {key: value for key, value in data.items() if value is not None or key in {"description", "poster_url", "tmdb_id"}}
    try:
        return await update_event(event_id, current_user["id"], data)
    except EventNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except EventOwnershipError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error
    except EventConflictError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.delete("/{event_id}", status_code=status.HTTP_200_OK)
async def cancel_event_route(event_id: int, current_user: dict = Depends(get_current_organizer)):
    try:
        return await cancel_event(event_id, current_user["id"])
    except EventNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except EventOwnershipError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error
