"""Storefront payment / Paystack settlement routes (dashboard)."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.dependencies import get_db, require_permission
from src.subscriptions.dependencies import require_feature
from src.payments.schemas import (
    BankOut,
    StorefrontPaymentConfigOut,
    StorefrontPaymentUpdate,
)
from src.payments.service import (
    get_storefront_payments_service,
    list_banks_service,
    update_storefront_payments_service,
)

payment_router = APIRouter(prefix="/storefronts", tags=["Storefronts - Payments"])


@payment_router.get(
    "/{storefront_id}/payments/banks", response_model=List[BankOut]
)
async def list_paystack_banks(
    current_user: dict = Depends(require_permission("storefronts:read")),
):
    """List settlement banks available for a storefront's subaccount."""
    try:
        return await list_banks_service()
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e)) from e


@payment_router.get(
    "/{storefront_id}/payments", response_model=StorefrontPaymentConfigOut
)
async def get_storefront_payments(
    storefront_id: str,
    current_user: dict = Depends(require_permission("storefronts:read")),
    db: AsyncSession = Depends(get_db),
):
    """Return a storefront's current settlement configuration."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")
    try:
        return await get_storefront_payments_service(db, tenant_id, storefront_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@payment_router.put(
    "/{storefront_id}/payments",
    response_model=StorefrontPaymentConfigOut,
    dependencies=[Depends(require_feature("paystack_subaccounts"))],
)
async def update_storefront_payments(
    storefront_id: str,
    data: StorefrontPaymentUpdate,
    current_user: dict = Depends(require_permission("storefronts:update")),
    db: AsyncSession = Depends(get_db),
):
    """Create or refresh the Paystack subaccount for a storefront."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")
    try:
        return await update_storefront_payments_service(
            db, tenant_id, storefront_id, data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e