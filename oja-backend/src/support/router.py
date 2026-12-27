from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.dependencies import get_db, require_permission
from src.customers.dependencies import get_customer_or_none
from src.support.schemas import (
    PlatformTicketCreateIn,
    SupportMessageOut,
    SupportTicketDetailOut,
    SupportTicketListOut,
    SupportTicketOut,
    TicketCreateIn,
    TicketMessageIn,
    TicketStatusUpdateIn,
)
from src.support.service import (
    add_customer_message_service,
    add_merchant_platform_message_service,
    add_merchant_reply_service,
    create_merchant_platform_ticket_service,
    create_storefront_ticket_service,
    get_customer_ticket_detail_service,
    get_tenant_ticket_detail_service,
    list_customer_tickets_service,
    list_merchant_platform_tickets_service,
    list_tenant_tickets_service,
    update_ticket_status_service,
)

support_router = APIRouter(prefix="/support", tags=["Support"])


def _tenant(current_user: dict) -> str:
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return str(tenant_id)


@support_router.post(
    "/storefront/{storefront_id}/tickets", response_model=SupportTicketDetailOut
)
async def create_storefront_ticket(
    storefront_id: str,
    data: TicketCreateIn,
    db: AsyncSession = Depends(get_db),
    customer=Depends(get_customer_or_none),
):
    customer_id = customer["customer_id"] if customer else None
    try:
        return await create_storefront_ticket_service(
            db, storefront_id, customer_id, data.model_dump()
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.get(
    "/storefront/{storefront_id}/tickets", response_model=List[SupportTicketOut]
)
async def list_storefront_customer_tickets(
    storefront_id: str,
    email: Optional[str] = Query(None),
    ticket_number: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    customer=Depends(get_customer_or_none),
):
    customer_id = customer["customer_id"] if customer else None
    resolved_email = customer["email"] if customer else email
    return await list_customer_tickets_service(
        db, storefront_id, customer_id, resolved_email, ticket_number
    )


@support_router.get(
    "/storefront/{storefront_id}/tickets/{ticket_id}",
    response_model=SupportTicketDetailOut,
)
async def get_storefront_customer_ticket(
    storefront_id: str,
    ticket_id: str,
    email: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    customer=Depends(get_customer_or_none),
):
    customer_id = customer["customer_id"] if customer else None
    resolved_email = customer["email"] if customer else email
    try:
        return await get_customer_ticket_detail_service(
            db, storefront_id, ticket_id, customer_id, resolved_email
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.post(
    "/storefront/{storefront_id}/tickets/{ticket_id}/messages",
    response_model=SupportMessageOut,
)
async def post_storefront_customer_message(
    storefront_id: str,
    ticket_id: str,
    data: TicketMessageIn,
    db: AsyncSession = Depends(get_db),
    customer=Depends(get_customer_or_none),
):
    customer_id = customer["customer_id"] if customer else None
    resolved_email = (
        customer["email"]
        if customer
        else (str(data.customer_email) if data.customer_email else None)
    )
    try:
        return await add_customer_message_service(
            db, storefront_id, ticket_id, customer_id, resolved_email, data.body
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.get("/manage/tickets", response_model=SupportTicketListOut)
async def list_manage_tickets(
    storefront_id: Optional[str] = Query(None),
    status: Optional[str] = Query(
        None, pattern="^(open|in_progress|resolved|closed)$"
    ),
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    return await list_tenant_tickets_service(
        db, _tenant(current_user), storefront_id, status
    )


@support_router.get(
    "/manage/tickets/{ticket_id}", response_model=SupportTicketDetailOut
)
async def get_manage_ticket(
    ticket_id: str,
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await get_tenant_ticket_detail_service(
            db, _tenant(current_user), ticket_id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.post(
    "/manage/tickets/{ticket_id}/messages", response_model=SupportMessageOut
)
async def post_merchant_reply(
    ticket_id: str,
    data: TicketMessageIn,
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    sender_name = (
        current_user.get("first_name")
        or current_user.get("email")
        or "Store Support"
    )
    try:
        return await add_merchant_reply_service(
            db, _tenant(current_user), ticket_id, str(sender_name), data.body
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.patch(
    "/manage/tickets/{ticket_id}/status", response_model=SupportTicketDetailOut
)
async def patch_ticket_status(
    ticket_id: str,
    data: TicketStatusUpdateIn,
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await update_ticket_status_service(
            db, _tenant(current_user), ticket_id, data.status
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.get("/platform/tickets", response_model=SupportTicketListOut)
async def list_platform_tickets(
    status: Optional[str] = Query(
        None, pattern="^(open|in_progress|resolved|closed)$"
    ),
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    return await list_merchant_platform_tickets_service(
        db, _tenant(current_user), status
    )


@support_router.post("/platform/tickets", response_model=SupportTicketDetailOut)
async def create_platform_ticket(
    data: PlatformTicketCreateIn,
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    sender_email = str(current_user.get("email") or "merchant@oja.ng")
    sender_name = str(
        current_user.get("first_name") or current_user.get("email") or "Merchant"
    )
    return await create_merchant_platform_ticket_service(
        db, _tenant(current_user), sender_email, sender_name, data.model_dump()
    )


@support_router.get(
    "/platform/tickets/{ticket_id}", response_model=SupportTicketDetailOut
)
async def get_platform_ticket(
    ticket_id: str,
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await get_tenant_ticket_detail_service(
            db, _tenant(current_user), ticket_id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@support_router.post(
    "/platform/tickets/{ticket_id}/messages", response_model=SupportMessageOut
)
async def post_platform_ticket_message(
    ticket_id: str,
    data: TicketMessageIn,
    current_user: dict = Depends(require_permission("orders:read")),
    db: AsyncSession = Depends(get_db),
):
    sender_name = str(
        current_user.get("first_name") or current_user.get("email") or "Merchant"
    )
    try:
        return await add_merchant_platform_message_service(
            db, _tenant(current_user), ticket_id, sender_name, data.body
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
