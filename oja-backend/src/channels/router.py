from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.channels.schemas import (
    CampaignCreateIn,
    CampaignOut,
    ChannelConfigOut,
    ChannelConfigUpsertIn,
    EmailTemplateOut,
    EmailTemplateUpsertIn,
    PublicChannelOut,
    TransactionalPreviewIn,
    TransactionalPreviewOut,
)
from src.core.email import render_transactional_email_html
from src.channels.service import (
    create_campaign_service,
    dispatch_campaign_service,
    get_email_template_service,
    list_campaigns_service,
    list_channel_configs_service,
    list_public_storefront_channels_service,
    upsert_channel_config_service,
    upsert_email_template_service,
)
from src.core.dependencies import get_db, require_permission
from src.subscriptions.dependencies import require_feature

channels_router = APIRouter(prefix="/channels", tags=["Channels"])


def _tenant(current_user: dict) -> str:
    tenant_id = current_user.get("tenant_id")
    if not tenant_id:
        raise HTTPException(status_code=403, detail="No tenant associated with user")
    return str(tenant_id)


@channels_router.get(
    "/configs",
    response_model=List[ChannelConfigOut],
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def list_channel_configs(
    storefront_id: Optional[str] = Query(None),
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    return await list_channel_configs_service(db, _tenant(current_user), storefront_id)


@channels_router.put(
    "/configs",
    response_model=ChannelConfigOut,
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def upsert_channel_config(
    data: ChannelConfigUpsertIn,
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await upsert_channel_config_service(
            db, _tenant(current_user), data.model_dump()
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@channels_router.get(
    "/public/{storefront_id}",
    response_model=List[PublicChannelOut],
)
async def list_public_channels(
    storefront_id: str,
    db: AsyncSession = Depends(get_db),
):
    return await list_public_storefront_channels_service(db, storefront_id)


@channels_router.get(
    "/campaigns",
    response_model=List[CampaignOut],
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def list_campaigns(
    storefront_id: Optional[str] = Query(None),
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    return await list_campaigns_service(db, _tenant(current_user), storefront_id)


@channels_router.post(
    "/campaigns",
    response_model=CampaignOut,
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def create_campaign(
    data: CampaignCreateIn,
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await create_campaign_service(
            db, _tenant(current_user), data.model_dump()
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@channels_router.post(
    "/campaigns/{campaign_id}/dispatch",
    response_model=CampaignOut,
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def dispatch_campaign(
    campaign_id: str,
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await dispatch_campaign_service(db, _tenant(current_user), campaign_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@channels_router.get(
    "/email-template",
    response_model=Optional[EmailTemplateOut],
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def get_email_template(
    storefront_id: Optional[str] = Query(None),
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    return await get_email_template_service(db, _tenant(current_user), storefront_id)


@channels_router.put(
    "/email-template",
    response_model=EmailTemplateOut,
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def upsert_email_template(
    data: EmailTemplateUpsertIn,
    current_user: dict = Depends(require_permission("marketing:read")),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await upsert_email_template_service(
            db, _tenant(current_user), data.model_dump()
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@channels_router.post(
    "/email-template/preview-transactional",
    response_model=TransactionalPreviewOut,
    dependencies=[Depends(require_feature("mailing_list"))],
)
async def preview_transactional_email(
    data: TransactionalPreviewIn,
    _current_user: dict = Depends(require_permission("marketing:read")),
):
    subject, html_body, _ = render_transactional_email_html(
        data.kind,
        store_name=data.store_name or "Your Store",
        order_number="OJ-261227-A1B2C3",
        total="NGN 24,500",
        status="processing" if data.kind == "order_status" else "paid",
        note="Your package has been handed to our courier and is on the way.",
        items=[
            {
                "product_name": "Essential Heavyweight Tee",
                "variant_label": "Color: Black, Size: L",
                "quantity": 1,
                "subtotal": "NGN 14,500",
            },
            {
                "product_name": "Canvas Studio Tote",
                "variant_label": "",
                "quantity": 1,
                "subtotal": "NGN 10,000",
            },
        ],
        template_row={
            "header_json": data.header_json,
            "footer_json": data.footer_json,
            "theme_json": data.theme_json,
            "transactional_json": data.transactional_json,
        },
    )
    return TransactionalPreviewOut(subject=subject, html=html_body)
