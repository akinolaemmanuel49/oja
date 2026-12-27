"""Storefront Paystack settlement / subaccount service.

Each storefront can be linked to its own Paystack subaccount. When a customer
pays through that storefront, checkout initializes a split payment so the
platform can take a flat fee per order and the store settles the rest.

The Paystack subaccount is bound to the integration domain (test vs live), so
test-mode subaccounts can never mix with live store traffic.
"""

from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.payments.schemas import (
    BankOut,
    StorefrontPaymentConfigOut,
    StorefrontPaymentUpdate,
)

PAYSTACK_TIMEOUT = httpx.Timeout(20.0)


def paystack_configured() -> bool:
    return bool(
        settings.PAYSTACK_SECRET_KEY
        and settings.PAYSTACK_SECRET_KEY not in ("", "N/A")
    )


def _paystack_headers() -> Dict[str, str]:
    return {
        "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
        "Content-Type": "application/json",
    }


async def list_banks_service() -> List[BankOut]:
    """List NGN settlement banks available for subaccount creation."""
    async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
        response = await client.get(
            f"{settings.PAYSTACK_API_URL}/bank",
            headers=_paystack_headers(),
            params={"currency": "NGN", "perPage": 100},
        )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("status"):
        raise RuntimeError(f"Paystack bank list failed: {payload.get('message')}")

    banks = []
    for item in payload.get("data", []):
        code = item.get("code")
        name = item.get("name")
        if code and name:
            banks.append(BankOut(code=code, name=name))
    return banks


async def _create_paystack_subaccount(
    business_name: str,
    bank_code: str,
    account_number: str,
) -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
        response = await client.post(
            f"{settings.PAYSTACK_API_URL}/subaccount",
            headers=_paystack_headers(),
            json={
                "business_name": business_name,
                "settlement_bank": bank_code,
                "account_number": account_number,
                "percentage_charge": 0.0,
            },
        )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("status"):
        raise RuntimeError(f"Paystack subaccount creation failed: {payload.get('message')}")
    data = payload.get("data", {})
    return {
        "subaccount_code": data.get("subaccount_code"),
        "domain": data.get("domain"),
        "account_name": data.get("account_name"),
        "active": bool(data.get("active", True)),
        "is_verified": bool(data.get("is_verified", True)),
    }


async def check_paystack_subaccount_active(
    subaccount_code: Optional[str], fallback_active: bool = True
) -> tuple[bool, Optional[str]]:
    """Verify whether a storefront's Paystack subaccount exists and is active (not frozen)."""
    if not subaccount_code or not subaccount_code.strip():
        return False, "No Paystack settlement subaccount configured."
    if not paystack_configured():
        if not fallback_active:
            return False, "Paystack settlement subaccount is frozen/deactivated."
        return True, None
    try:
        info = await _fetch_paystack_subaccount(subaccount_code.strip())
        if not info.get("active", True):
            return False, "Paystack settlement subaccount is frozen or deactivated."
        return True, None
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            return False, "Paystack settlement subaccount was not found on Paystack."
        return fallback_active, None
    except Exception:
        return fallback_active, None


async def _update_paystack_subaccount(
    subaccount_code: str,
    business_name: str,
    bank_code: str,
    account_number: str,
) -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
        response = await client.put(
            f"{settings.PAYSTACK_API_URL}/subaccount/{subaccount_code}",
            headers=_paystack_headers(),
            json={
                "business_name": business_name,
                "settlement_bank": bank_code,
                "account_number": account_number,
            },
        )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("status"):
        raise RuntimeError(f"Paystack subaccount update failed: {payload.get('message')}")
    data = payload.get("data", {})
    return {
        "subaccount_code": data.get("subaccount_code"),
        "domain": data.get("domain"),
        "account_name": data.get("account_name"),
        "active": bool(data.get("active", True)),
        "is_verified": bool(data.get("is_verified", True)),
    }


async def check_paystack_subaccount_active(
    subaccount_code: Optional[str], fallback_active: bool = True
) -> tuple[bool, Optional[str]]:
    """Verify whether a storefront's Paystack subaccount exists and is active (not frozen)."""
    if not subaccount_code or not subaccount_code.strip():
        return False, "No Paystack settlement subaccount configured."
    if not paystack_configured():
        if not fallback_active:
            return False, "Paystack settlement subaccount is frozen/deactivated."
        return True, None
    try:
        info = await _fetch_paystack_subaccount(subaccount_code.strip())
        if not info.get("active", True):
            return False, "Paystack settlement subaccount is frozen or deactivated."
        return True, None
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            return False, "Paystack settlement subaccount was not found on Paystack."
        return fallback_active, None
    except Exception:
        return fallback_active, None


async def _fetch_paystack_subaccount(subaccount_code: str) -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=PAYSTACK_TIMEOUT) as client:
        response = await client.get(
            f"{settings.PAYSTACK_API_URL}/subaccount/{subaccount_code}",
            headers=_paystack_headers(),
        )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("status"):
        raise RuntimeError(f"Paystack subaccount fetch failed: {payload.get('message')}")
    data = payload.get("data", {})
    return {
        "subaccount_code": data.get("subaccount_code"),
        "domain": data.get("domain"),
        "account_name": data.get("account_name"),
        "active": bool(data.get("active", True)),
        "is_verified": bool(data.get("is_verified", True)),
    }


