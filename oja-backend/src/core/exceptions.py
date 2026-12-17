"""Application domain exceptions with structured HTTP status and error codes."""

from typing import Any, Dict, Optional


class AppError(Exception):
    """Base structured error raised across services and mapped cleanly by FastAPI."""

    status_code: int = 400
    code: str = "APP_ERROR"

    def __init__(
        self,
        message: str,
        *,
        status_code: Optional[int] = None,
        code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if code is not None:
            self.code = code
        self.details = details or {}


class ValidationError(AppError):
    status_code = 400
    code = "VALIDATION_ERROR"


class ForbiddenError(AppError):
    status_code = 403
    code = "FORBIDDEN"


class NotFoundError(AppError):
    status_code = 404
    code = "NOT_FOUND"


class ConflictError(AppError):
    status_code = 409
    code = "CONFLICT"


class QuotaExceededError(AppError):
    status_code = 402
    code = "QUOTA_EXCEEDED"


class FeatureNotAllowedError(AppError):
    status_code = 402
    code = "FEATURE_NOT_AVAILABLE"


class ExternalServiceError(AppError):
    status_code = 502
    code = "EXTERNAL_SERVICE_ERROR"
