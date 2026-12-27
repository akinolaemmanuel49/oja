"""Subscription plans, tenant quota enforcement, and Paystack billing service."""

import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional

import httpx
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.core.exceptions import (
    ExternalServiceError,
    NotFoundError,
    QuotaExceededError,
    ValidationError,
)
from src.payments.service import paystack_configured
from src.subscriptions.entitlements import (
    ACTIVE_SUBSCRIPTION_STATUSES,
    FEATURE_REGISTRY,
    PLAN_RANK,
    FeatureCode,
    check_feature_access,
    effective_plan_code,
    list_feature_catalog,
    resolve_entitlements,
)
from src.subscriptions.schemas import (
    FeatureMetaOut,
    PlanChangeCheckOut,
    PlanConflictOut,
    PlanOut,
    SubscriptionCancelOut,
    SubscriptionCheckoutOut,
    TenantSubscriptionOut,
    TenantUsageOut,
    UsageMetricOut,
)

logger = logging.getLogger("oja.subscriptions")
PAYSTACK_TIMEOUT = httpx.Timeout(20.0)

QuotaResource = Literal["storefronts", "products", "team_members"]

LIST_PLANS_QUERY = text("""
    SELECT code, name, description, price_monthly_kobo, price_yearly_kobo,
           currency, paystack_plan_code_monthly, paystack_plan_code_yearly,
           max_storefronts, max_products, max_team_members,
           platform_fee_bps, features, entitlement_codes, is_active
    FROM subscription_plans
    WHERE is_active = TRUE
    ORDER BY price_monthly_kobo ASC
""")

GET_PLAN_QUERY = text("""
    SELECT code, name, description, price_monthly_kobo, price_yearly_kobo,
           currency, paystack_plan_code_monthly, paystack_plan_code_yearly,
           max_storefronts, max_products, max_team_members,
           platform_fee_bps, features, entitlement_codes, is_active
    FROM subscription_plans
    WHERE code = :plan_code AND is_active = TRUE
    LIMIT 1
""")

ENSURE_SUBSCRIPTION_QUERY = text("""
    INSERT INTO tenant_subscriptions (tenant_id, plan_code, status, billing_interval)
    VALUES (:tenant_id, 'free', 'active', 'monthly')
    ON CONFLICT (tenant_id) DO NOTHING
""")

GET_TENANT_SUBSCRIPTION_QUERY = text("""
    SELECT ts.id, ts.tenant_id, ts.plan_code, ts.status, ts.billing_interval,
           ts.paystack_customer_code, ts.paystack_subscription_code,
           ts.paystack_email_token, ts.last_payment_reference,
           ts.current_period_start, ts.current_period_end, ts.cancel_at_period_end,
           sp.name AS plan_name, sp.description AS plan_description,
           sp.price_monthly_kobo, sp.price_yearly_kobo, sp.currency,
           sp.max_storefronts, sp.max_products, sp.max_team_members,
           sp.platform_fee_bps, sp.features, sp.entitlement_codes, sp.is_active
    FROM tenant_subscriptions ts
    INNER JOIN subscription_plans sp ON sp.code = ts.plan_code
    WHERE ts.tenant_id = :tenant_id
    LIMIT 1
""")

GET_TENANT_USAGE_COUNTS_QUERY = text("""
    SELECT
        (SELECT COUNT(*) FROM storefronts
         WHERE tenant_id = :tenant_id AND status != 'deleted' AND deleted_at IS NULL) AS storefronts_count,
        (SELECT COUNT(*) FROM products
         WHERE tenant_id = :tenant_id) AS products_count,
        (SELECT COUNT(*) FROM users
         WHERE tenant_id = :tenant_id AND is_active = TRUE) AS team_members_count
""")

