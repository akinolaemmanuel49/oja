from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class MailingSubscribeIn(BaseModel):
    storefront_id: UUID
    email: EmailStr
    first_name: Optional[str] = Field(default=None, max_length=100)
    last_name: Optional[str] = Field(default=None, max_length=100)
    source: str = Field(default="form", max_length=50)


class MailingSubscriberOut(BaseModel):
    id: UUID
    storefront_id: UUID
    email: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    status: str
    source: str
    subscribed_at: datetime
    unsubscribed_at: Optional[datetime] = None


class MailingListOut(BaseModel):
    items: list[MailingSubscriberOut]
    total: int
