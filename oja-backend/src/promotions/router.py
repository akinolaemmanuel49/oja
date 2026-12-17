from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.dependencies import get_db, require_permission
from src.subscriptions.dependencies import require_feature
from src.promotions.schemas import (
    CouponCreate,
    CouponOut,
    ReferralCodeCreate,
    ReferralCodeOut,
    ValidateDiscountIn,
    ValidateDiscountOut,
)
from src.promotions.service import (
    create_coupon_service,
    create_referral_service,
    list_coupons_service,
    list_referrals_service,
    toggle_coupon_service,
    validate_discount_service,
)

promotions_router = APIRouter(prefix="/promotions", tags=["Promotions"])


def _tenant(current_user: dict) -> str:
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")
    return tenant_id


@promotions_router.post("/coupons", response_model=CouponOut, dependencies=[Depends(require_feature("promotions_coupons"))])
async def create_coupon(data: CouponCreate, current_user: dict = Depends(require_permission("promotions:write")), db: AsyncSession = Depends(get_db)):
    try:
        return await create_coupon_service(db, _tenant(current_user), data.model_dump())
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@promotions_router.get("/coupons", response_model=list[CouponOut])
async def list_coupons(storefront_id: Optional[str] = Query(None), current_user: dict = Depends(require_permission("promotions:read")), db: AsyncSession = Depends(get_db)):
    return await list_coupons_service(db, _tenant(current_user), storefront_id)


@promotions_router.patch("/coupons/{coupon_id}", response_model=CouponOut, dependencies=[Depends(require_feature("promotions_coupons"))])
async def toggle_coupon(coupon_id: str, is_active: bool = Query(True), current_user: dict = Depends(require_permission("promotions:write")), db: AsyncSession = Depends(get_db)):
    result = await toggle_coupon_service(db, _tenant(current_user), coupon_id, is_active)
    if not result:
        raise HTTPException(404, "Coupon not found")
    return result


@promotions_router.post("/referrals", response_model=ReferralCodeOut, dependencies=[Depends(require_feature("promotions_referrals"))])
async def create_referral(data: ReferralCodeCreate, current_user: dict = Depends(require_permission("promotions:write")), db: AsyncSession = Depends(get_db)):
    try:
        return await create_referral_service(db, _tenant(current_user), data.model_dump())
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@promotions_router.get("/referrals", response_model=list[ReferralCodeOut])
async def list_referrals(storefront_id: Optional[str] = Query(None), current_user: dict = Depends(require_permission("promotions:read")), db: AsyncSession = Depends(get_db)):
    return await list_referrals_service(db, _tenant(current_user), storefront_id)


@promotions_router.post("/validate", response_model=ValidateDiscountOut)
async def validate_discount(data: ValidateDiscountIn, db: AsyncSession = Depends(get_db)):
    result = await validate_discount_service(
        db, str(data.storefront_id), data.code, data.subtotal,
        str(data.customer_id) if data.customer_id else None, data.customer_email,
    )
    return ValidateDiscountOut(**{k: v for k, v in result.items() if not k.startswith("_")})
