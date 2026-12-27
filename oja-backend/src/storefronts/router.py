from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.core.dependencies import get_db, require_permission
from src.core.responses import PaginatedResponse
from src.storefronts.checklist import evaluate_and_reconcile_storefront_checklist
from src.storefronts.schemas import (
    DesignConfigResponse,
    SaveDesignRequest,
    StorefrontChecklistOut,
    StorefrontCreate,
    StorefrontOut,
    StorefrontUpdate,
)
from src.storefronts.service import (
    build_storefront_robots_txt,
    build_storefront_sitemap_xml,
    create_storefront_service,
    delete_storefront_service,
    get_design_config_service,
    get_resolve_slug_and_get_storefront_service,
    get_storefront_seo_data_service,
    get_storefront_service,
    list_storefronts_service,
    save_design_config_service,
    update_storefront_service,
)

storefront_router = APIRouter(prefix="/storefronts", tags=["Storefronts - Management"])


@storefront_router.post(
    "/", response_model=StorefrontOut, status_code=status.HTTP_201_CREATED
)
async def create_storefront(
    data: StorefrontCreate,
    current_user: dict = Depends(require_permission("storefronts:create")),
    db: AsyncSession = Depends(get_db),
):
    try:
        tenant_id = current_user.get("tenant_id")
        if not tenant_id:
            raise HTTPException(403, "No tenant associated with user")

        result = await create_storefront_service(db, tenant_id, data)
        print("LOUD:", result)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError:
        raise HTTPException(status_code=500, detail="Failed to create storefront")


@storefront_router.get("/{storefront_id}", response_model=StorefrontOut)
async def get_storefront(
    storefront_id: str,
    current_user: dict = Depends(require_permission("storefronts:read")),
    db: AsyncSession = Depends(get_db),
):
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")

    result = await get_storefront_service(db, storefront_id, tenant_id)
    if not result:
        raise HTTPException(status_code=404, detail="Storefront not found")
    return result


@storefront_router.get("/", response_model=PaginatedResponse[StorefrontOut])
async def list_storefronts(
    current_user: dict = Depends(require_permission("storefronts:read")),
    db: AsyncSession = Depends(get_db),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")

    return await list_storefronts_service(db, tenant_id, page, page_size)


@storefront_router.patch("/{storefront_id}", response_model=StorefrontOut)
async def update_storefront(
    storefront_id: str,
    data: StorefrontUpdate,
    current_user: dict = Depends(require_permission("storefronts:update")),
    db: AsyncSession = Depends(get_db),
):
    try:
        tenant_id = current_user.get("tenant_id")
        if not tenant_id:
            raise HTTPException(403, "No tenant associated with user")

        result = await update_storefront_service(db, storefront_id, tenant_id, data)
        if not result:
            raise HTTPException(
                status_code=404, detail="Storefront not found or no changes"
            )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError:
        raise HTTPException(status_code=500, detail="Failed to update storefront")


@storefront_router.delete("/{storefront_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_storefront(
    storefront_id: str,
    current_user: dict = Depends(require_permission("storefronts:delete")),
    db: AsyncSession = Depends(get_db),
):
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")

    success = await delete_storefront_service(db, storefront_id, tenant_id)
    if not success:
        raise HTTPException(status_code=404, detail="Storefront not found")
    return None


@storefront_router.put("/{storefront_id}/design", status_code=status.HTTP_200_OK)
async def save_storefront_design(
    storefront_id: str,
    data: SaveDesignRequest,
    current_user: dict = Depends(require_permission("storefronts:update")),
    db: AsyncSession = Depends(get_db),
):
    """
    Save the design configuration for a storefront.
    This stores the complete JSON spec from the designer.
    """
    try:
        tenant_id = current_user.get("tenant_id")
        if not tenant_id:
            raise HTTPException(403, "No tenant associated with user")

        await save_design_config_service(
            db, storefront_id, tenant_id, data.design_config
        )

        return {"message": "Design saved successfully"}

    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save design: {str(e)}")


@storefront_router.get("/{storefront_id}/design", response_model=DesignConfigResponse)
async def get_storefront_design(
    storefront_id: str,
    current_user: dict = Depends(require_permission("storefronts:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Retrieve the design configuration for a storefront.
    """
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")

    design_config = await get_design_config_service(db, storefront_id, tenant_id)

    return {"design_config": design_config}


@storefront_router.get(
    "/{storefront_id}/checklist", response_model=StorefrontChecklistOut
)
async def get_storefront_checklist(
    storefront_id: str,
    verify_paystack: bool = Query(True),
    current_user: dict = Depends(require_permission("storefronts:read")),
    db: AsyncSession = Depends(get_db),
):
    """Evaluate a storefront's Go-Live checklist and reconcile active store rules."""
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(403, "No tenant associated with user")

    sf = await get_storefront_service(db, storefront_id, tenant_id)
    if not sf:
        raise HTTPException(status_code=404, detail="Storefront not found")
    try:
        return await evaluate_and_reconcile_storefront_checklist(
            db, storefront_id, verify_paystack=verify_paystack, notify=True
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


storefront_public_router = APIRouter(
    prefix="/storefronts", tags=["Storefronts (Public)"]
)


@storefront_public_router.get(
    "/resolve/{storefront_slug}",
    response_model=StorefrontOut,
)
async def resolve_slug_and_get_storefront(
    storefront_slug: str,
    db: AsyncSession = Depends(get_db),
):
    result = await get_resolve_slug_and_get_storefront_service(db, storefront_slug)
    if not result:
        raise HTTPException(status_code=404, detail="Store not found")
    return result


@storefront_public_router.get("/resolve/{storefront_slug}/sitemap.xml")
async def get_storefront_sitemap(
    storefront_slug: str,
    base_url: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    seo_data = await get_storefront_seo_data_service(db, storefront_slug)
    if not seo_data:
        raise HTTPException(status_code=404, detail="Store not found")

    if base_url and (
        base_url.startswith("http://") or base_url.startswith("https://")
    ):
        store_base = base_url.rstrip("/")
    else:
        store_base = f"{settings.FRONTEND_STOREFRONT_URL.rstrip('/')}/{storefront_slug}"

    xml = build_storefront_sitemap_xml(
        store_base_url=store_base,
        design_config=seo_data["storefront"].get("design_config"),
        product_ids=seo_data["product_ids"],
    )
    return Response(content=xml, media_type="application/xml")


@storefront_public_router.get("/resolve/{storefront_slug}/robots.txt")
async def get_storefront_robots(
    storefront_slug: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    seo_data = await get_storefront_seo_data_service(db, storefront_slug)
    if not seo_data:
        raise HTTPException(status_code=404, detail="Store not found")

    sitemap_url = str(request.url_for("get_storefront_sitemap", storefront_slug=storefront_slug))
    txt = build_storefront_robots_txt(sitemap_url)
    return Response(content=txt, media_type="text/plain")
