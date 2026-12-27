from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class AdminLoginIn(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class PlatformAdminOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool
    last_login_at: Optional[datetime] = None


class AdminOverviewOut(BaseModel):
    total_tenants: int
    suspended_tenants: int
    active_storefronts: int
    total_storefronts: int
    total_orders: int
    paid_gmv: float
    platform_customers: int
    open_platform_tickets: int


class AdminFeatureFlagOut(BaseModel):
    code: str
    label: str
    description: str
    min_plan: str
    category: str
    is_globally_enabled: bool
    is_beta: bool = False
    beta_plan_code: Optional[str] = None
    beta_tenant_ids: List[str] = Field(default_factory=list)


class AdminFeatureFlagUpdateIn(BaseModel):
    is_globally_enabled: Optional[bool] = None
    is_beta: Optional[bool] = None
    beta_plan_code: Optional[Literal["free", "growth", "enterprise"]] = None
    beta_tenant_ids: Optional[List[str]] = None


class AdminPlanOut(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    price_monthly_kobo: int
    price_yearly_kobo: int
    currency: str
    max_storefronts: int
    max_products: int
    max_team_members: int
    platform_fee_bps: int
    features: List[str] = Field(default_factory=list)
    entitlement_codes: List[str] = Field(default_factory=list)
    is_active: bool


class AdminPlanUpdateIn(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = None
    price_monthly_kobo: Optional[int] = Field(default=None, ge=0)
    price_yearly_kobo: Optional[int] = Field(default=None, ge=0)
    max_storefronts: Optional[int] = None
    max_products: Optional[int] = None
    max_team_members: Optional[int] = None
    platform_fee_bps: Optional[int] = Field(default=None, ge=0, le=5000)
    features: Optional[List[str]] = None
    entitlement_codes: Optional[List[str]] = None
    is_active: Optional[bool] = None


class AdminTenantOut(BaseModel):
    id: UUID
    name: str
    is_suspended: bool
    plan_code: str
    plan_name: str
    subscription_status: str
    storefronts_count: int
    products_count: int
    team_members_count: int
    feature_overrides: Dict[str, bool] = Field(default_factory=dict)
    created_at: datetime


class AdminTenantUpdateIn(BaseModel):
    is_suspended: Optional[bool] = None
    plan_code: Optional[str] = None
    subscription_status: Optional[
        Literal["active", "trialing", "past_due", "canceled"]
    ] = None
    feature_overrides: Optional[Dict[str, Optional[bool]]] = None


class AdminStorefrontOut(BaseModel):
    id: UUID
    tenant_id: UUID
    tenant_name: str
    name: str
    slug: str
    domain: Optional[str] = None
    status: str
    orders_count: int
    created_at: datetime


class AdminStorefrontUpdateIn(BaseModel):
    status: Literal["active", "inactive", "pending"]


class AdminCustomerSummaryOut(BaseModel):
    email: str
    platform_customer_id: Optional[UUID] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    has_oja_account: bool
    orders_count: int
    total_spent: float
    storefronts_count: int
    last_order_at: Optional[datetime] = None


class AdminCustomerOrderItemOut(BaseModel):
    id: UUID
    product_name: str
    variant_label: Optional[str] = None
    unit_price: float
    quantity: int
    subtotal: float


class AdminCustomerOrderOut(BaseModel):
    id: UUID
    order_number: str
    storefront_id: UUID
    storefront_name: str
    storefront_slug: str
    tenant_name: str
    status: str
    total: float
    currency: str
    customer_email: Optional[str] = None
    customer_name: Optional[str] = None
    is_guest_order: bool
    created_at: datetime
    items: List[AdminCustomerOrderItemOut] = Field(default_factory=list)


class AdminTicketStatusUpdateIn(BaseModel):
    status: Literal["open", "in_progress", "resolved", "closed"]


class AdminTicketReplyIn(BaseModel):
    body: str = Field(..., min_length=1, max_length=4000)


class PaginatedAdminResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
