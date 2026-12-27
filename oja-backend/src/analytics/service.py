from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.analytics.schemas import DashboardSchema

GET_TOTAL_ACTIVE_STOREFRONTS = text("""
    SELECT COUNT(*) FROM storefronts WHERE tenant_id = :tenant_id AND status = 'active';
""")

GET_TOTAL_VISIBLE_PRODUCTS = text("""
    SELECT COUNT(*)
    FROM products
    INNER JOIN storefront_products
        ON products.id = storefront_products.product_id
    WHERE products.tenant_id = :tenant_id
    AND storefront_products.is_visible = true;
""")

GET_TOTAL_PRODUCTS = text("""
    SELECT COUNT(*) FROM products WHERE tenant_id = :tenant_id;
""")

GET_TOTAL_USERS = text("""
    SELECT COUNT(*) FROM users WHERE tenant_id = :tenant_id AND is_active = true AND deleted_at IS NULL;
""")

GET_TOTAL_GROUPS = text("""
    SELECT COUNT(*) FROM groups WHERE tenant_id = :tenant_id;
""")


async def get_total_active_storefronts_service(db: AsyncSession, tenant_id: str):
    result = await db.execute(GET_TOTAL_ACTIVE_STOREFRONTS, {"tenant_id": tenant_id})
    return result.scalar_one()


async def get_total_groups_service(db: AsyncSession, tenant_id: str):
    result = await db.execute(GET_TOTAL_GROUPS, {"tenant_id": tenant_id})
    return result.scalar_one()


# async def get_total_visible_products_service(db: AsyncSession, tenant_id: str):
#     result = await db.execute(GET_TOTAL_VISIBLE_PRODUCTS, {"tenant_id": tenant_id})
#     return result.scalar_one()


async def get_total_products_service(db: AsyncSession, tenant_id: str):
    result = await db.execute(GET_TOTAL_PRODUCTS, {"tenant_id": tenant_id})
    return result.scalar_one()


async def get_total_users_service(db: AsyncSession, tenant_id: str):
    result = await db.execute(GET_TOTAL_USERS, {"tenant_id": tenant_id})
    return result.scalar_one()


async def get_dashboard_data_service(db: AsyncSession, tenant_id: str):
    total_active_storefronts = await get_total_active_storefronts_service(db, tenant_id)
    total_groups = await get_total_groups_service(db, tenant_id)
    total_visible_products = await get_total_products_service(db, tenant_id)
    total_users = await get_total_users_service(db, tenant_id)
    return DashboardSchema(
        TotalActiveStorefrontsCount=total_active_storefronts,
        TotalGroupsCount=total_groups,
        TotalVisibleProductsCount=total_visible_products,
        TotalUsersCount=total_users,
    )

# ---- Commerce analytics -------------------------------------------------

RECORD_EVENT = text("""
    INSERT INTO analytics_events (tenant_id, storefront_id, customer_id, session_id, event_type, product_id, metadata, created_at)
    SELECT sf.tenant_id, sf.id, NULL, :session_id, :event_type, :product_id, CAST(:metadata AS jsonb), NOW()
    FROM storefronts sf
    WHERE sf.id = :storefront_id AND sf.status = 'active' AND sf.deleted_at IS NULL
""")

SALES_SERIES = text("""
    SELECT TO_CHAR(date_trunc('day', created_at), 'YYYY-MM-DD') AS date,
           COUNT(*)::int AS orders,
           COALESCE(SUM(total), 0)::float AS revenue
    FROM orders
    WHERE storefront_id = :storefront_id
      AND created_at >= NOW() - (:days * INTERVAL '1 day')
      AND status IN ('paid', 'processing', 'completed')
    GROUP BY 1
    ORDER BY 1
""")

SALES_SERIES_TENANT = text("""
    SELECT TO_CHAR(date_trunc('day', o.created_at), 'YYYY-MM-DD') AS date,
           COUNT(*)::int AS orders,
           COALESCE(SUM(o.total), 0)::float AS revenue
    FROM orders o
    INNER JOIN storefronts sf ON sf.id = o.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND o.created_at >= NOW() - (:days * INTERVAL '1 day')
      AND o.status IN ('paid', 'processing', 'completed')
    GROUP BY 1
    ORDER BY 1
""")

