from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.analytics.schemas import AnalyticsEventIn, AnalyticsEventOut
from src.analytics.service import (
    get_commerce_analytics_service,
    get_dashboard_data_service,
    get_recommendations_service,
    record_event_service,
)
from src.core.dependencies import get_current_user, get_db, require_permission
from src.subscriptions.dependencies import require_feature

analytics_router = APIRouter(prefix="/analytics", tags=["Analytics"])


@analytics_router.get("/dashboard")
async def get_dashboard_data(
    db: AsyncSession = Depends(get_db), current_user: dict = Depends(get_current_user)
):
    tenant_id = current_user["tenant_id"]
    return await get_dashboard_data_service(db, tenant_id)


@analytics_router.post("/events", response_model=AnalyticsEventOut)
async def track_event(data: AnalyticsEventIn, db: AsyncSession = Depends(get_db)):
    try:
        ok = await record_event_service(
            db, data.storefront_id, data.event_type, data.product_id,
            data.session_id, data.metadata,
        )
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    return AnalyticsEventOut(ok=ok)


@analytics_router.get("/commerce", dependencies=[Depends(require_feature("commerce_analytics"))])
async def get_commerce_analytics(
    storefront_id: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(10, ge=1, le=50),
    current_user: dict = Depends(require_permission("analytics:read")),
    db: AsyncSession = Depends(get_db),
):
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")
    return await get_commerce_analytics_service(db, tenant_id, storefront_id, days, limit)


@analytics_router.get("/public/recommendations/{product_id}")
async def get_public_recommendations(
    product_id: str,
    storefront_id: str = Query(...),
    limit: int = Query(8, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import text
    sf = (await db.execute(text(
        """
        SELECT tenant_id FROM storefronts
        WHERE id = :storefront_id AND status = 'active' AND deleted_at IS NULL LIMIT 1
        """
    ), {"storefront_id": storefront_id})).mappings().first()
    if not sf:
        raise HTTPException(404, "Storefront not found")
    return await get_recommendations_service(db, str(sf["tenant_id"]), product_id, storefront_id, limit)


@analytics_router.get("/recommendations/{product_id}", dependencies=[Depends(require_feature("commerce_analytics"))])
async def get_recommendations(
    product_id: str,
    storefront_id: Optional[str] = Query(None),
    limit: int = Query(8, ge=1, le=20),
    current_user: dict = Depends(require_permission("analytics:read")),
    db: AsyncSession = Depends(get_db),
):
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")
    return await get_recommendations_service(db, tenant_id, product_id, storefront_id, limit)
