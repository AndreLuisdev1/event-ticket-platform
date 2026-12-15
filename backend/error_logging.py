import json
import logging
import traceback

from fastapi import Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


logger = logging.getLogger("uvicorn.error")


def log_failure(request: Request, error: Exception, status_code: int):
    cause = error.__cause__ or error
    frames = traceback.extract_tb(cause.__traceback__)
    logger.error(json.dumps({
        "event": "request_failed",
        "method": request.method,
        "route": getattr(request.scope.get("route"), "path", None),
        "status": status_code,
        "error_type": type(cause).__name__,
        "stack": [{"function": frame.name, "line": frame.lineno} for frame in frames],
    }))


async def log_http_error(request: Request, error: HTTPException):
    if error.status_code >= 500:
        log_failure(request, error, error.status_code)
    return await http_exception_handler(request, error)


async def log_unhandled_error(request: Request, call_next):
    try:
        return await call_next(request)
    except Exception as error:
        log_failure(request, error, 500)
        return JSONResponse({"detail": "Erro interno do servidor"}, status_code=500)