ACTIVATE_SUBSCRIPTION_QUERY = text("""
    INSERT INTO tenant_subscriptions (
        tenant_id, plan_code, status, billing_interval,
        paystack_customer_code, paystack_subscription_code, paystack_email_token,
        last_payment_reference, current_period_start, current_period_end,
        cancel_at_period_end, updated_at
    )
    VALUES (
        :tenant_id, :plan_code, :status, :billing_interval,
        :paystack_customer_code, :paystack_subscription_code, :paystack_email_token,
        :last_payment_reference, :period_start, :period_end,
        FALSE, NOW()
    )
    ON CONFLICT (tenant_id) DO UPDATE SET
        plan_code = EXCLUDED.plan_code,
        status = EXCLUDED.status,
        billing_interval = EXCLUDED.billing_interval,
        paystack_customer_code = COALESCE(EXCLUDED.paystack_customer_code, tenant_subscriptions.paystack_customer_code),
        paystack_subscription_code = COALESCE(EXCLUDED.paystack_subscription_code, tenant_subscriptions.paystack_subscription_code),
        paystack_email_token = COALESCE(EXCLUDED.paystack_email_token, tenant_subscriptions.paystack_email_token),
        last_payment_reference = COALESCE(EXCLUDED.last_payment_reference, tenant_subscriptions.last_payment_reference),
        current_period_start = EXCLUDED.current_period_start,
        current_period_end = EXCLUDED.current_period_end,
        cancel_at_period_end = FALSE,
        updated_at = NOW()
""")


def _paystack_headers() -> Dict[str, str]:
    return {
        "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
        "Content-Type": "application/json",
    }


GET_GLOBAL_FLAGS_QUERY = text("""
    SELECT feature_code, is_globally_enabled, is_beta, beta_plan_code, beta_tenant_ids
    FROM platform_feature_flags
""")

GET_TENANT_OVERRIDES_QUERY = text("""
    SELECT feature_code, is_enabled
    FROM tenant_feature_overrides
    WHERE tenant_id = :tenant_id
""")


async def _load_feature_controls(
    db: AsyncSession, tenant_id: Optional[str] = None
) -> tuple[Dict[str, bool], Dict[str, bool], Dict[str, Dict[str, Any]]]:
    global_flags: Dict[str, bool] = {}
    overrides: Dict[str, bool] = {}
    beta_flags: Dict[str, Dict[str, Any]] = {}
    try:
        gf_rows = (await db.execute(GET_GLOBAL_FLAGS_QUERY)).mappings().all()
        for r in gf_rows:
            code = str(r["feature_code"])
            global_flags[code] = bool(r["is_globally_enabled"])
            if r.get("is_beta"):
                raw_ids = r.get("beta_tenant_ids") or []
                beta_flags[code] = {
                    "is_beta": True,
                    "beta_plan_code": r.get("beta_plan_code"),
                    "beta_tenant_ids": [str(x) for x in raw_ids],
                }
        if tenant_id:
            ov_rows = (
                await db.execute(
                    GET_TENANT_OVERRIDES_QUERY, {"tenant_id": tenant_id}
                )
            ).mappings().all()
            overrides = {
                str(r["feature_code"]): bool(r["is_enabled"]) for r in ov_rows
            }
    except Exception:
        # Fallback cleanly if migration hasn't run yet
        pass
    return global_flags, overrides, beta_flags


def _parse_plan_entitlement_codes(row: Any) -> Optional[List[str]]:
    raw = row.get("entitlement_codes") if hasattr(row, "get") else None
    if raw is None:
        return None
    if isinstance(raw, list):
        return [str(x) for x in raw]
    return None


def _row_to_plan(
    row: Any,
    global_flags: Optional[Dict[str, bool]] = None,
    beta_flags: Optional[Dict[str, Dict[str, Any]]] = None,
) -> PlanOut:
    features = row["features"] if isinstance(row["features"], list) else []
    plan_feature_codes = _parse_plan_entitlement_codes(row)
    return PlanOut(
        code=row["code"],
        name=row["name"],
        description=row["description"],
        price_monthly_kobo=int(row["price_monthly_kobo"] or 0),
        price_yearly_kobo=int(row["price_yearly_kobo"] or 0),
        currency=row["currency"] or "NGN",
        max_storefronts=int(row["max_storefronts"]),
        max_products=int(row["max_products"]),
        max_team_members=int(row["max_team_members"]),
        platform_fee_bps=int(row["platform_fee_bps"]),
        features=[str(f) for f in features],
        entitlements=resolve_entitlements(
            str(row["code"]),
            global_flags=global_flags,
            plan_feature_codes=plan_feature_codes,
            beta_flags=beta_flags,
        ),
        is_active=bool(row["is_active"]),
    )


