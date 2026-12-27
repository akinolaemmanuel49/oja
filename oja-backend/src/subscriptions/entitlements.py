"""Declarative plan feature registry and entitlement resolution helpers."""

from dataclasses import dataclass
from typing import Dict, List, Literal, Optional

from src.core.exceptions import FeatureNotAllowedError

PlanCode = Literal["free", "growth", "enterprise"]

PLAN_RANK: Dict[str, int] = {
    "free": 0,
    "growth": 1,
    "enterprise": 2,
}

FeatureCode = Literal[
    "custom_seo",
    "promotions_coupons",
    "promotions_referrals",
    "commerce_analytics",
    "mailing_list",
    "custom_pages",
    "paystack_subaccounts",
    "custom_domains",
]


@dataclass(frozen=True)
class FeatureDefinition:
    code: FeatureCode
    label: str
    description: str
    min_plan: PlanCode
    category: Literal["marketing", "analytics", "storefront", "payments"]


FEATURE_REGISTRY: Dict[FeatureCode, FeatureDefinition] = {
    "custom_seo": FeatureDefinition(
        code="custom_seo",
        label="Custom Storefront SEO",
        description="Edit meta title, description, social OG image, and favicon per storefront.",
        min_plan="growth",
        category="storefront",
    ),
    "promotions_coupons": FeatureDefinition(
        code="promotions_coupons",
        label="Coupon Codes",
        description="Create and manage percentage or fixed-amount promo codes.",
        min_plan="growth",
        category="marketing",
    ),
    "promotions_referrals": FeatureDefinition(
        code="promotions_referrals",
        label="Referral Codes",
        description="Launch customer referral codes with automatic reward tracking.",
        min_plan="growth",
        category="marketing",
    ),
    "commerce_analytics": FeatureDefinition(
        code="commerce_analytics",
        label="Commerce Analytics",
        description="Track revenue over time, product views, top sellers, and recommendations.",
        min_plan="growth",
        category="analytics",
    ),
    "mailing_list": FeatureDefinition(
        code="mailing_list",
        label="Mailing List",
        description="Collect and manage storefront newsletter subscribers.",
        min_plan="growth",
        category="marketing",
    ),
    "custom_pages": FeatureDefinition(
        code="custom_pages",
        label="Multiple Custom Pages",
        description="Publish more than one custom page in Storefront Studio.",
        min_plan="growth",
        category="storefront",
    ),
    "paystack_subaccounts": FeatureDefinition(
        code="paystack_subaccounts",
        label="Dedicated Paystack Subaccounts",
        description="Configure dedicated bank settlement subaccounts per storefront.",
        min_plan="enterprise",
        category="payments",
    ),
    "custom_domains": FeatureDefinition(
        code="custom_domains",
        label="Custom Domains",
        description="Connect a custom domain name to your storefront.",
        min_plan="enterprise",
        category="storefront",
    ),
}

ACTIVE_SUBSCRIPTION_STATUSES = {"active", "trialing"}


def effective_plan_code(plan_code: str, status: str) -> str:
    """Fall back to the free tier when a subscription is no longer active."""
    if status not in ACTIVE_SUBSCRIPTION_STATUSES:
        return "free"
    return plan_code if plan_code in PLAN_RANK else "free"


def resolve_entitlements(
    plan_code: str,
    *,
    status: str = "active",
    overrides: Optional[Dict[str, bool]] = None,
    global_flags: Optional[Dict[str, bool]] = None,
) -> Dict[str, bool]:
    """Compute boolean entitlements for every registered feature."""
    eff_code = effective_plan_code(plan_code, status)
    tenant_rank = PLAN_RANK.get(eff_code, 0)
    entitlements: Dict[str, bool] = {
        code: tenant_rank >= PLAN_RANK[defn.min_plan]
        for code, defn in FEATURE_REGISTRY.items()
    }
    if overrides:
        for code, allowed in overrides.items():
            if code in entitlements:
                entitlements[code] = bool(allowed)
    if global_flags:
        for code, enabled in global_flags.items():
            if code in entitlements and enabled is False:
                entitlements[code] = False
    return entitlements


def check_feature_access(
    *,
    feature: FeatureCode,
    plan_code: str,
    plan_name: str,
    status: str = "active",
    overrides: Optional[Dict[str, bool]] = None,
    global_flags: Optional[Dict[str, bool]] = None,
) -> None:
    """Raise FeatureNotAllowedError if the tenant cannot use `feature`."""
    defn = FEATURE_REGISTRY[feature]
    if global_flags and global_flags.get(feature) is False:
        raise FeatureNotAllowedError(
            f"{defn.label} is currently disabled platform-wide by an administrator.",
            details={
                "feature": defn.code,
                "feature_label": defn.label,
                "plan_code": plan_code,
                "required_plan": defn.min_plan,
                "disabled_globally": True,
            },
        )
    entitlements = resolve_entitlements(
        plan_code, status=status, overrides=overrides, global_flags=global_flags
    )
    if entitlements.get(feature, False):
        return

    required_label = defn.min_plan.capitalize()
    raise FeatureNotAllowedError(
        f"{defn.label} requires the {required_label} plan or higher (current plan: {plan_name}). Upgrade in Billing to unlock this feature.",
        details={
            "feature": defn.code,
            "feature_label": defn.label,
            "plan_code": plan_code,
            "required_plan": defn.min_plan,
        },
    )


def list_feature_catalog() -> List[Dict[str, str]]:
    """Return metadata for all registered features."""
    return [
        {
            "code": defn.code,
            "label": defn.label,
            "description": defn.description,
            "min_plan": defn.min_plan,
            "category": defn.category,
        }
        for defn in FEATURE_REGISTRY.values()
    ]
