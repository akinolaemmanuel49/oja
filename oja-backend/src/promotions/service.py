from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


STOREFRONT_TENANT = text("""
    SELECT id, tenant_id FROM storefronts
    WHERE id = :storefront_id AND status = 'active' AND deleted_at IS NULL LIMIT 1
""")

INSERT_COUPON = text("""
    INSERT INTO coupons (
        tenant_id, storefront_id, code, name, description, discount_type, discount_value,
        currency, min_order_amount, max_discount_amount, max_redemptions,
        max_redemptions_per_customer, starts_at, ends_at, is_active, created_at, updated_at
    ) VALUES (
        :tenant_id, :storefront_id, :code, :name, :description, :discount_type, :discount_value,
        :currency, :min_order_amount, :max_discount_amount, :max_redemptions,
        :max_redemptions_per_customer, :starts_at, :ends_at, :is_active, NOW(), NOW()
    )
    RETURNING id, tenant_id, storefront_id, code, name, description, discount_type, discount_value,
              currency, min_order_amount, max_discount_amount, max_redemptions,
              max_redemptions_per_customer, redeemed_count, starts_at, ends_at, is_active
""")

LIST_COUPONS = text("""
    SELECT id, tenant_id, storefront_id, code, name, description, discount_type, discount_value,
           currency, min_order_amount, max_discount_amount, max_redemptions,
           max_redemptions_per_customer, redeemed_count, starts_at, ends_at, is_active
    FROM coupons
    WHERE tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR storefront_id IS NULL OR storefront_id = :storefront_id)
    ORDER BY created_at DESC
""")

TOGGLE_COUPON = text("""
    UPDATE coupons SET is_active = :is_active, updated_at = NOW()
    WHERE id = :id AND tenant_id = :tenant_id
    RETURNING id, tenant_id, storefront_id, code, name, description, discount_type, discount_value,
              currency, min_order_amount, max_discount_amount, max_redemptions,
              max_redemptions_per_customer, redeemed_count, starts_at, ends_at, is_active
""")

GET_COUPON = text("""
    SELECT * FROM coupons
    WHERE UPPER(code) = UPPER(:code)
      AND is_active = TRUE
      AND (storefront_id IS NULL OR storefront_id = :storefront_id)
      AND (starts_at IS NULL OR starts_at <= NOW())
      AND (ends_at IS NULL OR ends_at >= NOW())
      AND (max_redemptions IS NULL OR redeemed_count < max_redemptions)
    LIMIT 1
""")

COUPON_CUSTOMER_REDEMPTIONS = text("""
    SELECT COUNT(*)::int AS count
    FROM coupon_redemptions
    WHERE coupon_id = :coupon_id
      AND (
          (:customer_id IS NOT NULL AND CAST(:customer_id AS uuid) = customer_id)
          OR (:customer_email <> '' AND lower(customer_email) = lower(:customer_email))
      )
""")

REFERRAL_CUSTOMER_REDEMPTIONS = text("""
    SELECT COUNT(*)::int AS count
    FROM referral_redemptions
    WHERE referral_code_id = :referral_id
      AND (
          (:customer_id IS NOT NULL AND CAST(:customer_id AS uuid) = referee_customer_id)
          OR (:customer_email <> '' AND lower(referee_email) = lower(:customer_email))
      )
""")

GET_REFERRAL = text("""
    SELECT * FROM referral_codes
    WHERE UPPER(code) = UPPER(:code)
      AND is_active = TRUE
      AND (storefront_id IS NULL OR storefront_id = :storefront_id)
      AND (max_redemptions IS NULL OR redeemed_count < max_redemptions)
    LIMIT 1
""")

INSERT_REFERRAL = text("""
    INSERT INTO referral_codes (
        tenant_id, storefront_id, code, owner_customer_id, owner_email, reward_type, reward_value,
        referee_discount_type, referee_discount_value, max_redemptions, is_active, created_at, updated_at
    ) VALUES (
        :tenant_id, :storefront_id, :code, :owner_customer_id, :owner_email, :reward_type, :reward_value,
        :referee_discount_type, :referee_discount_value, :max_redemptions, :is_active, NOW(), NOW()
    )
    RETURNING id, tenant_id, storefront_id, code, owner_customer_id, owner_email, reward_type, reward_value,
              referee_discount_type, referee_discount_value, max_redemptions, redeemed_count, is_active
""")

