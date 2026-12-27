from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from src.admin.auth import (
    authenticate_platform_admin,
    clear_admin_session_cookie,
    require_platform_admin,
    set_admin_session_cookie,
)
from src.admin.schemas import (
    AdminCustomerOrderOut,
    AdminFeatureFlagOut,
    AdminFeatureFlagUpdateIn,
    AdminLoginIn,
    AdminOverviewOut,
    AdminPlanOut,
    AdminPlanUpdateIn,
    AdminStorefrontOut,
    AdminStorefrontUpdateIn,
    AdminTenantOut,
    AdminTenantUpdateIn,
    AdminTicketReplyIn,
    AdminTicketStatusUpdateIn,
    PaginatedAdminResponse,
    PlatformAdminOut,
)
from src.admin.service import (
    get_admin_overview_service,
    get_admin_platform_ticket_detail_service,
    list_admin_customer_orders_service,
    list_admin_customers_service,
    list_admin_features_service,
    list_admin_plans_service,
    list_admin_platform_tickets_service,
    list_admin_storefronts_service,
    list_admin_tenants_service,
    reply_admin_platform_ticket_service,
    set_admin_feature_flag_service,
    update_admin_plan_service,
    update_admin_platform_ticket_status_service,
    update_admin_storefront_service,
    update_admin_tenant_service,
)
from src.core.dependencies import get_db

admin_router = APIRouter(prefix="/admin", tags=["Platform Admin"])


@admin_router.post("/auth/login", response_model=PlatformAdminOut)
async def admin_login(
    data: AdminLoginIn,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    admin = await authenticate_platform_admin(db, data.email, data.password)
    if not admin:
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    set_admin_session_cookie(response, str(admin["id"]), admin["email"])
    return admin


@admin_router.post("/auth/logout")
async def admin_logout(response: Response):
    clear_admin_session_cookie(response)
    return {"message": "Signed out"}


@admin_router.get("/auth/me", response_model=PlatformAdminOut)
async def admin_me(admin: dict = Depends(require_platform_admin)):
    return admin


@admin_router.get("/overview", response_model=AdminOverviewOut)
async def admin_overview(
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await get_admin_overview_service(db)


@admin_router.get("/features", response_model=List[AdminFeatureFlagOut])
async def admin_list_features(
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_features_service(db)


@admin_router.put(
    "/features/{feature_code}", response_model=AdminFeatureFlagOut
)
async def admin_update_feature(
    feature_code: str,
    data: AdminFeatureFlagUpdateIn,
    admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await set_admin_feature_flag_service(
            db,
            feature_code,
            str(admin["id"]),
            is_enabled=data.is_globally_enabled,
            is_beta=data.is_beta,
            beta_plan_code=data.beta_plan_code,
            beta_tenant_ids=data.beta_tenant_ids,
        )
    except ValueError as e:
        msg = str(e)
        status_code = 404 if "Unknown feature" in msg else 400
        raise HTTPException(status_code=status_code, detail=msg) from e


@admin_router.get("/plans", response_model=List[AdminPlanOut])
async def admin_list_plans(
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_plans_service(db)


@admin_router.put("/plans/{plan_code}", response_model=AdminPlanOut)
async def admin_update_plan(
    plan_code: str,
    data: AdminPlanUpdateIn,
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await update_admin_plan_service(
            db, plan_code, data.model_dump(exclude_unset=True)
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@admin_router.get("/tenants", response_model=PaginatedAdminResponse)
async def admin_list_tenants(
    search: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_tenants_service(db, search=search, page=page, page_size=page_size)


@admin_router.patch("/tenants/{tenant_id}", response_model=AdminTenantOut)
async def admin_update_tenant(
    tenant_id: str,
    data: AdminTenantUpdateIn,
    admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await update_admin_tenant_service(
            db, tenant_id, data.model_dump(exclude_unset=True), str(admin["id"])
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@admin_router.get("/storefronts", response_model=PaginatedAdminResponse)
async def admin_list_storefronts(
    search: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_storefronts_service(
        db, search=search, page=page, page_size=page_size
    )


@admin_router.patch(
    "/storefronts/{storefront_id}", response_model=AdminStorefrontOut
)
async def admin_update_storefront(
    storefront_id: str,
    data: AdminStorefrontUpdateIn,
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await update_admin_storefront_service(db, storefront_id, data.status)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@admin_router.get("/customers", response_model=PaginatedAdminResponse)
async def admin_list_customers(
    search: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_customers_service(
        db, search=search, page=page, page_size=page_size
    )


@admin_router.get(
    "/customers/orders", response_model=List[AdminCustomerOrderOut]
)
async def admin_customer_orders(
    email: str = Query(..., min_length=3),
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_customer_orders_service(db, email)


@admin_router.get("/support/tickets")
async def admin_list_platform_tickets(
    status: Optional[str] = Query(None),
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    return await list_admin_platform_tickets_service(db, status=status or "")


@admin_router.get("/support/tickets/{ticket_id}")
async def admin_get_platform_ticket(
    ticket_id: str,
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await get_admin_platform_ticket_detail_service(db, ticket_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@admin_router.post("/support/tickets/{ticket_id}/messages")
async def admin_reply_platform_ticket(
    ticket_id: str,
    data: AdminTicketReplyIn,
    admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await reply_admin_platform_ticket_service(
            db, ticket_id, admin.get("full_name") or "Oja Platform Support", data.body
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@admin_router.patch("/support/tickets/{ticket_id}")
async def admin_update_platform_ticket_status(
    ticket_id: str,
    data: AdminTicketStatusUpdateIn,
    _admin: dict = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await update_admin_platform_ticket_status_service(
            db, ticket_id, data.status
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
