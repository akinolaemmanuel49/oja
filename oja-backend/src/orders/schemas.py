"""
Pydantic schemas for orders / checkout.
"""

from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class CheckoutGuest(BaseModel):
    """Guest checkout details (used when no customer session is present)."""

    email: EmailStr
    name: Optional[str] = None


class OrderItemOut(BaseModel):
    id: UUID
    product_id: UUID
    variant_id: Optional[UUID] = None
    product_name: str
    variant_label: Optional[str] = None
    main_image_url: Optional[str] = None
    unit_price: float
    current_unit_price: Optional[float] = None
    quantity: int
    subtotal: float


class OrderOut(BaseModel):
    id: UUID
    order_number: str
    status: str
    subtotal: float
    shipping_fee: float
    total: float
    currency: str
    discount_amount: float = 0
    discount_code: Optional[str] = None
    created_at: datetime
    items: List[OrderItemOut] = []


class FeeEstimateOut(BaseModel):
    net_amount: float
    processing_fee: float
    total: float
    currency: str = "NGN"


class CheckoutResult(BaseModel):
    order_id: UUID
    order_number: str
    status: str
    processing_fee: float = 0.0
    total: float
    currency: str
    authorization_url: Optional[str] = None
    reference: Optional[str] = None


class PaymentVerifyBody(BaseModel):
    reference: str = Field(..., min_length=3)


class PaymentVerifyOut(BaseModel):
    order_id: UUID
    order_number: str
    status: str
    message: str


class StorefrontOrderOut(BaseModel):
    """Order detail for storefront staff (dashboard order management)."""

    id: UUID
    order_number: str
    status: str
    subtotal: float
    shipping_fee: float
    total: float
    currency: str
    created_at: datetime
    updated_at: Optional[datetime] = None
    customer_email: Optional[str] = None
    customer_name: Optional[str] = None
    payment_reference: Optional[str] = None
    payment_gateway: Optional[str] = None
    payment_domain: Optional[str] = None
    note: Optional[str] = None
    discount_amount: float = 0
    discount_code: Optional[str] = None
    discount_type: Optional[str] = None
    referral_code: Optional[str] = None
    storefront_id: UUID
    storefront_name: Optional[str] = None
    storefront_slug: Optional[str] = None
    item_count: int = 0
    items: List[OrderItemOut] = []


class OrderStatusUpdate(BaseModel):
    """Request to update an order's status (storefront staff)."""

    status: Literal[
        "pending", "paid", "processing", "completed", "cancelled", "failed"
    ]
    note: Optional[str] = None