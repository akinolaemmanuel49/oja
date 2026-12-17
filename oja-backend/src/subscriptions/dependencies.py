"""Reusable FastAPI dependencies for plan feature & quota enforcement."""

from fastapi import Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.dependencies import get_current_user, get_db
from src.subscriptions.entitlements import FeatureCode
from src.subscriptions.service import (
    QuotaResource,
    enforce_tenant_feature,
    enforce_tenant_quota,
)


def require_feature(feature: FeatureCode):
    """FastAPI dependency that enforces a subscription plan feature."""

    async def dependency(
        current_user: dict = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> dict:
        tenant_id = current_user.get("tenant_id")
        if not tenant_id:
            raise HTTPException(status_code=403, detail="No tenant associated with user")
        await enforce_tenant_feature(db, str(tenant_id), feature)
        return current_user

    return dependency


def require_quota(resource: QuotaResource):
    """FastAPI dependency that enforces a subscription plan resource quota."""

    async def dependency(
        current_user: dict = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> dict:
        tenant_id = current_user.get("tenant_id")
        if not tenant_id:
            raise HTTPException(status_code=403, detail="No tenant associated with user")
        await enforce_tenant_quota(db, str(tenant_id), resource)
        return current_user

    return dependency