def _metric(used: int, limit: int) -> UsageMetricOut:
    return UsageMetricOut(used=used, limit=limit, unlimited=limit < 0)


async def list_plans_service(db: AsyncSession) -> List[PlanOut]:
    global_flags, _, beta_flags = await _load_feature_controls(db)
    result = await db.execute(LIST_PLANS_QUERY)
    return [
        _row_to_plan(row, global_flags=global_flags, beta_flags=beta_flags)
        for row in result.mappings()
    ]


async def get_tenant_subscription_service(
    db: AsyncSession, tenant_id: str
) -> TenantSubscriptionOut:
    await db.execute(ENSURE_SUBSCRIPTION_QUERY, {"tenant_id": tenant_id})
    sub_result = await db.execute(
        GET_TENANT_SUBSCRIPTION_QUERY, {"tenant_id": tenant_id}
    )
    row = sub_result.mappings().first()
    if not row:
        raise NotFoundError("Subscription configuration not found for tenant")

    counts_result = await db.execute(
        GET_TENANT_USAGE_COUNTS_QUERY, {"tenant_id": tenant_id}
    )
    counts = counts_result.mappings().first() or {}

    features = row["features"] if isinstance(row["features"], list) else []
    plan = PlanOut(
        code=row["plan_code"],
        name=row["plan_name"],
        description=row["plan_description"],
        price_monthly_kobo=int(row["price_monthly_kobo"] or 0),
        price_yearly_kobo=int(row["price_yearly_kobo"] or 0),
        currency=row["currency"] or "NGN",
        max_storefronts=int(row["max_storefronts"]),
        max_products=int(row["max_products"]),
        max_team_members=int(row["max_team_members"]),
        platform_fee_bps=int(row["platform_fee_bps"]),
        features=[str(f) for f in features],
        entitlements=resolve_entitlements(str(row["plan_code"])),
        is_active=bool(row["is_active"]),
    )

    usage = TenantUsageOut(
        storefronts=_metric(int(counts.get("storefronts_count") or 0), plan.max_storefronts),
        products=_metric(int(counts.get("products_count") or 0), plan.max_products),
        team_members=_metric(int(counts.get("team_members_count") or 0), plan.max_team_members),
    )

    global_flags, overrides, beta_flags = await _load_feature_controls(db, tenant_id)
    plan_feature_codes = _parse_plan_entitlement_codes(row)
    entitlements = resolve_entitlements(
        row["plan_code"],
        status=row["status"],
        overrides=overrides,
        global_flags=global_flags,
        plan_feature_codes=plan_feature_codes,
        beta_flags=beta_flags,
        tenant_id=str(tenant_id),
    )
    globally_disabled_features = [
        code for code, enabled in global_flags.items() if enabled is False
    ]
    feature_catalog = [FeatureMetaOut(**item) for item in list_feature_catalog()]

    return TenantSubscriptionOut(
        id=row["id"],
        tenant_id=row["tenant_id"],
        plan_code=row["plan_code"],
        plan_name=row["plan_name"],
        status=row["status"],
        billing_interval=row["billing_interval"],
        current_period_start=row["current_period_start"],
        current_period_end=row["current_period_end"],
        cancel_at_period_end=bool(row["cancel_at_period_end"]),
        platform_fee_bps=plan.platform_fee_bps,
        entitlements=entitlements,
        globally_disabled_features=globally_disabled_features,
        feature_catalog=feature_catalog,
        plan=plan,
        usage=usage,
    )


def check_quota_limit(
    *,
    plan_name: str,
    plan_code: str,
    resource: QuotaResource,
    used: int,
    limit: int,
) -> None:
    """Pure quota check helper (also unit-testable without a database)."""
    if limit < 0:
        return
    if used >= limit:
        labels = {
            "storefronts": "storefronts",
            "products": "products",
            "team_members": "team members",
        }
        label = labels[resource]
        raise QuotaExceededError(
            f"Your {plan_name} plan allows up to {limit} {label}. Upgrade your plan in Billing to add more.",
            details={
                "resource": resource,
                "used": used,
                "limit": limit,
                "plan_code": plan_code,
            },
        )


