"""Platform Admin service: overview, global feature flags, plans, tenants, storefronts, cross-store orders, and platform support."""

import json
import logging
from typing import Any, Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.email import (
    send_feature_access_change_email,
    send_feature_status_email,
)
from src.subscriptions.entitlements import (
    FEATURE_REGISTRY,
    PLAN_RANK,
    list_feature_catalog,
)
from src.subscriptions.service import get_tenant_notification_emails_service

logger = logging.getLogger("oja.admin")


async def get_admin_overview_service(db: AsyncSession) -> Dict[str, Any]:
    row = (
        await db.execute(
            text(
                """
                SELECT
                    (SELECT COUNT(*)::int FROM tenants) AS total_tenants,
                    (SELECT COUNT(*)::int FROM tenants WHERE is_suspended = TRUE) AS suspended_tenants,
                    (SELECT COUNT(*)::int FROM storefronts WHERE status = 'active' AND deleted_at IS NULL) AS active_storefronts,
                    (SELECT COUNT(*)::int FROM storefronts WHERE deleted_at IS NULL) AS total_storefronts,
                    (SELECT COUNT(*)::int FROM orders) AS total_orders,
                    (SELECT COALESCE(SUM(total), 0)::float FROM orders WHERE status IN ('paid', 'processing', 'completed')) AS paid_gmv,
                    (SELECT COUNT(*)::int FROM platform_customers) AS platform_customers,
                    (SELECT COUNT(*)::int FROM support_tickets WHERE scope = 'platform' AND status IN ('open', 'in_progress')) AS open_platform_tickets
                """
            )
        )
    ).mappings().first()
    return dict(row) if row else {}


async def list_admin_features_service(db: AsyncSession) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            text(
                """
                SELECT feature_code, is_globally_enabled, is_beta,
                       beta_plan_code, beta_tenant_ids
                FROM platform_feature_flags
                """
            )
        )
    ).mappings().all()
    flag_map = {str(r["feature_code"]): dict(r) for r in rows}
    catalog = list_feature_catalog()
    for item in catalog:
        row = flag_map.get(item["code"], {})
        item["is_globally_enabled"] = bool(row.get("is_globally_enabled", True))
        item["is_beta"] = bool(row.get("is_beta", False))
        item["beta_plan_code"] = row.get("beta_plan_code")
        raw_ids = row.get("beta_tenant_ids") or []
        if isinstance(raw_ids, str):
            raw_ids = json.loads(raw_ids)
        item["beta_tenant_ids"] = [str(x) for x in raw_ids]
    return catalog


