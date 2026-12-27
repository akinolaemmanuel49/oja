"""Billing and tenant subscription API routes."""

from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.dependencies import get_current_user, get_db, require_permission
from src.subscriptions.schemas import (
    NotificationEmailsOut,
    NotificationEmailsUpdateIn,
    PlanChangeCheckOut,
    PlanOut,
    SubscriptionCancelOut,
    SubscriptionCheckoutIn,
    SubscriptionCheckoutOut,
    SubscriptionVerifyIn,
    TenantSubscriptionOut,
)
from src.subscriptions.service import (
    cancel_subscription_service,
    check_plan_change_service,
    get_tenant_notification_emails_service,
    get_tenant_subscription_service,
    initialize_subscription_checkout_service,
    list_plans_service,
    update_tenant_notification_emails_service,
    verify_subscription_checkout_service,
)
from src.users.service import get_user_by_id_service

subscriptions_router = APIRouter(prefix="/billing", tags=["Billing & Subscriptions"])


@subscriptions_router.get("/plans", response_model=List[PlanOut])
async def list_subscription_plans(
    db: AsyncSession = Depends(get_db),
):
    """List available subscription tiers (publicly readable for pricing comparison)."""
    return await list_plans_service(db)


@subscriptions_router.get("/subscription", response_model=TenantSubscriptionOut)
async def get_tenant_subscription(
    current_user: dict = Depends(require_permission("billing:read")),
    db: AsyncSession = Depends(get_db),
):
    """Return current tenant plan and live resource usage."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return await get_tenant_subscription_service(db, str(tenant_id))


@subscriptions_router.get("/plan-change-check", response_model=PlanChangeCheckOut)
async def check_plan_change(
    target_plan: Literal["free", "growth", "enterprise"] = Query(...),
    current_user: dict = Depends(require_permission("billing:read")),
    db: AsyncSession = Depends(get_db),
):
    """Check paid-plan switch locks and downgrade quota/feature conflicts."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return await check_plan_change_service(db, str(tenant_id), target_plan)


@subscriptions_router.post("/checkout", response_model=SubscriptionCheckoutOut)
async def create_subscription_checkout(
    data: SubscriptionCheckoutIn,
    current_user: dict = Depends(require_permission("billing:manage")),
    db: AsyncSession = Depends(get_db),
):
    """Initialize a Paystack plan upgrade/downgrade checkout."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")

    user_info = await get_user_by_id_service(str(current_user["user_id"]), db)
    user_email = user_info["user"]["email"]

    return await initialize_subscription_checkout_service(
        db,
        tenant_id=str(tenant_id),
        user_email=user_email,
        plan_code=data.plan_code,
        billing_interval=data.billing_interval,
    )


@subscriptions_router.post("/verify", response_model=TenantSubscriptionOut)
async def verify_subscription_checkout(
    data: SubscriptionVerifyIn,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Verify a Paystack subscription transaction after callback."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")

    return await verify_subscription_checkout_service(
        db,
        tenant_id=str(tenant_id),
        reference=data.reference,
        fallback_plan_code=data.plan_code,
        fallback_interval=data.billing_interval,
    )


@subscriptions_router.post("/cancel", response_model=SubscriptionCancelOut)
async def cancel_tenant_subscription(
    current_user: dict = Depends(require_permission("billing:manage")),
    db: AsyncSession = Depends(get_db),
):
    """Schedule cancellation of the tenant's active paid subscription."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return await cancel_subscription_service(db, str(tenant_id))


@subscriptions_router.get(
    "/notification-emails", response_model=NotificationEmailsOut
)
async def get_notification_emails(
    current_user: dict = Depends(require_permission("billing:read")),
    db: AsyncSession = Depends(get_db),
):
    """Return the workspace's feature & platform alert email recipients."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return await get_tenant_notification_emails_service(db, str(tenant_id))


@subscriptions_router.put(
    "/notification-emails", response_model=NotificationEmailsOut
)
async def update_notification_emails(
    data: NotificationEmailsUpdateIn,
    current_user: dict = Depends(require_permission("billing:manage")),
    db: AsyncSession = Depends(get_db),
):
    """Update the primary alert email and up to 2 extra recipients."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return await update_tenant_notification_emails_service(
        db,
        str(tenant_id),
        str(data.primary_email),
        [str(e) for e in data.extra_emails],
    )