async def enforce_tenant_quota(
    db: AsyncSession, tenant_id: str, resource: QuotaResource
) -> None:
    """Verify the tenant has remaining quota for the target resource."""
    sub = await get_tenant_subscription_service(db, tenant_id)
    metric = getattr(sub.usage, resource)
    eff_code = effective_plan_code(sub.plan_code, sub.status)
    limit = metric.limit
    plan_name = sub.plan_name
    if eff_code != sub.plan_code:
        free_res = await db.execute(GET_PLAN_QUERY, {"plan_code": eff_code})
        free_row = free_res.mappings().first()
        if free_row:
            limit = int(free_row[f"max_{resource}"])
            plan_name = str(free_row["name"])
    check_quota_limit(
        plan_name=plan_name,
        plan_code=eff_code,
        resource=resource,
        used=metric.used,
        limit=limit,
    )


async def enforce_tenant_feature(
    db: AsyncSession, tenant_id: str, feature: FeatureCode
) -> None:
    """Verify the tenant's active subscription plan unlocks `feature`."""
    sub = await get_tenant_subscription_service(db, tenant_id)
    global_flags, overrides, beta_flags = await _load_feature_controls(db, tenant_id)
    plan_row = (
        await db.execute(GET_PLAN_QUERY, {"plan_code": sub.plan_code})
    ).mappings().first()
    plan_feature_codes = (
        _parse_plan_entitlement_codes(plan_row) if plan_row else None
    )
    check_feature_access(
        feature=feature,
        plan_code=sub.plan_code,
        plan_name=sub.plan_name,
        status=sub.status,
        overrides=overrides,
        global_flags=global_flags,
        plan_feature_codes=plan_feature_codes,
        beta_flags=beta_flags,
        tenant_id=str(tenant_id),
    )


async def activate_tenant_plan(
    db: AsyncSession,
    *,
    tenant_id: str,
    plan_code: str,
    billing_interval: Literal["monthly", "yearly"],
    reference: Optional[str] = None,
    paystack_customer_code: Optional[str] = None,
    paystack_subscription_code: Optional[str] = None,
    paystack_email_token: Optional[str] = None,
) -> None:
    now = datetime.now(timezone.utc)
    days = 365 if billing_interval == "yearly" else 30
    period_end = None if plan_code == "free" else now + timedelta(days=days)

    await db.execute(
        ACTIVATE_SUBSCRIPTION_QUERY,
        {
            "tenant_id": tenant_id,
            "plan_code": plan_code,
            "status": "active",
            "billing_interval": billing_interval,
            "paystack_customer_code": paystack_customer_code,
            "paystack_subscription_code": paystack_subscription_code,
            "paystack_email_token": paystack_email_token,
            "last_payment_reference": reference,
            "period_start": now,
            "period_end": period_end,
        },
    )