async def check_paystack_subaccount_active(
    subaccount_code: Optional[str], fallback_active: bool = True
) -> tuple[bool, Optional[str]]:
    """Verify whether a storefront's Paystack subaccount exists and is active (not frozen)."""
    if not subaccount_code or not subaccount_code.strip():
        return False, "No Paystack settlement subaccount configured."
    if not paystack_configured():
        if not fallback_active:
            return False, "Paystack settlement subaccount is frozen/deactivated."
        return True, None
    try:
        info = await _fetch_paystack_subaccount(subaccount_code.strip())
        if not info.get("active", True):
            return False, "Paystack settlement subaccount is frozen or deactivated."
        return True, None
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            return False, "Paystack settlement subaccount was not found on Paystack."
        return fallback_active, None
    except Exception:
        return fallback_active, None


GET_STOREFRONT_PAYMENTS_QUERY = text("""
    SELECT id, name,
           paystack_subaccount_code,
           paystack_settlement_bank_code,
           paystack_settlement_account_number,
           paystack_settlement_account_name
    FROM storefronts
    WHERE id = :storefront_id AND tenant_id = :tenant_id
    LIMIT 1
""")

UPDATE_STOREFRONT_PAYMENTS_QUERY = text("""
    UPDATE storefronts
    SET paystack_subaccount_code = :subaccount_code,
        paystack_settlement_bank_code = :bank_code,
        paystack_settlement_account_number = :account_number,
        paystack_settlement_account_name = :account_name,
        updated_at = NOW()
    WHERE id = :storefront_id AND tenant_id = :tenant_id
    RETURNING id, name,
              paystack_subaccount_code,
              paystack_settlement_bank_code,
              paystack_settlement_account_number,
              paystack_settlement_account_name
""")


def _mask_account(account_number: Optional[str]) -> Optional[str]:
    if not account_number:
        return None
    return "*" * (len(account_number) - 4) + account_number[-4:]


def _to_config(storefront_id: str, row: Any, paystack_available: bool) -> StorefrontPaymentConfigOut:
    code = row["paystack_subaccount_code"] or None
    return StorefrontPaymentConfigOut(
        storefront_id=storefront_id,
        business_name=row["name"],
        configured=bool(code),
        paystack_available=paystack_available,
        subaccount_code=code,
        domain=None,
        bank_code=row["paystack_settlement_bank_code"] or None,
        account_number_masked=_mask_account(
            row["paystack_settlement_account_number"]
        ),
        account_name=row["paystack_settlement_account_name"] or None,
    )


async def get_storefront_payments_service(
    db: AsyncSession, tenant_id: str, storefront_id: str
) -> StorefrontPaymentConfigOut:
    """Return the current settlement configuration for a storefront."""
    available = paystack_configured()
    result = await db.execute(
        GET_STOREFRONT_PAYMENTS_QUERY,
        {"storefront_id": storefront_id, "tenant_id": tenant_id},
    )
    row = result.mappings().first()
    if not row:
        raise ValueError("Storefront not found")

    config = _to_config(storefront_id, row, available)

    if available and config.subaccount_code:
        try:
            sub = await _fetch_paystack_subaccount(config.subaccount_code)
            config.subaccount_code = sub.get("subaccount_code") or config.subaccount_code
            config.domain = sub.get("domain")
            config.account_name = sub.get("account_name") or config.account_name
        except (httpx.HTTPError, RuntimeError):
            return config

    return config


async def update_storefront_payments_service(
    db: AsyncSession,
    tenant_id: str,
    storefront_id: str,
    data: StorefrontPaymentUpdate,
) -> StorefrontPaymentConfigOut:
    """Create or refresh a storefront's Paystack subaccount and persist the config."""
    if not paystack_configured():
        raise ValueError("Paystack is not configured for this environment")

    result = await db.execute(
        GET_STOREFRONT_PAYMENTS_QUERY,
        {"storefront_id": storefront_id, "tenant_id": tenant_id},
    )
    row = result.mappings().first()
    if not row:
        raise ValueError("Storefront not found")

    existing_code = row["paystack_subaccount_code"]

    domain = None
    account_name = data.account_name
    try:
        if existing_code:
            sub = await _update_paystack_subaccount(
                existing_code, data.business_name, data.bank_code, data.account_number
            )
        else:
            sub = await _create_paystack_subaccount(
                data.business_name, data.bank_code, data.account_number
            )
        subaccount_code = sub.get("subaccount_code")
        domain = sub.get("domain")
        account_name = sub.get("account_name") or account_name
    except httpx.HTTPError as exc:
        raise RuntimeError(f"Paystack could not be reached: {exc}") from exc

    if not subaccount_code:
        raise RuntimeError("Paystack did not return a subaccount code")

    update_result = await db.execute(
        UPDATE_STOREFRONT_PAYMENTS_QUERY,
        {
            "storefront_id": storefront_id,
            "tenant_id": tenant_id,
            "subaccount_code": subaccount_code,
            "bank_code": data.bank_code,
            "account_number": data.account_number,
            "account_name": account_name,
        },
    )
    updated = update_result.mappings().first()
    if not updated:
        raise ValueError("Storefront not found")

    config = _to_config(storefront_id, updated, True)
    config.domain = domain
    config.subaccount_code = subaccount_code
    config.account_name = account_name
    return config