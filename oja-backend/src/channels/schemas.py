from datetime import datetime
from typing import Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field

ChannelType = Literal[
    "email",
    "whatsapp",
    "instagram",
    "facebook",
    "telegram",
    "x",
]

CampaignCategory = Literal[
    "promotion",
    "announcement",
    "product_launch",
    "newsletter",
]


class ChannelConfigUpsertIn(BaseModel):
    storefront_id: UUID
    channel_type: ChannelType
    label: Optional[str] = Field(default=None, max_length=100)
    handle_or_url: str = Field(..., min_length=1, max_length=255)
    is_enabled: bool = True
    show_on_storefront: bool = True


class ChannelConfigOut(BaseModel):
    id: UUID
    storefront_id: UUID
    channel_type: ChannelType
    label: Optional[str] = None
    handle_or_url: str
    contact_url: str
    is_enabled: bool
    show_on_storefront: bool
    created_at: datetime
    updated_at: datetime


class PublicChannelOut(BaseModel):
    channel_type: ChannelType
    label: str
    handle_or_url: str
    contact_url: str


class CampaignCreateIn(BaseModel):
    storefront_id: Optional[UUID] = None
    title: str = Field(..., min_length=1, max_length=180)
    subject: Optional[str] = Field(default=None, max_length=255)
    body: str = Field(..., min_length=1, max_length=5000)
    category: CampaignCategory = "promotion"
    channels: List[ChannelType] = Field(default_factory=lambda: ["email"])
    cta_label: Optional[str] = Field(default=None, max_length=80)
    cta_url: Optional[str] = Field(default=None, max_length=500)


class CampaignOut(BaseModel):
    id: UUID
    storefront_id: Optional[UUID] = None
    title: str
    subject: Optional[str] = None
    body: str
    category: str
    channels: List[str]
    cta_label: Optional[str] = None
    cta_url: Optional[str] = None
    status: str
    email_recipients_count: int
    sent_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    copy_text: str
    share_links: Dict[str, str] = Field(default_factory=dict)