def evaluate_plan_change_conflicts(
    *,
    current_plan_code: str,
    current_status: str,
    target_plan_code: str,
    usage_counts: Dict[str, int],
    target_limits: Dict[str, int],
    target_entitlements: Dict[str, bool],
    active_feature_usage: Dict[str, int],
) -> Dict[str, Any]:
    """Pure evaluator for paid-plan switch locks and downgrade quota/feature conflicts."""
    curr_rank = PLAN_RANK.get(current_plan_code, 0)
    targ_rank = PLAN_RANK.get(target_plan_code, 0)
    if target_plan_code == current_plan_code:
        direction: Literal["upgrade", "downgrade", "same"] = "same"
    elif targ_rank > curr_rank:
        direction = "upgrade"
    else:
        direction = "downgrade"

    blocked_by_active_paid_plan = (
        current_plan_code != "free"
        and current_status in ACTIVE_SUBSCRIPTION_STATUSES
        and target_plan_code != current_plan_code
    )

    quota_conflicts: List[Dict[str, str]] = []
    quota_labels = {
        "storefronts": "Storefronts",
        "products": "Products",
        "team_members": "Team members",
    }
    for resource, label in quota_labels.items():
        used = int(usage_counts.get(resource, 0))
        limit = int(target_limits.get(resource, -1))
        if limit >= 0 and used > limit:
            quota_conflicts.append(
                {
                    "kind": "quota",
                    "code": resource,
                    "label": label,
                    "detail": f"You currently use {used} {label.lower()}, but the target plan allows {limit}.",
                }
            )

    feature_conflicts: List[Dict[str, str]] = []
    feature_usage_messages = {
        "custom_domains": lambda n: f"{n} storefront(s) have a custom domain configured. Remove custom domains before downgrading.",
        "custom_seo": lambda n: f"{n} storefront(s) use custom SEO metadata. Clear SEO fields before downgrading.",
        "promotions_coupons": lambda n: f"{n} active coupon code(s) exist. Deactivate coupons before downgrading.",
        "promotions_referrals": lambda n: f"{n} active referral code(s) exist. Deactivate referral codes before downgrading.",
        "mailing_list": lambda n: f"{n} mailing list subscriber(s) exist on your storefronts.",
        "custom_pages": lambda n: f"{n} storefront(s) have multiple custom pages published in Studio.",
    }
    for feat_code, count in active_feature_usage.items():
        if int(count or 0) > 0 and not target_entitlements.get(feat_code, False):
            defn = FEATURE_REGISTRY.get(feat_code)  # type: ignore[arg-type]
            msg_fn = feature_usage_messages.get(feat_code)
            detail = (
                msg_fn(int(count))
                if msg_fn
                else f"Active usage ({count}) of {defn.label if defn else feat_code} is not supported on the target plan."
            )
            feature_conflicts.append(
                {
                    "kind": "feature",
                    "code": feat_code,
                    "label": defn.label if defn else feat_code,
                    "detail": detail,
                }
            )

    has_warnings = len(quota_conflicts) > 0 or len(feature_conflicts) > 0
    allowed = direction != "same" and not blocked_by_active_paid_plan

    if direction == "same":
        summary = "You are already on this plan."
    elif blocked_by_active_paid_plan:
        summary = (
            "Switching plans is disabled while you have an active paid subscription. "
            "Cancel your current subscription or wait for the billing period to end first."
        )
    elif has_warnings:
        summary = (
            f"Downgrade allowed with {len(quota_conflicts) + len(feature_conflicts)} warning(s). "
            "At the end of your billing cycle, downgraded features (such as coupons and referrals) "
            "will become read-only in your dashboard and stop working on your storefronts."
        )
    else:
        summary = "Eligible to switch to this plan."

    return {
        "current_plan_code": current_plan_code,
        "target_plan_code": target_plan_code,
        "direction": direction,
        "allowed": allowed,
        "blocked_by_active_paid_plan": blocked_by_active_paid_plan,
        "has_warnings": has_warnings,
        "quota_conflicts": quota_conflicts,
        "feature_conflicts": feature_conflicts,
        "summary": summary,
    }


async def _count_active_feature_usage(
    db: AsyncSession, tenant_id: str
) -> Dict[str, int]:
    usage: Dict[str, int] = {
        "custom_domains": 0,
        "custom_seo": 0,
        "promotions_coupons": 0,
        "promotions_referrals": 0,
        "mailing_list": 0,
        "custom_pages": 0,
    }
    try:
        sf_counts = (
            await db.execute(
                text(
                    """
                    SELECT
                        COUNT(*) FILTER (WHERE NULLIF(trim(COALESCE(domain, '')), '') IS NOT NULL)::int AS custom_domains,
                        COUNT(*) FILTER (
                            WHERE NULLIF(trim(COALESCE(meta_title, '')), '') IS NOT NULL
                               OR NULLIF(trim(COALESCE(meta_description, '')), '') IS NOT NULL
                               OR NULLIF(trim(COALESCE(og_image, '')), '') IS NOT NULL
                               OR NULLIF(trim(COALESCE(favicon, '')), '') IS NOT NULL
                        )::int AS custom_seo,
                        COUNT(*) FILTER (
                            WHERE jsonb_typeof(design_config->'pages') = 'array'
                              AND (
                                SELECT COUNT(*)
                                FROM jsonb_array_elements(design_config->'pages') p
                                WHERE p->>'kind' = 'custom'
                              ) > 1
                        )::int AS custom_pages
                    FROM storefronts
                    WHERE tenant_id = CAST(:tenant_id AS uuid)
                      AND status != 'deleted'
                      AND deleted_at IS NULL
                    """
                ),
                {"tenant_id": tenant_id},
            )
        ).mappings().first()
        if sf_counts:
            usage["custom_domains"] = int(sf_counts["custom_domains"] or 0)
            usage["custom_seo"] = int(sf_counts["custom_seo"] or 0)
            usage["custom_pages"] = int(sf_counts["custom_pages"] or 0)
    except Exception:
        pass

    for key, query_sql in (
        (
            "promotions_coupons",
            "SELECT COUNT(*)::int FROM coupons WHERE tenant_id = CAST(:tenant_id AS uuid) AND is_active = TRUE",
        ),
        (
            "promotions_referrals",
            "SELECT COUNT(*)::int FROM referral_codes WHERE tenant_id = CAST(:tenant_id AS uuid) AND is_active = TRUE",
        ),
        (
            "mailing_list",
            """
            SELECT COUNT(*)::int FROM mailing_list_subscribers m
            INNER JOIN storefronts sf ON sf.id = m.storefront_id
            WHERE sf.tenant_id = CAST(:tenant_id AS uuid)
            """,
        ),
    ):
        try:
            usage[key] = int(
                (await db.execute(text(query_sql), {"tenant_id": tenant_id})).scalar_one()
                or 0
            )
        except Exception:
            pass
    return usage


