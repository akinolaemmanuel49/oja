"""Paystack webhook handler with HMAC-SHA512 verification and idempotency."""

import hashlib
import hmac
import json
import logging
from typing import Any, Dict

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import bindparam, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.core.dependencies import get_db
from src.orders.service import verify_order_service
from src.subscriptions.service import activate_tenant_plan

logger = logging.getLogger("oja.webhooks")

webhook_router = APIRouter(prefix="/webhooks", tags=["Webhooks"])

CHECK_WEBHOOK_EVENT_QUERY = text("""
    SELECT id FROM payment_webhook_events WHERE event_id = :event_id LIMIT 1
""")

INSERT_WEBHOOK_EVENT_QUERY = text("""
    INSERT INTO payment_webhook_events (provider, event_id, event_type, payload, status)
    VALUES ('paystack', :event_id, :event_type, :payload, :status)
    ON CONFLICT (event_id) DO NOTHING
""").bindparams(payload=bindparam("payload", type_=JSONB))


def verify_paystack_signature(raw_body: bytes, signature: str, secret: str) -> bool:
    """Validate Paystack X-Paystack-Signature HMAC-SHA512 header."""
    if not signature or not secret or secret in ("", "N/A"):
        return False
    expected = hmac.new(
        secret.encode("utf-8"), raw_body, hashlib.sha512
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


@webhook_router.post("/paystack")
async def paystack_webhook(
    request: Request,
    x_paystack_signature: str = Header(default="", alias="X-Paystack-Signature"),
    db: AsyncSession = Depends(get_db),
):
    raw_body = await request.body()
    secret = settings.PAYSTACK_WEBHOOK_SECRET or settings.PAYSTACK_SECRET_KEY

    if not verify_paystack_signature(raw_body, x_paystack_signature, secret):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    try:
        payload: Dict[str, Any] = json.loads(raw_body.decode("utf-8"))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload") from exc

    event_type = str(payload.get("event") or "unknown")
    data = payload.get("data") or {}
    event_key = (
        str(data.get("id") or data.get("reference") or data.get("subscription_code") or "")
    )
    event_id = f"{event_type}:{event_key}" if event_key else hashlib.sha256(raw_body).hexdigest()

    existing = await db.execute(
        CHECK_WEBHOOK_EVENT_QUERY, {"event_id": event_id}
    )
    if existing.scalar_one_or_none() is not None:
        return {"status": "already_processed", "event_id": event_id}

    status_label = "processed"
    try:
        if event_type == "charge.success":
            metadata = data.get("metadata") or {}
            reference = data.get("reference")
            if metadata.get("type") == "tenant_subscription" and metadata.get("tenant_id"):
                interval = metadata.get("billing_interval")
                billing_interval = interval if interval in ("monthly", "yearly") else "monthly"
                await activate_tenant_plan(
                    db,
                    tenant_id=str(metadata["tenant_id"]),
                    plan_code=str(metadata.get("plan_code") or "growth"),
                    billing_interval=billing_interval,
                    reference=reference,
                    paystack_customer_code=(data.get("customer") or {}).get("customer_code"),
                )
            elif reference:
                await verify_order_service(db, str(reference))

        elif event_type == "subscription.create":
            sub_code = data.get("subscription_code")
            email_token = data.get("email_token")
            customer_code = (data.get("customer") or {}).get("customer_code")
            if customer_code and sub_code:
                await db.execute(
                    text("""
                        UPDATE tenant_subscriptions
                        SET paystack_subscription_code = :sub_code,
                            paystack_email_token = COALESCE(:email_token, paystack_email_token),
                            status = 'active',
                            updated_at = NOW()
                        WHERE paystack_customer_code = :customer_code
                    """),
                    {
                        "sub_code": sub_code,
                        "email_token": email_token,
                        "customer_code": customer_code,
                    },
                )

        elif event_type == "subscription.disable":
            sub_code = data.get("subscription_code")
            if sub_code:
                await db.execute(
                    text("""
                        UPDATE tenant_subscriptions
                        SET status = 'canceled', cancel_at_period_end = TRUE, updated_at = NOW()
                        WHERE paystack_subscription_code = :sub_code
                    """),
                    {"sub_code": sub_code},
                )

        elif event_type == "invoice.payment_failed":
            sub_code = (data.get("subscription") or {}).get("subscription_code")
            if sub_code:
                await db.execute(
                    text("""
                        UPDATE tenant_subscriptions
                        SET status = 'past_due', updated_at = NOW()
                        WHERE paystack_subscription_code = :sub_code
                    """),
                    {"sub_code": sub_code},
                )
    except Exception as exc:
        logger.exception("Webhook processing error (%s): %s", event_id, exc)
        status_label = "failed"

    await db.execute(
        INSERT_WEBHOOK_EVENT_QUERY,
        {
            "event_id": event_id,
            "event_type": event_type,
            "payload": payload,
            "status": status_label,
        },
    )
    await db.commit()
    return {"status": status_label, "event_id": event_id}