TOP_PRODUCTS = text("""
    SELECT
        p.id,
        p.name,
        p.main_image_url,
        COUNT(oi.id)::int AS units_sold,
        COALESCE(SUM(oi.subtotal), 0)::float AS revenue
    FROM order_items oi
    INNER JOIN orders o ON o.id = oi.order_id
    INNER JOIN products p ON p.id = oi.product_id
    INNER JOIN storefronts sf ON sf.id = o.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR o.storefront_id = :storefront_id)
      AND o.created_at >= NOW() - (:days * INTERVAL '1 day')
      AND o.status IN ('paid', 'processing', 'completed')
    GROUP BY p.id, p.name, p.main_image_url
    ORDER BY revenue DESC
    LIMIT :limit
""")

RECENT_EVENTS = text("""
    SELECT e.event_type, e.product_id, e.metadata, e.created_at, p.name AS product_name
    FROM analytics_events e
    INNER JOIN storefronts sf ON sf.id = e.storefront_id
    LEFT JOIN products p ON p.id = e.product_id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR e.storefront_id = :storefront_id)
      AND e.created_at >= NOW() - (:days * INTERVAL '1 day')
    ORDER BY e.created_at DESC
    LIMIT :limit
""")

SUMMARY = text("""
    SELECT
        COUNT(*) FILTER (WHERE o.status IN ('paid','processing','completed'))::int AS paid_orders,
        COALESCE(SUM(o.total) FILTER (WHERE o.status IN ('paid','processing','completed')), 0)::float AS revenue,
        COUNT(DISTINCT o.customer_id)::int AS customers,
        COALESCE(AVG(o.total) FILTER (WHERE o.status IN ('paid','processing','completed')), 0)::float AS average_order_value
    FROM orders o
    INNER JOIN storefronts sf ON sf.id = o.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR o.storefront_id = :storefront_id)
      AND o.created_at >= NOW() - (:days * INTERVAL '1 day')
""")

VIEW_COUNTS = text("""
    SELECT
        p.id AS product_id,
        p.name,
        p.main_image_url,
        p.type AS product_type,
        COALESCE(p.base_price, 0)::float AS base_price,
        MIN(pv.price)::float AS min_price,
        MAX(pv.price)::float AS max_price,
        COUNT(DISTINCT pv.id)::int AS variant_count,
        COUNT(DISTINCT e.id)::int AS views
    FROM analytics_events e
    INNER JOIN storefronts sf ON sf.id = e.storefront_id
    INNER JOIN products p ON p.id = e.product_id
    LEFT JOIN product_variants pv ON pv.product_id = p.id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR e.storefront_id = :storefront_id)
      AND e.event_type = 'product_view'
      AND e.created_at >= NOW() - (:days * INTERVAL '1 day')
      AND e.product_id IS NOT NULL
    GROUP BY p.id, p.name, p.main_image_url, p.type, p.base_price
    ORDER BY views DESC
    LIMIT :limit
""")

TOGETHER = text("""
    SELECT p.id AS product_id, p.name AS product_name, p.main_image_url,
           p.base_price, p.type AS product_type, COUNT(*)::int AS score
    FROM (
        SELECT DISTINCT oi.order_id, other.product_id
        FROM order_items oi
        INNER JOIN orders o ON o.id = oi.order_id
        INNER JOIN storefronts sf ON sf.id = o.storefront_id
        INNER JOIN order_items other ON other.order_id = o.id AND other.product_id <> oi.product_id
        WHERE sf.tenant_id = :tenant_id
          AND (CAST(:storefront_id AS uuid) IS NULL OR o.storefront_id = :storefront_id)
          AND o.status IN ('paid', 'processing', 'completed')
          AND oi.product_id = CAST(:product_id AS uuid)
    ) pairs
    INNER JOIN products p ON p.id = pairs.product_id
    INNER JOIN storefront_products sp
      ON sp.product_id = p.id
     AND (CAST(:storefront_id AS uuid) IS NULL OR sp.storefront_id = :storefront_id)
    WHERE sp.is_visible = TRUE
    GROUP BY p.id, p.name, p.main_image_url, p.base_price, p.type
    ORDER BY score DESC, p.name ASC
    LIMIT :limit
""")

