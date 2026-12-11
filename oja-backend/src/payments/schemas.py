"""Pydantic schemas for storefront payment / settlement configuration."""

from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class BankOut(BaseModel):
    """A Paystack settlement bank."""

    code: str
    name: str


class StorefrontPaymentUpdate(BaseModel):
    """Request to configure a storefront's Paystack subaccount settlement."""

    business_name: str = Field(..., min_length=1, max_length=255)
    bank_code: str = Field(..., min_length=1)
    account_number: str = Field(..., pattern=r"^\d{10}$")
    account_name: str = Field(..., min_length=1, max_length=255)


class StorefrontPaymentConfigOut(BaseModel):
    """Current settlement configuration for a storefront."""

    storefront_id: UUID
    business_name: str
    configured: bool
    paystack_available: bool
    subaccount_code: Optional[str] = None
    domain: Optional[str] = None
    bank_code: Optional[str] = None
    account_number_masked: Optional[str] = None
    account_name: Optional[str] = None