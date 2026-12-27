"""
Pydantic schemas for the storefront-related operations.

Storefronts allow users to create and manage their own storefronts, which can be used to sell products and services. Storefronts can be created, updated, and deleted using the provided schemas.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class StorefrontCreate(BaseModel):
    """
    Schema for creating a new storefront.
    """

    name: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=1, max_length=255, pattern=r"^[a-z0-9-]+$")
    domain: Optional[str] = None
    status: str = Field(default="inactive", pattern="^(active|inactive)$")
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    og_image: Optional[str] = None
    favicon: Optional[str] = None


class StorefrontUpdate(BaseModel):
    """
    Schema for updating an existing storefront.
    """

    name: Optional[str] = None
    slug: Optional[str] = None
    domain: Optional[str] = None
    status: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    og_image: Optional[str] = None
    favicon: Optional[str] = None


class StorefrontOut(BaseModel):
    """
    Schema for representing a storefront.
    """

    id: UUID
    tenant_id: UUID
    name: str
    slug: str
    slug_updated_at: Optional[datetime] = None
    domain: Optional[str]
    status: str
    design_config: Optional[dict]
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    og_image: Optional[str] = None
    favicon: Optional[str] = None
    paystack_subaccount_code: Optional[str] = None
    unpublish_scheduled_at: Optional[datetime] = None
    unpublish_reason: Optional[str] = None
    promotions_coupons_enabled: bool = True
    promotions_referrals_enabled: bool = True
    deleted_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class StorefrontChecklistItemOut(BaseModel):
    key: str
    label: str
    completed: bool
    critical: bool = False
    detail: str


class StorefrontChecklistOut(BaseModel):
    storefront_id: UUID
    status: str
    ready_to_publish: bool
    critical_failures: List[str] = Field(default_factory=list)
    non_critical_failures: List[str] = Field(default_factory=list)
    unpublish_scheduled_at: Optional[datetime] = None
    unpublish_reason: Optional[str] = None
    items: List[StorefrontChecklistItemOut] = Field(default_factory=list)


class SaveDesignRequest(BaseModel):
    """
    Request to save a storefront's design configuration
    """

    design_config: Dict[str, Any]


class DesignConfigResponse(BaseModel):
    """
    Response containing the design configuration
    """

    design_config: Optional[Dict[str, Any]]
