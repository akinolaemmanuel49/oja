from typing import Any, Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


GET_STOREFRONT_TENANT = text(
    """
    SELECT id, tenant_id, name FROM storefronts
    WHERE id = :storefront_id AND status = 'active' AND deleted_at IS NULL
    LIMIT 1
    """
)

UPSERT_SUBSCRIBER = text(
    """
    INSERT INTO mailing_list_subscribers (
        tenant_id, storefront_id, email, first_name, last_name, source, status,
        subscribed_at, unsubscribed_at, created_at, updated_at
    )
    VALUES (
        :tenant_id, :storefront_id, lower(:email), :first_name, :last_name, :source, 'subscribed',
        NOW(), NULL, NOW(), NOW()
    )
    ON CONFLICT (storefront_id, email)
    DO UPDATE SET
        first_name = COALESCE(EXCLUDED.first_name, mailing_list_subscribers.first_name),
        last_name = COALESCE(EXCLUDED.last_name, mailing_list_subscribers.last_name),
        status = 'subscribed',
        source = EXCLUDED.source,
        unsubscribed_at = NULL,
        updated_at = NOW()
    RETURNING id, storefront_id, email, first_name, last_name, status, source, subscribed_at, unsubscribed_at
    """
)

UNSUBSCRIBE = text(
    """
    UPDATE mailing_list_subscribers
    SET status = 'unsubscribed', unsubscribed_at = NOW(), updated_at = NOW()
    WHERE storefront_id = :storefront_id AND lower(email) = lower(:email)
    RETURNING id, storefront_id, email, first_name, last_name, status, source,
              subscribed_at, unsubscribed_at
    """
)


LIST_SUBSCRIBERS = text(
    """
    SELECT s.id, s.storefront_id, s.email, s.first_name, s.last_name, s.status, s.source,
           s.subscribed_at, s.unsubscribed_at
    FROM mailing_list_subscribers s
    INNER JOIN storefronts sf ON sf.id = s.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR s.storefront_id = :storefront_id)
      AND (:status = '' OR s.status = :status)
    ORDER BY s.subscribed_at DESC
    LIMIT :limit OFFSET :offset
    """
)

COUNT_SUBSCRIBERS = text(
    """
    SELECT COUNT(*)
    FROM mailing_list_subscribers s
    INNER JOIN storefronts sf ON sf.id = s.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR s.storefront_id = :storefront_id)
      AND (:status = '' OR s.status = :status)
    """
)


async def subscribe_service(
    db: AsyncSession,
    storefront_id: str,
    email: str,
    first_name: Optional[str],
    last_name: Optional[str],
    source: str,
) -> Dict[str, Any]:
    sf = (await db.execute(GET_STOREFRONT_TENANT, {"storefront_id": storefront_id})).mappings().first()
    if not sf:
        raise ValueError("Storefront not found")
    try:
        from src.subscriptions.service import get_tenant_subscription_service

        sub = await get_tenant_subscription_service(db, str(sf["tenant_id"]))
        if not sub.entitlements.get("mailing_list", False):
            raise PermissionError(
                "Newsletter subscriptions are not available on this store's current plan."
            )
    except PermissionError:
        raise
    except Exception:
        pass
    res = await db.execute(
        UPSERT_SUBSCRIBER,
        {
            "tenant_id": sf["tenant_id"],
            "storefront_id": storefront_id,
            "email": email,
            "first_name": (first_name or "").strip() or None,
            "last_name": (last_name or "").strip() or None,
            "source": source or "form",
        },
    )
    row = res.mappings().first()
    await db.commit()
    return dict(row)


async def list_subscribers_service(
    db: AsyncSession,
    tenant_id: str,
    storefront_id: Optional[str],
    status: Optional[str],
    limit: int = 100,
    offset: int = 0,
) -> Dict[str, Any]:
    params = {
        "tenant_id": tenant_id,
        "storefront_id": storefront_id,
        "status": status or "",
        "limit": limit,
        "offset": offset,
    }
    rows = (await db.execute(LIST_SUBSCRIBERS, params)).mappings().all()
    total = (await db.execute(COUNT_SUBSCRIBERS, params)).scalar_one()
    return {"items": [dict(r) for r in rows], "total": int(total)}


async def unsubscribe_service(db: AsyncSession, storefront_id: str, email: str) -> Dict[str, Any]:
    result = await db.execute(
        UNSUBSCRIBE, {"storefront_id": storefront_id, "email": email}
    )
    row = result.mappings().first()
    if not row:
        raise ValueError("Subscription not found")
    await db.commit()
    return dict(row)
