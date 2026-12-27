from datetime import datetime
from typing import Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

TicketCategory = Literal["general", "order", "product", "payment"]
TicketStatus = Literal["open", "in_progress", "resolved", "closed"]


class TicketCreateIn(BaseModel):
    customer_email: EmailStr
    customer_name: Optional[str] = Field(default=None, max_length=150)
    order_number: Optional[str] = Field(default=None, max_length=64)
    category: TicketCategory = "general"
    subject: str = Field(..., min_length=2, max_length=255)
    message: str = Field(..., min_length=2, max_length=4000)


class PlatformTicketCreateIn(BaseModel):
    category: TicketCategory = "general"
    subject: str = Field(..., min_length=2, max_length=255)
    message: str = Field(..., min_length=2, max_length=4000)


class TicketMessageIn(BaseModel):
    body: str = Field(..., min_length=1, max_length=4000)
    customer_email: Optional[EmailStr] = None


class TicketStatusUpdateIn(BaseModel):
    status: TicketStatus


class SupportMessageOut(BaseModel):
    id: UUID
    ticket_id: UUID
    sender_type: str
    sender_name: Optional[str] = None
    body: str
    created_at: datetime


class SupportTicketOut(BaseModel):
    id: UUID
    storefront_id: Optional[UUID] = None
    storefront_name: Optional[str] = None
    scope: str
    ticket_number: str
    customer_email: str
    customer_name: Optional[str] = None
    order_number: Optional[str] = None
    category: str
    subject: str
    status: str
    message_count: int = 0
    last_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class SupportTicketDetailOut(SupportTicketOut):
    messages: List[SupportMessageOut] = Field(default_factory=list)


class SupportTicketListOut(BaseModel):
    items: List[SupportTicketOut]
    counts: Dict[str, int] = Field(default_factory=dict)