VIEWED_TOGETHER = text("""
    SELECT p.id AS product_id, p.name AS product_name, p.main_image_url,
           p.base_price, p.type AS product_type, COUNT(*)::int AS score
    FROM (
        SELECT DISTINCT e.session_id, other.product_id
        FROM analytics_events e
        INNER JOIN analytics_events other
          ON other.session_id = e.session_id
         AND other.event_type = 'product_view'
         AND other.product_id <> e.product_id
        INNER JOIN storefronts sf ON sf.id = e.storefront_id
        WHERE sf.tenant_id = :tenant_id
          AND (CAST(:storefront_id AS uuid) IS NULL OR e.storefront_id = :storefront_id)
          AND e.event_type = 'product_view'
          AND e.product_id = CAST(:product_id AS uuid)
          AND e.session_id IS NOT NULL
    ) pairs
    INNER JOIN products p ON p.id = pairs.product_id
    INNER JOIN storefront_products sp
      ON sp.product_id = p.id
     AND (CAST(:storefront_id AS uuid) IS NULL OR sp.storefront_id = :storefront_id)
    WHERE sp.is_visible = TRUE
    GROUP BY p.id, p.name, p.main_image_url, p.base_price, p.type
    ORDER BY score DESC, p.name ASC
    LIMIT :limit
""")


async def record_event_service(db: AsyncSession, storefront_id: str, event_type: str, product_id=None, session_id=None, metadata=None) -> bool:
    allowed = {"product_view", "page_view", "add_to_cart", "search", "purchase", "subscribe"}
    if event_type not in allowed:
        raise ValueError("Invalid event type")
    result = await db.execute(
        RECORD_EVENT,
        {
            "storefront_id": storefront_id,
            "event_type": event_type,
            "product_id": product_id,
            "session_id": session_id,
            "metadata": __import__("json").dumps(metadata or {}),
        },
    )
    await db.commit()
    return result.rowcount > 0


async def get_commerce_analytics_service(db: AsyncSession, tenant_id: str, storefront_id=None, days=30, limit=10):
    base = {"tenant_id": tenant_id, "storefront_id": storefront_id, "days": int(days)}
    summary = (await db.execute(SUMMARY, base)).mappings().first()
    series_params = (
        {"tenant_id": tenant_id, "days": int(days)}
        if storefront_id is None
        else {"storefront_id": storefront_id, "days": int(days)}
    )
    series = (await db.execute(
        SALES_SERIES_TENANT if storefront_id is None else SALES_SERIES,
        series_params,
    )).mappings().all()
    list_params = {**base, "limit": int(limit)}
    top_products = (await db.execute(TOP_PRODUCTS, list_params)).mappings().all()
    recent_events = (await db.execute(RECENT_EVENTS, list_params)).mappings().all()
    views = (await db.execute(VIEW_COUNTS, list_params)).mappings().all()
    return {
        "summary": dict(summary) if summary else {
            "paid_orders": 0, "revenue": 0, "customers": 0, "average_order_value": 0,
        },
        "sales_series": [dict(r) for r in series],
        "top_products": [dict(r) for r in top_products],
        "most_viewed": [dict(r) for r in views],
        "recent_events": [dict(r) for r in recent_events],
    }


async def get_recommendations_service(db: AsyncSession, tenant_id: str, product_id: str, storefront_id=None, limit=8):
    params = {
        "tenant_id": tenant_id, "storefront_id": storefront_id,
        "product_id": product_id, "limit": limit,
    }
    bought = [dict(r) for r in (await db.execute(TOGETHER, params)).mappings().all()]
    viewed = [dict(r) for r in (await db.execute(VIEWED_TOGETHER, params)).mappings().all()]
    results = []
    seen = {product_id}
    for rows, basis in ((bought, "bought_together"), (viewed, "viewed_together")):
        for row in rows:
            pid = str(row["product_id"])
            if pid in seen or len(results) >= limit:
                continue
            seen.add(pid)
            row["product_id"] = pid
            row["basis"] = basis
            results.append(row)
    return results
