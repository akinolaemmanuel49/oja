"""Platform Admin service: overview, global feature flags, plans, tenants, storefronts, cross-store orders, and platform support."""

import json
import logging
from typing import Any, Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.email import send_feature_status_email
from src.subscriptions.entitlements import FEATURE_REGISTRY, list_feature_catalog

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
            text("SELECT feature_code, is_globally_enabled FROM platform_feature_flags")
        )
    ).mappings().all()
    flag_map = {str(r["feature_code"]): bool(r["is_globally_enabled"]) for r in rows}
    catalog = list_feature_catalog()
    for item in catalog:
        item["is_globally_enabled"] = flag_map.get(item["code"], True)
    return catalog


async def set_admin_feature_flag_service(
    db: AsyncSession, feature_code: str, is_enabled: bool, admin_id: str
) -> Dict[str, Any]:
    if feature_code not in FEATURE_REGISTRY:
        raise ValueError("Unknown feature code")
    await db.execute(
        text(
            """
            INSERT INTO platform_feature_flags (feature_code, is_globally_enabled, updated_by, updated_at)
            VALUES (:code, :enabled, CAST(:admin_id AS uuid), NOW())
            ON CONFLICT (feature_code) DO UPDATE SET
                is_globally_enabled = EXCLUDED.is_globally_enabled,
                updated_by = EXCLUDED.updated_by,
                updated_at = NOW()
            """
        ),
        {"code": feature_code, "enabled": is_enabled, "admin_id": str(admin_id)},
    )
    await db.commit()
    defn = FEATURE_REGISTRY[feature_code]  # type: ignore[index]

    notified_count = 0
    try:
        recipients = (
            await db.execute(
                text(
                    """
                    SELECT DISTINCT u.email, u.first_name
                    FROM users u
                    WHERE u.is_active = TRUE
                      AND u.deleted_at IS NULL
                      AND u.is_root = TRUE
                      AND u.email IS NOT NULL
                      AND u.email != ''
                    """
                )
            )
        ).mappings().all()
        for row in recipients:
            try:
                send_feature_status_email(
                    to=str(row["email"]),
                    feature_label=defn.label,
                    is_enabled=is_enabled,
                    recipient_name=row.get("first_name"),
                )
                notified_count += 1
            except Exception as exc:
                logger.warning(
                    "Failed to send feature status email to %s: %s",
                    row.get("email"),
                    exc,
                )
    except Exception as exc:
        logger.warning("Failed to load tenant owners for feature notice: %s", exc)

    return {
        "code": defn.code,
        "label": defn.label,
        "description": defn.description,
        "min_plan": defn.min_plan,
        "category": defn.category,
        "is_globally_enabled": is_enabled,
        "notified_count": notified_count,
    }


async def list_admin_plans_service(db: AsyncSession) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            text(
                """
                SELECT code, name, description, price_monthly_kobo, price_yearly_kobo,
                       currency, max_storefronts, max_products, max_team_members,
                       platform_fee_bps, features, is_active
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
        out.append(d)
    return out


async def update_admin_plan_service(
    db: AsyncSession, plan_code: str, payload: Dict[str, Any]
) -> Dict[str, Any]:
    existing = (
        await db.execute(
            text("SELECT code FROM subscription_plans WHERE code = :code LIMIT 1"),
            {"code": plan_code},
        )
    ).first()
    if not existing:
        raise ValueError("Plan not found")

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
                    is_active = COALESCE(:is_active, is_active)
                WHERE code = :code
                RETURNING code, name, description, price_monthly_kobo, price_yearly_kobo,
                          currency, max_storefronts, max_products, max_team_members,
                          platform_fee_bps, features, is_active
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
                "is_active": payload.get("is_active"),
            },
        )
    ).mappings().first()
    await db.commit()
    d = dict(row)
    if isinstance(d.get("features"), str):
        d["features"] = json.loads(d["features"])
    d["features"] = [str(f) for f in (d.get("features") or [])]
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
