from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class DashboardSchema(BaseModel):
    TotalActiveStorefrontsCount: int
    TotalGroupsCount: int
    TotalVisibleProductsCount: int
    TotalUsersCount: int


class AnalyticsEventIn(BaseModel):
    storefront_id: str
    event_type: str
    product_id: Optional[str] = None
    session_id: Optional[str] = None
    metadata: dict = {}


class AnalyticsEventOut(BaseModel):
    ok: bool = True