async def set_admin_feature_flag_service(
    db: AsyncSession,
    feature_code: str,
    admin_id: str,
    *,
    is_enabled: Optional[bool] = None,
    is_beta: Optional[bool] = None,
    beta_plan_code: Optional[str] = None,
    beta_tenant_ids: Optional[List[str]] = None,
) -> Dict[str, Any]:
    if feature_code not in FEATURE_REGISTRY:
        raise ValueError("Unknown feature code")

    existing = (
        await db.execute(
            text(
                """
                SELECT is_globally_enabled, is_beta, beta_plan_code, beta_tenant_ids
                FROM platform_feature_flags
                WHERE feature_code = :code
                LIMIT 1
                """
            ),
            {"code": feature_code},
        )
    ).mappings().first()

    prev_enabled = bool(existing["is_globally_enabled"]) if existing else True
    prev_beta = bool(existing["is_beta"]) if existing else False
    prev_beta_plan = existing["beta_plan_code"] if existing else None
    prev_beta_tenants = [
        str(x) for x in ((existing["beta_tenant_ids"] if existing else None) or [])
    ]

    next_enabled = prev_enabled if is_enabled is None else bool(is_enabled)
    next_beta = prev_beta if is_beta is None else bool(is_beta)
    next_beta_plan = prev_beta_plan if beta_plan_code is None else beta_plan_code
    next_beta_tenants = (
        prev_beta_tenants
        if beta_tenant_ids is None
        else [str(x) for x in dict.fromkeys(beta_tenant_ids)]
    )

    if next_beta:
        if not next_beta_plan or next_beta_plan not in PLAN_RANK:
            raise ValueError(
                "Beta features must belong to a plan (free, growth, or enterprise)"
            )
        if next_beta_tenants:
            plan_rows = (
                await db.execute(
                    text(
                        """
                        SELECT t.id::text AS tenant_id,
                               COALESCE(ts.plan_code, 'free') AS plan_code,
                               COALESCE(ts.status, 'active') AS status
                        FROM tenants t
                        LEFT JOIN tenant_subscriptions ts ON ts.tenant_id = t.id
                        WHERE t.id::text = ANY(:ids)
                        """
                    ),
                    {"ids": next_beta_tenants},
                )
            ).mappings().all()
            req_rank = PLAN_RANK[next_beta_plan]
            for pr in plan_rows:
                eff_plan = (
                    pr["plan_code"]
                    if pr["status"] in ("active", "trialing")
                    else "free"
                )
                if PLAN_RANK.get(eff_plan, 0) < req_rank:
                    raise ValueError(
                        f"Tenant {pr['tenant_id']} is on {eff_plan} and does not qualify for {next_beta_plan} beta rollout"
                    )

    await db.execute(
        text(
            """
            INSERT INTO platform_feature_flags (
                feature_code, is_globally_enabled, is_beta,
                beta_plan_code, beta_tenant_ids, updated_by, updated_at
            )
            VALUES (
                :code, :enabled, :is_beta,
                :beta_plan_code, CAST(:beta_tenant_ids AS jsonb),
                CAST(:admin_id AS uuid), NOW()
            )
            ON CONFLICT (feature_code) DO UPDATE SET
                is_globally_enabled = EXCLUDED.is_globally_enabled,
                is_beta = EXCLUDED.is_beta,
                beta_plan_code = EXCLUDED.beta_plan_code,
                beta_tenant_ids = EXCLUDED.beta_tenant_ids,
                updated_by = EXCLUDED.updated_by,
                updated_at = NOW()
            """
        ),
        {
            "code": feature_code,
            "enabled": next_enabled,
            "is_beta": next_beta,
            "beta_plan_code": next_beta_plan,
            "beta_tenant_ids": json.dumps(next_beta_tenants),
            "admin_id": str(admin_id),
        },
    )
    await db.commit()
    defn = FEATURE_REGISTRY[feature_code]  # type: ignore[index]

    notified_count = 0
    if next_enabled != prev_enabled:
        try:
            tenant_rows = (
                await db.execute(text("SELECT id::text AS id FROM tenants"))
            ).mappings().all()
            for tr in tenant_rows:
                cfg = await get_tenant_notification_emails_service(db, tr["id"])
                for addr in cfg["effective_emails"]:
                    try:
                        send_feature_status_email(
                            to=addr,
                            feature_label=defn.label,
                            is_enabled=next_enabled,
                        )
                        notified_count += 1
                    except Exception as exc:
                        logger.warning(
                            "Failed to send feature status email to %s: %s",
                            addr,
                            exc,
                        )
        except Exception as exc:
            logger.warning("Failed to notify tenants for feature toggle: %s", exc)

    # Notify newly enrolled or removed beta tenants
    if next_beta != prev_beta or set(next_beta_tenants) != set(prev_beta_tenants):
        added_tenants = set(next_beta_tenants) - (
            set(prev_beta_tenants) if prev_beta else set()
        )
        removed_tenants = (
            set(prev_beta_tenants) - set(next_beta_tenants)
            if prev_beta
            else set()
        )
        if not next_beta and prev_beta:
            removed_tenants = set(prev_beta_tenants)
            added_tenants = set()
        for tid in added_tenants:
            try:
                cfg = await get_tenant_notification_emails_service(db, tid)
                for addr in cfg["effective_emails"]:
                    send_feature_access_change_email(
                        to=addr,
                        title=f"Beta access enabled: {defn.label}",
                        added_features=[defn.label],
                        removed_features=[],
                        summary=f"Your workspace has been invited to the beta rollout for {defn.label}.",
                    )
                    notified_count += 1
            except Exception as exc:
                logger.warning("Failed to send beta enroll email: %s", exc)
        for tid in removed_tenants:
            try:
                cfg = await get_tenant_notification_emails_service(db, tid)
                for addr in cfg["effective_emails"]:
                    send_feature_access_change_email(
                        to=addr,
                        title=f"Beta access ended: {defn.label}",
                        added_features=[],
                        removed_features=[defn.label],
                        summary=f"Beta access to {defn.label} has concluded for your workspace.",
                    )
                    notified_count += 1
            except Exception as exc:
                logger.warning("Failed to send beta removal email: %s", exc)

    return {
        "code": defn.code,
        "label": defn.label,
        "description": defn.description,
        "min_plan": defn.min_plan,
        "category": defn.category,
        "is_globally_enabled": next_enabled,
        "is_beta": next_beta,
        "beta_plan_code": next_beta_plan,
        "beta_tenant_ids": next_beta_tenants,
        "notified_count": notified_count,
    }


