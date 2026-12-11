"""Lightweight sliding-window in-memory rate limiter middleware."""

import time
from collections import defaultdict, deque
from typing import Deque, Dict, Tuple

from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from src.core.config import settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-IP sliding-window rate limiter with stricter limits for auth endpoints."""

    def __init__(
        self,
        app,
        *,
        window_seconds: int = 60,
        general_limit: int = 180,
        auth_limit: int = 30,
    ) -> None:
        super().__init__(app)
        self.window_seconds = window_seconds
        self.general_limit = general_limit
        self.auth_limit = auth_limit
        self._buckets: Dict[Tuple[str, str], Deque[float]] = defaultdict(deque)

    def _client_key(self, request: Request) -> str:
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    def _is_auth_path(self, path: str) -> bool:
        return (
            path.startswith("/auth")
            or path.startswith("/customers/login")
            or path.startswith("/customers/signup")
        )

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        if not settings.RATE_LIMIT_ENABLED:
            return await call_next(request)

        path = request.url.path
        if path in ("/health", "/health/ready") or request.method == "OPTIONS":
            return await call_next(request)

        bucket_type = "auth" if self._is_auth_path(path) else "general"
        limit = self.auth_limit if bucket_type == "auth" else self.general_limit
        key = (self._client_key(request), bucket_type)

        now = time.monotonic()
        cutoff = now - self.window_seconds
        q = self._buckets[key]
        while q and q[0] <= cutoff:
            q.popleft()

        if len(q) >= limit:
            retry_after = max(1, int(self.window_seconds - (now - q[0])))
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Rate limit exceeded. Please try again shortly.",
                    "code": "RATE_LIMITED",
                },
                headers={"Retry-After": str(retry_after)},
            )

        q.append(now)
        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(max(0, limit - len(q)))
        return response
