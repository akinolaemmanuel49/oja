from datetime import datetime
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class CouponCreate(BaseModel):
    storefront_id: Optional[UUID] = None
    code: str = Field(..., min_length=2, max_length=50, pattern=r"^[A-Za-z0-9_-]+$")
    name: Optional[str] = None
    description: Optional[str] = None
    discount_type: Literal["percentage", "fixed"]
    discount_value: float = Field(..., gt=0)
    currency: str = "NGN"
    min_order_amount: Optional[float] = None
    max_discount_amount: Optional[float] = None
    max_redemptions: Optional[int] = None
    max_redemptions_per_customer: Optional[int] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    is_active: bool = True


class CouponOut(BaseModel):
    id: UUID
    tenant_id: UUID
    storefront_id: Optional[UUID] = None
    code: str
    name: Optional[str] = None
    description: Optional[str] = None
    discount_type: str
    discount_value: float
    currency: str
    min_order_amount: Optional[float] = None
    max_discount_amount: Optional[float] = None
    max_redemptions: Optional[int] = None
    max_redemptions_per_customer: Optional[int] = None
    redeemed_count: int
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    is_active: bool


class ValidateDiscountIn(BaseModel):
    storefront_id: UUID
    code: str
    subtotal: float = Field(..., gt=0)
    customer_id: Optional[UUID] = None
    customer_email: Optional[str] = None


class ValidateDiscountOut(BaseModel):
    valid: bool
    code: str
    discount_type: str
    discount_amount: float
    total: float
    message: str
    kind: str  # coupon|referral


class ReferralCodeCreate(BaseModel):
    storefront_id: Optional[UUID] = None
    code: str = Field(..., min_length=2, max_length=50, pattern=r"^[A-Za-z0-9_-]+$")
    owner_customer_id: Optional[UUID] = None
    owner_email: Optional[str] = None
    reward_type: Literal["percentage", "fixed"] = "percentage"
    reward_value: float = Field(default=0, ge=0)
    referee_discount_type: Optional[Literal["percentage", "fixed"]] = None
    referee_discount_value: Optional[float] = None
    max_redemptions: Optional[int] = None
    is_active: bool = True


class ReferralCodeOut(BaseModel):
    id: UUID
    tenant_id: UUID
    storefront_id: Optional[UUID] = None
    code: str
    owner_customer_id: Optional[UUID] = None
    owner_email: Optional[str] = None
    reward_type: str
    reward_value: float
    referee_discount_type: Optional[str] = None
    referee_discount_value: Optional[float] = None
    max_redemptions: Optional[int] = None
    redeemed_count: int
    is_active: bool