def _default_entitlement_codes_for_plan(plan_code: str) -> List[str]:
    rank = PLAN_RANK.get(plan_code, 0)
    return [
        code
        for code, defn in FEATURE_REGISTRY.items()
        if rank >= PLAN_RANK[defn.min_plan]
    ]


async def list_admin_plans_service(db: AsyncSession) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            text(
                """
                SELECT code, name, description, price_monthly_kobo, price_yearly_kobo,
                       currency, max_storefronts, max_products, max_team_members,
                       platform_fee_bps, features, entitlement_codes, is_active
                FROM subscription_plans
                ORDER BY price_monthly_kobo ASC
                """
            )
        )
    ).mappings().all()
    out: List[Dict[str, Any]] = []
    for r in rows:
        d = dict(r)
        if isinstance(d.get("features"), str):
            d["features"] = json.loads(d["features"])
        d["features"] = [str(f) for f in (d.get("features") or [])]
        raw_codes = d.get("entitlement_codes")
        if isinstance(raw_codes, str):
            raw_codes = json.loads(raw_codes)
        d["entitlement_codes"] = (
            [str(c) for c in raw_codes]
            if isinstance(raw_codes, list)
            else _default_entitlement_codes_for_plan(str(d["code"]))
        )
        out.append(d)
    return out


