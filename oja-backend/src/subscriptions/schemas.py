"""Pydantic schemas for subscription plans, tenant usage, and billing flows."""

from datetime import datetime
from typing import Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class FeatureMetaOut(BaseModel):
    code: str
    label: str
    description: str
    min_plan: str
    category: str


class PlanOut(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    price_monthly_kobo: int
    price_yearly_kobo: int
    currency: str = "NGN"
    max_storefronts: int
    max_products: int
    max_team_members: int
    platform_fee_bps: int
    features: List[str] = Field(default_factory=list)
    entitlements: Dict[str, bool] = Field(default_factory=dict)
    is_active: bool = True


class UsageMetricOut(BaseModel):
    used: int
    limit: int
    unlimited: bool = False


class TenantUsageOut(BaseModel):
    storefronts: UsageMetricOut
    products: UsageMetricOut
    team_members: UsageMetricOut


class TenantSubscriptionOut(BaseModel):
    id: UUID
    tenant_id: UUID
    plan_code: str
    plan_name: str
    status: str
    billing_interval: Literal["monthly", "yearly"]
    current_period_start: Optional[datetime] = None
    current_period_end: Optional[datetime] = None
    cancel_at_period_end: bool = False
    platform_fee_bps: int
    entitlements: Dict[str, bool] = Field(default_factory=dict)
    globally_disabled_features: List[str] = Field(default_factory=list)
    feature_catalog: List[FeatureMetaOut] = Field(default_factory=list)
    plan: PlanOut
    usage: TenantUsageOut


class SubscriptionCheckoutIn(BaseModel):
    plan_code: Literal["free", "growth", "enterprise"]
    billing_interval: Literal["monthly", "yearly"] = "monthly"


class SubscriptionCheckoutOut(BaseModel):
    plan_code: str
    billing_interval: Literal["monthly", "yearly"]
    reference: str
    authorization_url: Optional[str] = None
    dev_auto_activated: bool = False
    message: str


class SubscriptionVerifyIn(BaseModel):
    reference: str = Field(..., min_length=1)
    plan_code: Optional[Literal["free", "growth", "enterprise"]] = None
    billing_interval: Optional[Literal["monthly", "yearly"]] = None


class SubscriptionCancelOut(BaseModel):
    status: str
    cancel_at_period_end: bool
    message: str


class NotificationEmailsOut(BaseModel):
    primary_email: Optional[str] = None
    extra_emails: List[str] = Field(default_factory=list)
    owner_email: Optional[str] = None
    effective_emails: List[str] = Field(default_factory=list)


class NotificationEmailsUpdateIn(BaseModel):
    primary_email: EmailStr
    extra_emails: List[EmailStr] = Field(default_factory=list, max_length=2)


class PlanConflictOut(BaseModel):
    kind: Literal["quota", "feature"]
    code: str
    label: str
    detail: str


class PlanChangeCheckOut(BaseModel):
    current_plan_code: str
    target_plan_code: str
    direction: Literal["upgrade", "downgrade", "same"]
    allowed: bool
    blocked_by_active_paid_plan: bool
    has_warnings: bool = False
    quota_conflicts: List[PlanConflictOut] = Field(default_factory=list)
    feature_conflicts: List[PlanConflictOut] = Field(default_factory=list)
    summary: str