async def check_plan_change_service(
    db: AsyncSession, tenant_id: str, target_plan_code: str
) -> PlanChangeCheckOut:
    sub = await get_tenant_subscription_service(db, tenant_id)
    target_row = (
        await db.execute(GET_PLAN_QUERY, {"plan_code": target_plan_code})
    ).mappings().first()
    if not target_row:
        raise NotFoundError(f"Subscription plan '{target_plan_code}' not found")

    global_flags, overrides, beta_flags = await _load_feature_controls(db, tenant_id)
    target_feature_codes = _parse_plan_entitlement_codes(target_row)
    target_entitlements = resolve_entitlements(
        target_plan_code,
        status="active",
        overrides=overrides,
        global_flags=global_flags,
        plan_feature_codes=target_feature_codes,
        beta_flags=beta_flags,
        tenant_id=str(tenant_id),
    )

    active_feature_usage = await _count_active_feature_usage(db, tenant_id)
    result = evaluate_plan_change_conflicts(
        current_plan_code=sub.plan_code,
        current_status=sub.status,
        target_plan_code=target_plan_code,
        usage_counts={
            "storefronts": sub.usage.storefronts.used,
            "products": sub.usage.products.used,
            "team_members": sub.usage.team_members.used,
        },
        target_limits={
            "storefronts": int(target_row["max_storefronts"]),
            "products": int(target_row["max_products"]),
            "team_members": int(target_row["max_team_members"]),
        },
        target_entitlements=target_entitlements,
        active_feature_usage=active_feature_usage,
    )
    return PlanChangeCheckOut(
        current_plan_code=result["current_plan_code"],
        target_plan_code=result["target_plan_code"],
        direction=result["direction"],
        allowed=result["allowed"],
        blocked_by_active_paid_plan=result["blocked_by_active_paid_plan"],
        has_warnings=result["has_warnings"],
        quota_conflicts=[PlanConflictOut(**c) for c in result["quota_conflicts"]],
        feature_conflicts=[PlanConflictOut(**c) for c in result["feature_conflicts"]],
        summary=result["summary"],
    )