async def update_admin_plan_service(
    db: AsyncSession, plan_code: str, payload: Dict[str, Any]
) -> Dict[str, Any]:
    existing = (
        await db.execute(
            text(
                """
                SELECT code, name, entitlement_codes
                FROM subscription_plans
                WHERE code = :code
                LIMIT 1
                """
            ),
            {"code": plan_code},
        )
    ).mappings().first()
    if not existing:
        raise ValueError("Plan not found")

    prev_raw = existing.get("entitlement_codes")
    if isinstance(prev_raw, str):
        prev_raw = json.loads(prev_raw)
    prev_codes = (
        [str(c) for c in prev_raw]
        if isinstance(prev_raw, list)
        else _default_entitlement_codes_for_plan(plan_code)
    )

    entitlement_codes_json = None
    next_codes = prev_codes
    if payload.get("entitlement_codes") is not None:
        cleaned: List[str] = []
        for code in payload["entitlement_codes"]:
            if code not in FEATURE_REGISTRY:
                raise ValueError(f"Unknown feature code: {code}")
            if code not in cleaned:
                cleaned.append(code)
        next_codes = cleaned
        entitlement_codes_json = json.dumps(cleaned)

    features_json = (
        json.dumps(payload["features"]) if payload.get("features") is not None else None
    )
    row = (
        await db.execute(
            text(
                """
                UPDATE subscription_plans
                SET name = COALESCE(:name, name),
                    description = COALESCE(:description, description),
                    price_monthly_kobo = COALESCE(:price_monthly_kobo, price_monthly_kobo),
                    price_yearly_kobo = COALESCE(:price_yearly_kobo, price_yearly_kobo),
                    max_storefronts = COALESCE(:max_storefronts, max_storefronts),
                    max_products = COALESCE(:max_products, max_products),
                    max_team_members = COALESCE(:max_team_members, max_team_members),
                    platform_fee_bps = COALESCE(:platform_fee_bps, platform_fee_bps),
                    features = COALESCE(CAST(:features AS jsonb), features),
                    entitlement_codes = COALESCE(CAST(:entitlement_codes AS jsonb), entitlement_codes),
                    is_active = COALESCE(:is_active, is_active)
                WHERE code = :code
                RETURNING code, name, description, price_monthly_kobo, price_yearly_kobo,
                          currency, max_storefronts, max_products, max_team_members,
                          platform_fee_bps, features, entitlement_codes, is_active
                """
            ),
            {
                "code": plan_code,
                "name": payload.get("name"),
                "description": payload.get("description"),
                "price_monthly_kobo": payload.get("price_monthly_kobo"),
                "price_yearly_kobo": payload.get("price_yearly_kobo"),
                "max_storefronts": payload.get("max_storefronts"),
                "max_products": payload.get("max_products"),
                "max_team_members": payload.get("max_team_members"),
                "platform_fee_bps": payload.get("platform_fee_bps"),
                "features": features_json,
                "entitlement_codes": entitlement_codes_json,
                "is_active": payload.get("is_active"),
            },
        )
    ).mappings().first()
    await db.commit()

    added_codes = [c for c in next_codes if c not in prev_codes]
    removed_codes = [c for c in prev_codes if c not in next_codes]
    if added_codes or removed_codes:
        added_labels = [FEATURE_REGISTRY[c].label for c in added_codes if c in FEATURE_REGISTRY]  # type: ignore[index]
        removed_labels = [FEATURE_REGISTRY[c].label for c in removed_codes if c in FEATURE_REGISTRY]  # type: ignore[index]
        try:
            tenant_rows = (
                await db.execute(
                    text(
                        """
                        SELECT t.id::text AS tenant_id
                        FROM tenants t
                        LEFT JOIN tenant_subscriptions ts ON ts.tenant_id = t.id
                        WHERE COALESCE(ts.plan_code, 'free') = :plan_code
                          AND COALESCE(ts.status, 'active') IN ('active', 'trialing')
                        """
                    ),
                    {"plan_code": plan_code},
                )
            ).mappings().all()
            plan_name = str(row["name"])
            for tr in tenant_rows:
                cfg = await get_tenant_notification_emails_service(db, tr["tenant_id"])
                for addr in cfg["effective_emails"]:
                    try:
                        send_feature_access_change_email(
                            to=addr,
                            title=f"Plan update: {plan_name}",
                            added_features=added_labels,
                            removed_features=removed_labels,
                            summary=f"The features included in your {plan_name} plan have been updated.",
                        )
                    except Exception as exc:
                        logger.warning(
                            "Failed to send plan change email to %s: %s", addr, exc
                        )
        except Exception as exc:
            logger.warning("Failed to notify tenants on plan change: %s", exc)

    d = dict(row)
    if isinstance(d.get("features"), str):
        d["features"] = json.loads(d["features"])
    d["features"] = [str(f) for f in (d.get("features") or [])]
    raw_codes = d.get("entitlement_codes")
    if isinstance(raw_codes, str):
        raw_codes = json.loads(raw_codes)
    d["entitlement_codes"] = (
        [str(c) for c in raw_codes]
        if isinstance(raw_codes, list)
        else _default_entitlement_codes_for_plan(plan_code)
    )
    return d