LIST_REFERRALS = text("""
    SELECT id, tenant_id, storefront_id, code, owner_customer_id, owner_email, reward_type, reward_value,
           referee_discount_type, referee_discount_value, max_redemptions, redeemed_count, is_active
    FROM referral_codes
    WHERE tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR storefront_id IS NULL OR storefront_id = :storefront_id)
    ORDER BY created_at DESC
""")

RECORD_COUPON_REDEMPTION = text("""
    INSERT INTO coupon_redemptions (coupon_id, order_id, customer_id, customer_email, discount_amount, created_at)
    VALUES (:coupon_id, :order_id, :customer_id, :customer_email, :discount_amount, NOW())
""")

INCREMENT_COUPON = text("UPDATE coupons SET redeemed_count = redeemed_count + 1, updated_at = NOW() WHERE id = :id")

RECORD_REFERRAL_REDEMPTION = text("""
    INSERT INTO referral_redemptions (referral_code_id, order_id, referee_customer_id, referee_email, discount_amount, reward_amount, status, created_at)
    VALUES (:referral_code_id, :order_id, :referee_customer_id, :referee_email, :discount_amount, :reward_amount, 'completed', NOW())
""")

INCREMENT_REFERRAL = text("UPDATE referral_codes SET redeemed_count = redeemed_count + 1, updated_at = NOW() WHERE id = :id")


def _compute_discount(discount_type: str, value: float, subtotal: float, max_amount: Optional[float] = None) -> float:
    if discount_type == "percentage":
        amount = round(subtotal * (float(value) / 100), 2)
    else:
        amount = round(float(value), 2)
    if max_amount is not None:
        amount = min(amount, float(max_amount))
    return round(min(amount, subtotal), 2)


async def _storefront_tenant(db: AsyncSession, storefront_id: str) -> str:
    sf = (await db.execute(STOREFRONT_TENANT, {"storefront_id": storefront_id})).mappings().first()
    if not sf:
        raise ValueError("Storefront not found")
    return str(sf["tenant_id"])