async def initialize_subscription_checkout_service(
    db: AsyncSession,
    *,
    tenant_id: str,
    user_email: str,
    plan_code: str,
    billing_interval: Literal["monthly", "yearly"],
) -> SubscriptionCheckoutOut:
    plan_result = await db.execute(GET_PLAN_QUERY, {"plan_code": plan_code})
    plan_row = plan_result.mappings().first()
    if not plan_row:
        raise NotFoundError(f"Subscription plan '{plan_code}' not found")

    change_check = await check_plan_change_service(db, tenant_id, plan_code)
    if not change_check.allowed:
        raise ValidationError(change_check.summary)

    reference = f"SUB-{str(tenant_id).replace('-', '')[:8].upper()}-{secrets.token_hex(4).upper()}"

    if plan_code == "free":
        await activate_tenant_plan(
            db,
            tenant_id=tenant_id,
            plan_code="free",
            billing_interval=billing_interval,
            reference=reference,
        )
        await db.commit()
        return SubscriptionCheckoutOut(
            plan_code="free",
            billing_interval=billing_interval,
            reference=reference,
            authorization_url=None,
            dev_auto_activated=True,
            message="Switched to Starter plan.",
        )

    amount_kobo = int(
        plan_row["price_yearly_kobo"]
        if billing_interval == "yearly"
        else plan_row["price_monthly_kobo"]
    )
    paystack_plan_code = (
        plan_row["paystack_plan_code_yearly"]
        if billing_interval == "yearly"
        else plan_row["paystack_plan_code_monthly"]
    )

    if not paystack_configured():
        await activate_tenant_plan(
            db,
            tenant_id=tenant_id,
            plan_code=plan_code,
            billing_interval=billing_interval,
            reference=reference,
        )
        await db.commit()
        return SubscriptionCheckoutOut(
            plan_code=plan_code,
            billing_interval=billing_interval,
            reference=reference,
            authorization_url=None,
            dev_auto_activated=True,
            message=f"Plan upgraded to {plan_row['name']} (development mode).",
        )

    callback_url = f"{settings.FRONTEND_APP_URL}/billing?reference={reference}"
    payload: Dict[str, Any] = {
        "email": user_email,
        "amount": amount_kobo,
        "reference": reference,
        "callback_url": callback_url,
        "currency": plan_row["currency"] or "NGN",
        "metadata": {
            "type": "tenant_subscription",
            "tenant_id": str(tenant_id),
            "plan_code": plan_code,
            "billing_interval": billing_interval,
        },
    }
    if paystack_plan_code:
        payload["plan"] = paystack_plan_code

    try:
        async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
            resp = await client.post(
                f"{settings.PAYSTACK_API_URL}/transaction/initialize",
                headers=_paystack_headers(),
                json=payload,
            )
        resp.raise_for_status()
        body = resp.json()
    except httpx.HTTPError as exc:
        raise ExternalServiceError(f"Paystack subscription init failed: {exc}") from exc

    if not body.get("status"):
        raise ExternalServiceError(
            f"Paystack subscription init rejected: {body.get('message')}"
        )

    data = body.get("data") or {}
    return SubscriptionCheckoutOut(
        plan_code=plan_code,
        billing_interval=billing_interval,
        reference=data.get("reference") or reference,
        authorization_url=data.get("authorization_url"),
        dev_auto_activated=False,
        message="Redirecting to Paystack checkout.",
    )


async def verify_subscription_checkout_service(
    db: AsyncSession,
    *,
    tenant_id: str,
    reference: str,
    fallback_plan_code: Optional[str] = None,
    fallback_interval: Optional[Literal["monthly", "yearly"]] = None,
) -> TenantSubscriptionOut:
    plan_code = fallback_plan_code
    billing_interval: Literal["monthly", "yearly"] = fallback_interval or "monthly"
    customer_code: Optional[str] = None

    if paystack_configured():
        try:
            async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
                resp = await client.get(
                    f"{settings.PAYSTACK_API_URL}/transaction/verify/{reference}",
                    headers=_paystack_headers(),
                )
            resp.raise_for_status()
            body = resp.json()
        except httpx.HTTPError as exc:
            raise ExternalServiceError(
                f"Paystack subscription verification failed: {exc}"
            ) from exc

        data = body.get("data") or {}
        if not body.get("status") or data.get("status") != "success":
            raise ValidationError("Subscription payment has not completed successfully.")

        metadata = data.get("metadata") or {}
        if metadata.get("tenant_id") and str(metadata["tenant_id"]) != str(tenant_id):
            raise ValidationError("Payment reference does not belong to this workspace.")

        plan_code = metadata.get("plan_code") or plan_code
        meta_interval = metadata.get("billing_interval")
        if meta_interval in ("monthly", "yearly"):
            billing_interval = meta_interval
        customer_code = (data.get("customer") or {}).get("customer_code")

    if not plan_code:
        raise ValidationError("Unable to determine subscription plan for reference.")

    await activate_tenant_plan(
        db,
        tenant_id=tenant_id,
        plan_code=plan_code,
        billing_interval=billing_interval,
        reference=reference,
        paystack_customer_code=customer_code,
    )
    await db.commit()
    return await get_tenant_subscription_service(db, tenant_id)