async def list_admin_tenants_service(
    db: AsyncSession, search: str = "", page: int = 1, page_size: int = 20
) -> Dict[str, Any]:
    offset = max(0, (page - 1) * page_size)
    q = f"%{search.strip().lower()}%" if search.strip() else ""
    total = (
        await db.execute(
            text(
                """
                SELECT COUNT(*)::int FROM tenants
                WHERE (:q = '' OR lower(name) LIKE :q)
                """
            ),
            {"q": q},
        )
    ).scalar_one()

    rows = (
        await db.execute(
            text(
                """
                SELECT
                    t.id, t.name, t.is_suspended, t.created_at,
                    COALESCE(ts.plan_code, 'free') AS plan_code,
                    COALESCE(sp.name, 'Free') AS plan_name,
                    COALESCE(ts.status, 'active') AS subscription_status,
                    (SELECT COUNT(*)::int FROM storefronts sf WHERE sf.tenant_id = t.id AND sf.deleted_at IS NULL) AS storefronts_count,
                    (SELECT COUNT(*)::int FROM products p WHERE p.tenant_id = t.id) AS products_count,
                    (SELECT COUNT(*)::int FROM users u WHERE u.tenant_id = t.id AND u.is_active = TRUE) AS team_members_count
                FROM tenants t
                LEFT JOIN tenant_subscriptions ts ON ts.tenant_id = t.id
                LEFT JOIN subscription_plans sp ON sp.code = COALESCE(ts.plan_code, 'free')
                WHERE (:q = '' OR lower(t.name) LIKE :q)
                ORDER BY t.created_at DESC
                LIMIT :limit OFFSET :offset
                """
            ),
            {"q": q, "limit": page_size, "offset": offset},
        )
    ).mappings().all()

    tenant_ids = [r["id"] for r in rows]
    overrides_by_tenant: Dict[str, Dict[str, bool]] = {}
    if tenant_ids:
        ov_rows = (
            await db.execute(
                text(
                    """
                    SELECT tenant_id, feature_code, is_enabled
                    FROM tenant_feature_overrides
                    WHERE tenant_id = ANY(:tenant_ids)
                    """
                ),
                {"tenant_ids": tenant_ids},
            )
        ).mappings().all()
        for ov in ov_rows:
            tid = str(ov["tenant_id"])
            overrides_by_tenant.setdefault(tid, {})[str(ov["feature_code"])] = bool(
                ov["is_enabled"]
            )

    items = []
    for r in rows:
        d = dict(r)
        d["feature_overrides"] = overrides_by_tenant.get(str(r["id"]), {})
        items.append(d)

    return {"items": items, "total": total, "page": page, "page_size": page_size}


