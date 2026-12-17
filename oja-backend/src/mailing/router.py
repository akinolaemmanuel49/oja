from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.dependencies import get_db, require_permission
from src.subscriptions.dependencies import require_feature
from src.mailing.schemas import MailingListOut, MailingSubscribeIn, MailingSubscriberOut
from src.mailing.service import (
    list_subscribers_service,
    subscribe_service,
    unsubscribe_service,
)

mailing_router = APIRouter(prefix="/mailing", tags=["Mailing"])


@mailing_router.post("/subscribe", response_model=MailingSubscriberOut)
async def subscribe(data: MailingSubscribeIn, db: AsyncSession = Depends(get_db)):
    try:
        return await subscribe_service(
            db,
            str(data.storefront_id),
            str(data.email),
            data.first_name,
            data.last_name,
            data.source,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@mailing_router.get("/subscribers", response_model=MailingListOut, dependencies=[Depends(require_feature("mailing_list"))])
async def list_subscribers(
    storefront_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")
    return await list_subscribers_service(db, tenant_id, storefront_id, status, limit, offset)


@mailing_router.post("/unsubscribe", response_model=MailingSubscriberOut)
async def unsubscribe(data: MailingSubscribeIn, db: AsyncSession = Depends(get_db)):
    try:
        return await unsubscribe_service(db, str(data.storefront_id), str(data.email))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
