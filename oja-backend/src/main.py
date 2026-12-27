from contextlib import asynccontextmanager
import logging

from asyncpg.exceptions import ForeignKeyViolationError, UniqueViolationError
from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.exceptions import HTTPException as StarletteHTTPException

from src.admin import admin_router
from src.admin.auth import ensure_default_platform_admin
from src.analytics.router import analytics_router
from src.auth.router import auth_router
from src.carts.router import cart_router
from src.channels.router import channels_router
from src.core.config import settings
from src.core.dependencies import get_db
from src.core.exceptions import AppError
from src.core.logging import configure_logging
from src.customers.router import customer_router
from src.database.engine import engine
from src.groups.router import group_router
from src.mailing.router import mailing_router
from src.middleware.rate_limit import RateLimitMiddleware
from src.middleware.request_context import RequestContextMiddleware
from src.middleware.wildcard_cors_middleware import WildcardCORSMiddleware
from src.orders.router import order_router
from src.promotions.router import promotions_router
from src.payments.router import payment_router
from src.payments.webhooks import webhook_router
from src.permissions.router import permissions_router
from src.products.router import products_router
from src.storefront_products.router import (
    storefront_products_public_router,
    storefront_products_router,
)
from src.storefronts.router import storefront_public_router, storefront_router
from src.subscriptions.router import subscriptions_router
from src.support.router import support_router
from src.users.router import user_router

configure_logging(level=settings.LOG_LEVEL, json_logs=settings.is_production)
logger = logging.getLogger("oja.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.connect() as conn:
        await conn.execute(text("SELECT 1"))
    async with AsyncSession(engine) as db:
        await ensure_default_platform_admin(db)
    yield
    await engine.dispose()


app = FastAPI(
    title="Oja Backend",
    description="Oja Backend API",
    version="0.1.0",
    contact={
        "name": "Oja Backend Team",
        "email": "biteatertest+oja-backend@gmail.com",
    },
    license_info={
        "name": "MIT License",
        "url": "https://opensource.org/licenses/MIT",
    },
    lifespan=lifespan,
    responses={
        400: {"description": "Bad request"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not found"},
        500: {"description": "Internal server error"},
    },
)

origins = settings.ALLOWED_ORIGINS

# Middleware (outermost runs first: RequestContext -> RateLimit -> CORS)
app.add_middleware(
    WildcardCORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(
    RateLimitMiddleware,
    general_limit=settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
    auth_limit=settings.RATE_LIMIT_AUTH_PER_MINUTE,
)
app.add_middleware(RequestContextMiddleware)


# Custom exception handlers
@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    request_id = getattr(request.state, "request_id", None)
    payload = {
        "detail": exc.message,
        "code": exc.code,
        "request_id": request_id,
    }
    if exc.details:
        payload["details"] = exc.details
    return JSONResponse(status_code=exc.status_code, content=payload)
@app.exception_handler(IntegrityError)
async def integrity_error_handler(_: Request, exc: IntegrityError):
    original_exc = exc.orig
    if isinstance(original_exc, ForeignKeyViolationError):
        detail = "Resource not found"
        if "user_permissions_user_id_fkey" in str(original_exc):
            detail = "User or permission does not exist"
    elif isinstance(original_exc, UniqueViolationError):
        detail = "Resource already exists"
        if "users_email_key" in str(original_exc):
            detail = "Email address already registered"
        elif "storefronts_slug_key" in str(original_exc):
            detail = "Storefront slug already taken"
        elif "storefronts_tenant_id_name_key" in str(original_exc):
            detail = "Storefront name already taken"

        return JSONResponse(status_code=409, content={"detail": detail})

    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.exception_handler(ValueError)
async def value_error_handler(_: Request, exc: ValueError):
    if "Invalid credentials" in str(exc):
        return JSONResponse(status_code=401, content={"detail": "Invalid credentials"})
    elif "User is deleted" in str(exc):
        return JSONResponse(status_code=404, content={"detail": "User not found"})
    return JSONResponse(status_code=400, content={"detail": "Bad request"})


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=exc.headers if exc.headers else {},
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    request_id = getattr(request.state, "request_id", None)
    logger.exception("Unhandled error (request_id=%s): %s", request_id, exc)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "code": "INTERNAL_ERROR",
            "request_id": request_id,
        },
    )


# Register routes
# Auth routes
app.include_router(auth_router, dependencies=[Depends(get_db)])
# User routes
app.include_router(user_router, dependencies=[Depends(get_db)])
# Permissions routes
app.include_router(permissions_router, dependencies=[Depends(get_db)])
# Storefront routes
app.include_router(storefront_router, dependencies=[Depends(get_db)])
# Product routes
app.include_router(products_router, dependencies=[Depends(get_db)])
# Group routes
app.include_router(group_router, dependencies=[Depends(get_db)])
# Analytics routes
app.include_router(analytics_router, dependencies=[Depends(get_db)])
app.include_router(channels_router, dependencies=[Depends(get_db)])
app.include_router(mailing_router, dependencies=[Depends(get_db)])
app.include_router(promotions_router, dependencies=[Depends(get_db)])
app.include_router(support_router, dependencies=[Depends(get_db)])
# Storefront Products routes
app.include_router(storefront_products_router, dependencies=[Depends(get_db)])
# Storefront Public routes
app.include_router(storefront_public_router, dependencies=[Depends(get_db)])
# Storefront Products Public routes
app.include_router(storefront_products_public_router, dependencies=[Depends(get_db)])
# Customer (storefront membership) routes
app.include_router(customer_router, dependencies=[Depends(get_db)])
# Cart routes
app.include_router(cart_router, dependencies=[Depends(get_db)])
# Order / checkout routes
app.include_router(order_router, dependencies=[Depends(get_db)])
# Storefront payment routes
app.include_router(payment_router, dependencies=[Depends(get_db)])
# Billing & Subscriptions routes
app.include_router(subscriptions_router, dependencies=[Depends(get_db)])
# Paystack webhook routes
app.include_router(webhook_router, dependencies=[Depends(get_db)])
# Platform Admin routes
app.include_router(admin_router, dependencies=[Depends(get_db)])


@app.get("/health")
async def health_check():
    return {"status": "ok"}


@app.get("/health/ready")
async def readiness_check():
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except Exception as exc:
        logger.error("Readiness check failed: %s", exc)
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "database": "unreachable"},
        )