async def update_admin_tenant_service(
    db: AsyncSession, tenant_id: str, payload: Dict[str, Any], admin_id: str
) -> Dict[str, Any]:
    exists = (
        await db.execute(
            text("SELECT id FROM tenants WHERE id = CAST(:id AS uuid) LIMIT 1"),
            {"id": tenant_id},
        )
    ).first()
    if not exists:
        raise ValueError("Tenant not found")

    if payload.get("is_suspended") is not None:
        await db.execute(
            text(
                "UPDATE tenants SET is_suspended = :s, updated_at = NOW() WHERE id = CAST(:id AS uuid)"
            ),
            {"s": bool(payload["is_suspended"]), "id": tenant_id},
        )

    if payload.get("plan_code") or payload.get("subscription_status"):
        await db.execute(
            text(
                """
                INSERT INTO tenant_subscriptions (tenant_id, plan_code, status, billing_interval)
                VALUES (CAST(:tid AS uuid), COALESCE(:plan_code, 'free'), COALESCE(:status, 'active'), 'monthly')
                ON CONFLICT (tenant_id) DO UPDATE SET
                    plan_code = COALESCE(:plan_code, tenant_subscriptions.plan_code),
                    status = COALESCE(:status, tenant_subscriptions.status),
                    updated_at = NOW()
                """
            ),
            {
                "tid": tenant_id,
                "plan_code": payload.get("plan_code"),
                "status": payload.get("subscription_status"),
            },
        )

    overrides = payload.get("feature_overrides")
    if isinstance(overrides, dict):
        for fcode, val in overrides.items():
            if fcode not in FEATURE_REGISTRY:
                continue
            if val is None:
                await db.execute(
                    text(
                        "DELETE FROM tenant_feature_overrides WHERE tenant_id = CAST(:tid AS uuid) AND feature_code = :code"
                    ),
                    {"tid": tenant_id, "code": fcode},
                )
            else:
                await db.execute(
                    text(
                        """
                        INSERT INTO tenant_feature_overrides (tenant_id, feature_code, is_enabled, updated_by, updated_at)
                        VALUES (CAST(:tid AS uuid), :code, :enabled, CAST(:aid AS uuid), NOW())
                        ON CONFLICT (tenant_id, feature_code) DO UPDATE SET
                            is_enabled = EXCLUDED.is_enabled,
                            updated_by = EXCLUDED.updated_by,
                            updated_at = NOW()
                        """
                    ),
                    {
                        "tid": tenant_id,
                        "code": fcode,
                        "enabled": bool(val),
                        "aid": str(admin_id),
                    },
                )

    await db.commit()
    res = await list_admin_tenants_service(db, search="", page=1, page_size=200)
    for t in res["items"]:
        if str(t["id"]) == str(tenant_id):
            return t
    raise ValueError("Tenant not found")