async def cancel_subscription_service(
    db: AsyncSession, tenant_id: str
) -> SubscriptionCancelOut:
    await db.execute(ENSURE_SUBSCRIPTION_QUERY, {"tenant_id": tenant_id})
    res = await db.execute(GET_TENANT_SUBSCRIPTION_QUERY, {"tenant_id": tenant_id})
    row = res.mappings().first()
    if not row:
        raise NotFoundError("Subscription not found")

    if row["plan_code"] == "free":
        return SubscriptionCancelOut(
            status="active",
            cancel_at_period_end=False,
            message="You are currently on the Starter (free) plan.",
        )

    sub_code = row["paystack_subscription_code"]
    email_token = row["paystack_email_token"]
    if paystack_configured() and sub_code and email_token:
        try:
            async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
                resp = await client.post(
                    f"{settings.PAYSTACK_API_URL}/subscription/disable",
                    headers=_paystack_headers(),
                    json={"code": sub_code, "token": email_token},
                )
            resp.raise_for_status()
        except httpx.HTTPError as exc:
            raise ExternalServiceError(
                f"Failed to cancel Paystack subscription: {exc}"
            ) from exc

    await db.execute(
        text("""
            UPDATE tenant_subscriptions
            SET cancel_at_period_end = TRUE, updated_at = NOW()
            WHERE tenant_id = :tenant_id
        """),
        {"tenant_id": tenant_id},
    )
    await db.commit()

    return SubscriptionCancelOut(
        status=row["status"],
        cancel_at_period_end=True,
        message="Subscription scheduled for cancellation at the end of the billing period.",
    )


async def get_tenant_notification_emails_service(
    db: AsyncSession, tenant_id: str
) -> Dict[str, Any]:
    """Return the primary (defaulting to owner) and up to 2 extra alert emails for a tenant."""
    owner_email = (
        await db.execute(
            text(
                """
                SELECT email FROM users
                WHERE tenant_id = CAST(:tenant_id AS uuid)
                  AND is_active = TRUE
                  AND deleted_at IS NULL
                  AND is_root = TRUE
                ORDER BY created_at ASC
                LIMIT 1
                """
            ),
            {"tenant_id": tenant_id},
        )
    ).scalar_one_or_none()

    raw_list: List[str] = []
    try:
        stored = (
            await db.execute(
                text(
                    "SELECT notification_emails FROM tenants WHERE id = CAST(:tenant_id AS uuid) LIMIT 1"
                ),
                {"tenant_id": tenant_id},
            )
        ).scalar_one_or_none()
        if isinstance(stored, list):
            raw_list = [str(e).strip() for e in stored if str(e).strip()]
    except Exception:
        raw_list = []

    primary = raw_list[0] if raw_list else (str(owner_email).strip() if owner_email else None)
    extra = [e for e in raw_list[1:3] if e and e.lower() != (primary or "").lower()]
    effective = [e for e in ([primary] + extra) if e]
    return {
        "primary_email": primary,
        "extra_emails": extra,
        "owner_email": owner_email,
        "effective_emails": effective,
    }


async def update_tenant_notification_emails_service(
    db: AsyncSession,
    tenant_id: str,
    primary_email: str,
    extra_emails: List[str],
) -> Dict[str, Any]:
    import json as _json

    primary = primary_email.strip().lower()
    if not primary:
        raise ValidationError("A primary notification email is required.")

    deduped_extra: List[str] = []
    seen = {primary}
    for raw in extra_emails:
        e = str(raw).strip().lower()
        if e and e not in seen:
            seen.add(e)
            deduped_extra.append(e)
        if len(deduped_extra) >= 2:
            break

    combined = [primary, *deduped_extra]
    await db.execute(
        text(
            """
            UPDATE tenants
            SET notification_emails = CAST(:emails AS jsonb), updated_at = NOW()
            WHERE id = CAST(:tenant_id AS uuid)
            """
        ),
        {"tenant_id": tenant_id, "emails": _json.dumps(combined)},
    )
    await db.commit()
    return await get_tenant_notification_emails_service(db, tenant_id)