async def create_coupon_service(db: AsyncSession, tenant_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
    sf_id = str(data["storefront_id"]) if data.get("storefront_id") else None
    if sf_id:
        tenant = await _storefront_tenant(db, sf_id)
        if tenant != tenant_id:
            raise ValueError("Storefront not found")
    params = dict(data)
    params["storefront_id"] = sf_id
    params["tenant_id"] = tenant_id
    params["code"] = params["code"].upper()
    res = await db.execute(INSERT_COUPON, params)
    row = res.mappings().first()
    await db.commit()
    return dict(row)


async def list_coupons_service(db: AsyncSession, tenant_id: str, storefront_id: Optional[str]) -> List[Dict[str, Any]]:
    rows = (await db.execute(LIST_COUPONS, {"tenant_id": tenant_id, "storefront_id": storefront_id})).mappings().all()
    return [dict(r) for r in rows]


async def toggle_coupon_service(db: AsyncSession, tenant_id: str, coupon_id: str, is_active: bool) -> Optional[Dict[str, Any]]:
    res = await db.execute(TOGGLE_COUPON, {"id": coupon_id, "tenant_id": tenant_id, "is_active": is_active})
    row = res.mappings().first()
    await db.commit()
    return dict(row) if row else None


async def create_referral_service(db: AsyncSession, tenant_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
    sf_id = str(data["storefront_id"]) if data.get("storefront_id") else None
    if sf_id:
        tenant = await _storefront_tenant(db, sf_id)
        if tenant != tenant_id:
            raise ValueError("Storefront not found")
    params = dict(data)
    params["storefront_id"] = sf_id
    params["tenant_id"] = tenant_id
    params["code"] = params["code"].upper()
    res = await db.execute(INSERT_REFERRAL, params)
    row = res.mappings().first()
    await db.commit()
    return dict(row)


async def list_referrals_service(db: AsyncSession, tenant_id: str, storefront_id: Optional[str]) -> List[Dict[str, Any]]:
    rows = (await db.execute(LIST_REFERRALS, {"tenant_id": tenant_id, "storefront_id": storefront_id})).mappings().all()
    return [dict(r) for r in rows]


async def _customer_redemptions(
    db: AsyncSession, query, id_field: str, promo_id: str, customer_id=None, customer_email=None
) -> int:
    if not customer_id and not customer_email:
        return 0
    result = await db.execute(query, {
        id_field: promo_id,
        "customer_id": str(customer_id) if customer_id else None,
        "customer_email": customer_email or "",
    })
    return int(result.scalar_one() or 0)


async def validate_discount_service(db: AsyncSession, storefront_id: str, code: str, subtotal: float, customer_id=None, customer_email=None) -> Dict[str, Any]:
    try:
        tenant_id = await _storefront_tenant(db, storefront_id)
        from src.subscriptions.service import get_tenant_subscription_service

        sub = await get_tenant_subscription_service(db, tenant_id)
        coupons_enabled = bool(sub.entitlements.get("promotions_coupons", False))
        referrals_enabled = bool(sub.entitlements.get("promotions_referrals", False))
    except Exception:
        coupons_enabled = True
        referrals_enabled = True

    coupon = (await db.execute(GET_COUPON, {"code": code.strip(), "storefront_id": storefront_id})).mappings().first()
    if coupon:
        if not coupons_enabled:
            return {
                "valid": False, "code": code, "discount_type": "",
                "discount_amount": 0, "total": subtotal, "kind": "coupon",
                "message": "Coupons are not enabled on this store's current plan.",
            }
        if coupon["min_order_amount"] and subtotal < float(coupon["min_order_amount"]):
            return {
                "valid": False, "code": code, "discount_type": coupon["discount_type"],
                "discount_amount": 0, "total": subtotal, "kind": "coupon",
                "message": f"Minimum order of {coupon['min_order_amount']} is required",
            }
        if coupon["max_redemptions_per_customer"]:
            used = await _customer_redemptions(
                db, COUPON_CUSTOMER_REDEMPTIONS, "coupon_id", str(coupon["id"]),
                customer_id, customer_email,
            )
            if used >= int(coupon["max_redemptions_per_customer"]):
                return {
                    "valid": False, "code": code, "discount_type": coupon["discount_type"],
                    "discount_amount": 0, "total": subtotal, "kind": "coupon",
                    "message": "You have already used this coupon",
                }
        amount = _compute_discount(coupon["discount_type"], float(coupon["discount_value"]), subtotal, coupon["max_discount_amount"])
        return {
            "valid": True, "code": coupon["code"], "discount_type": coupon["discount_type"],
            "discount_amount": amount, "total": round(subtotal - amount, 2),
            "kind": "coupon", "message": "Coupon applied", "_coupon_id": str(coupon["id"]),
        }

    ref = (await db.execute(GET_REFERRAL, {"code": code.strip(), "storefront_id": storefront_id})).mappings().first()
    if ref:
        if not referrals_enabled:
            return {
                "valid": False, "code": code, "discount_type": "",
                "discount_amount": 0, "total": subtotal, "kind": "referral",
                "message": "Referral codes are not enabled on this store's current plan.",
            }
        if ref["max_redemptions"] and customer_id:
            used = await _customer_redemptions(
                db, REFERRAL_CUSTOMER_REDEMPTIONS, "referral_id", str(ref["id"]),
                customer_id, customer_email,
            )
            if used >= 1:
                return {
                    "valid": False, "code": code, "discount_type": ref["reward_type"],
                    "discount_amount": 0, "total": subtotal, "kind": "referral",
                    "message": "This referral code has already been used by this customer",
                }
        dtype = ref["referee_discount_type"] or ref["reward_type"]
        value = ref["referee_discount_value"] if ref["referee_discount_value"] is not None else ref["reward_value"]
        amount = _compute_discount(dtype, float(value or 0), subtotal)
        return {
            "valid": True, "code": ref["code"], "discount_type": dtype,
            "discount_amount": amount, "total": round(subtotal - amount, 2),
            "kind": "referral", "message": "Referral code applied", "_referral_id": str(ref["id"]),
        }

    return {
        "valid": False, "code": code, "discount_type": "", "discount_amount": 0,
        "total": subtotal, "kind": "", "message": "Invalid or expired code",
    }


async def record_redemption_service(
    db: AsyncSession, result: Dict[str, Any], order_id: str, customer_id=None, customer_email=None
) -> None:
    if result.get("kind") == "coupon" and result.get("_coupon_id"):
        await db.execute(RECORD_COUPON_REDEMPTION, {
            "coupon_id": result["_coupon_id"], "order_id": order_id,
            "customer_id": customer_id, "customer_email": customer_email,
            "discount_amount": result["discount_amount"],
        })
        await db.execute(INCREMENT_COUPON, {"id": result["_coupon_id"]})
    elif result.get("kind") == "referral" and result.get("_referral_id"):
        await db.execute(RECORD_REFERRAL_REDEMPTION, {
            "referral_code_id": result["_referral_id"], "order_id": order_id,
            "referee_customer_id": customer_id, "referee_email": customer_email,
            "discount_amount": result["discount_amount"], "reward_amount": result["discount_amount"],
        })
        await db.execute(INCREMENT_REFERRAL, {"id": result["_referral_id"]})