async def list_admin_storefronts_service(
    db: AsyncSession, search: str = "", page: int = 1, page_size: int = 20
) -> Dict[str, Any]:
    offset = max(0, (page - 1) * page_size)
    q = f"%{search.strip().lower()}%" if search.strip() else ""
    total = (
        await db.execute(
            text(
                """
                SELECT COUNT(*)::int
                FROM storefronts sf
                WHERE sf.deleted_at IS NULL
                  AND (:q = '' OR lower(sf.name) LIKE :q OR lower(sf.slug) LIKE :q)
                """
            ),
            {"q": q},
        )
    ).scalar_one()

    rows = (
        await db.execute(
            text(
                """
                SELECT
                    sf.id, sf.tenant_id, t.name AS tenant_name, sf.name, sf.slug,
                    sf.domain, sf.status, sf.created_at,
                    (SELECT COUNT(*)::int FROM orders o WHERE o.storefront_id = sf.id) AS orders_count
                FROM storefronts sf
                INNER JOIN tenants t ON t.id = sf.tenant_id
                WHERE sf.deleted_at IS NULL
                  AND (:q = '' OR lower(sf.name) LIKE :q OR lower(sf.slug) LIKE :q)
                ORDER BY sf.created_at DESC
                LIMIT :limit OFFSET :offset
                """
            ),
            {"q": q, "limit": page_size, "offset": offset},
        )
    ).mappings().all()
    return {
        "items": [dict(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


async def update_admin_storefront_service(
    db: AsyncSession, storefront_id: str, status: str
) -> Dict[str, Any]:
    row = (
        await db.execute(
            text(
                """
                UPDATE storefronts
                SET status = :status, updated_at = NOW()
                WHERE id = CAST(:id AS uuid) AND deleted_at IS NULL
                RETURNING id, tenant_id, name, slug, domain, status, created_at
                """
            ),
            {"id": storefront_id, "status": status},
        )
    ).mappings().first()
    if not row:
        raise ValueError("Storefront not found")
    await db.commit()
    res = await list_admin_storefronts_service(db, search="", page=1, page_size=200)
    for sf in res["items"]:
        if str(sf["id"]) == str(storefront_id):
            return sf
    raise ValueError("Storefront not found")


async def list_admin_customers_service(
    db: AsyncSession, search: str = "", page: int = 1, page_size: int = 20
) -> Dict[str, Any]:
    """Aggregate all shoppers across oja (platform accounts + guest checkout emails)."""
    offset = max(0, (page - 1) * page_size)
    q = f"%{search.strip().lower()}%" if search.strip() else ""

    base_cte = """
        WITH all_emails AS (
            SELECT lower(email) AS email FROM platform_customers
            UNION
            SELECT lower(customer_email) AS email FROM orders WHERE customer_email IS NOT NULL AND customer_email <> ''
        )
    """

    total = (
        await db.execute(
            text(
                f"""
                {base_cte}
                SELECT COUNT(*)::int FROM all_emails
                WHERE (:q = '' OR email LIKE :q)
                """
            ),
            {"q": q},
        )
    ).scalar_one()

    rows = (
        await db.execute(
            text(
                f"""
                {base_cte}
                SELECT
                    ae.email,
                    pc.id AS platform_customer_id,
                    pc.first_name,
                    pc.last_name,
                    pc.phone,
                    (pc.id IS NOT NULL) AS has_oja_account,
                    COUNT(DISTINCT o.id)::int AS orders_count,
                    COALESCE(SUM(o.total) FILTER (WHERE o.status IN ('paid', 'processing', 'completed')), 0)::float AS total_spent,
                    COUNT(DISTINCT o.storefront_id)::int AS storefronts_count,
                    MAX(o.created_at) AS last_order_at
                FROM all_emails ae
                LEFT JOIN platform_customers pc ON lower(pc.email) = ae.email
                LEFT JOIN orders o ON lower(o.customer_email) = ae.email OR (pc.id IS NOT NULL AND o.platform_customer_id = pc.id)
                WHERE (:q = '' OR ae.email LIKE :q)
                GROUP BY ae.email, pc.id, pc.first_name, pc.last_name, pc.phone
                ORDER BY last_order_at DESC NULLS LAST, ae.email ASC
                LIMIT :limit OFFSET :offset
                """
            ),
            {"q": q, "limit": page_size, "offset": offset},
        )
    ).mappings().all()

    return {
        "items": [dict(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


async def list_admin_customer_orders_service(
    db: AsyncSession, email: str
) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            text(
                """
                SELECT DISTINCT ON (o.id)
                    o.id, o.order_number, o.storefront_id,
                    sf.name AS storefront_name, sf.slug AS storefront_slug,
                    t.name AS tenant_name, o.status, o.total::float AS total,
                    o.currency, o.customer_email, o.customer_name,
                    (o.customer_id IS NULL) AS is_guest_order,
                    o.created_at
                FROM orders o
                INNER JOIN storefronts sf ON sf.id = o.storefront_id
                INNER JOIN tenants t ON t.id = o.tenant_id
                LEFT JOIN platform_customers pc ON lower(pc.email) = lower(:email)
                WHERE lower(o.customer_email) = lower(:email)
                   OR (pc.id IS NOT NULL AND o.platform_customer_id = pc.id)
                ORDER BY o.id, o.created_at DESC
                """
            ),
            {"email": email.strip()},
        )
    ).mappings().all()

    orders: List[Dict[str, Any]] = []
    for r in rows:
        d = dict(r)
        items_rows = (
            await db.execute(
                text(
                    """
                    SELECT id, product_name, variant_label,
                           unit_price::float AS unit_price, quantity,
                           subtotal::float AS subtotal
                    FROM order_items
                    WHERE order_id = :order_id
                    ORDER BY id ASC
                    """
                ),
                {"order_id": r["id"]},
            )
        ).mappings().all()
        d["items"] = [dict(it) for it in items_rows]
        orders.append(d)

    orders.sort(key=lambda o: o["created_at"], reverse=True)
    return orders


async def list_admin_platform_tickets_service(
    db: AsyncSession, status: str = ""
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            text(
                """
                SELECT t.id, t.tenant_id, tn.name AS tenant_name,
                       t.storefront_id, sf.name AS storefront_name,
                       t.scope, t.ticket_number, t.customer_email,
                       t.customer_name, t.order_number, t.category,
                       t.subject, t.status, t.created_at, t.updated_at,
                       (SELECT COUNT(*)::int FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
                       (SELECT m.body FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
                FROM support_tickets t
                LEFT JOIN tenants tn ON tn.id = t.tenant_id
                LEFT JOIN storefronts sf ON sf.id = t.storefront_id
                WHERE t.scope = 'platform'
                  AND (:status = '' OR t.status = :status)
                ORDER BY t.updated_at DESC
                LIMIT 100
                """
            ),
            {"status": status or ""},
        )
    ).mappings().all()

    counts_rows = (
        await db.execute(
            text(
                """
                SELECT status, COUNT(*)::int AS count
                FROM support_tickets
                WHERE scope = 'platform'
                GROUP BY status
                """
            )
        )
    ).mappings().all()
    counts = {str(r["status"]): int(r["count"]) for r in counts_rows}
    return {"items": [dict(r) for r in rows], "counts": counts}


async def get_admin_platform_ticket_detail_service(
    db: AsyncSession, ticket_id: str
) -> Dict[str, Any]:
    row = (
        await db.execute(
            text(
                """
                SELECT t.id, t.tenant_id, tn.name AS tenant_name,
                       t.storefront_id, sf.name AS storefront_name,
                       t.scope, t.ticket_number, t.customer_email,
                       t.customer_name, t.order_number, t.category,
                       t.subject, t.status, t.created_at, t.updated_at
                FROM support_tickets t
                LEFT JOIN tenants tn ON tn.id = t.tenant_id
                LEFT JOIN storefronts sf ON sf.id = t.storefront_id
                WHERE t.id = CAST(:id AS uuid) AND t.scope = 'platform'
                LIMIT 1
                """
            ),
            {"id": ticket_id},
        )
    ).mappings().first()
    if not row:
        raise ValueError("Ticket not found")

    msgs = (
        await db.execute(
            text(
                """
                SELECT id, ticket_id, sender_type, sender_name, body, created_at
                FROM support_messages
                WHERE ticket_id = CAST(:id AS uuid)
                ORDER BY created_at ASC
                """
            ),
            {"id": ticket_id},
        )
    ).mappings().all()
    d = dict(row)
    d["messages"] = [dict(m) for m in msgs]
    d["message_count"] = len(d["messages"])
    return d


async def reply_admin_platform_ticket_service(
    db: AsyncSession, ticket_id: str, admin_name: str, body: str
) -> Dict[str, Any]:
    exists = (
        await db.execute(
            text(
                "SELECT id FROM support_tickets WHERE id = CAST(:id AS uuid) AND scope = 'platform' LIMIT 1"
            ),
            {"id": ticket_id},
        )
    ).first()
    if not exists:
        raise ValueError("Ticket not found")

    msg = (
        await db.execute(
            text(
                """
                INSERT INTO support_messages (ticket_id, sender_type, sender_name, body, created_at)
                VALUES (CAST(:tid AS uuid), 'merchant', :sname, :body, NOW())
                RETURNING id, ticket_id, sender_type, sender_name, body, created_at
                """
            ),
            {"tid": ticket_id, "sname": admin_name, "body": body.strip()},
        )
    ).mappings().first()
    await db.execute(
        text(
            "UPDATE support_tickets SET status = 'in_progress', updated_at = NOW() WHERE id = CAST(:tid AS uuid)"
        ),
        {"tid": ticket_id},
    )
    await db.commit()
    return dict(msg)


async def update_admin_platform_ticket_status_service(
    db: AsyncSession, ticket_id: str, status: str
) -> Dict[str, Any]:
    res = await db.execute(
        text(
            "UPDATE support_tickets SET status = :status, updated_at = NOW() WHERE id = CAST(:id AS uuid) AND scope = 'platform' RETURNING id"
        ),
        {"id": ticket_id, "status": status},
    )
    if not res.first():
        raise ValueError("Ticket not found")
    await db.commit()
    return await get_admin_platform_ticket_detail_service(db, ticket_id)
