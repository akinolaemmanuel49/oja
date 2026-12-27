"""Storefront Go-Live checklist evaluation, grace timer, and critical takedown."""

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.email import send_storefront_checklist_email
from src.payments.service import check_paystack_subaccount_active
from src.subscriptions.service import get_tenant_notification_emails_service

logger = logging.getLogger("oja.storefronts.checklist")


def evaluate_checklist_items(
    *,
    name: str,
    slug: str,
    subaccount_code: Optional[str],
    subaccount_active: bool,
    visible_product_count: int,
    has_design_pages: bool,
) -> Dict[str, Any]:
    """Pure evaluator for storefront Go-Live checklist requirements."""
    subaccount_ok = bool(subaccount_code and subaccount_code.strip()) and bool(
        subaccount_active
    )
    if not subaccount_code or not str(subaccount_code).strip():
        subaccount_detail = "Connect a Paystack settlement subaccount in the Payments tab."
    elif not subaccount_active:
        subaccount_detail = "Your Paystack subaccount is frozen or deactivated. Reactivate or update it in Payments."
    else:
        subaccount_detail = "Paystack settlement subaccount is active."

    basic_ok = bool(name and name.strip() and slug and slug.strip())
    products_ok = int(visible_product_count or 0) >= 1
    design_ok = bool(has_design_pages)

    items: List[Dict[str, Any]] = [
        {
            "key": "payment_subaccount",
            "label": "Active Paystack settlement subaccount",
            "completed": subaccount_ok,
            "critical": True,
            "detail": subaccount_detail,
        },
        {
            "key": "basic_info",
            "label": "Storefront name and URL slug",
            "completed": basic_ok,
            "critical": False,
            "detail": "Name and slug are configured."
            if basic_ok
            else "Provide a valid storefront name and slug.",
        },
        {
            "key": "has_products",
            "label": "At least one visible product",
            "completed": products_ok,
            "critical": False,
            "detail": f"{visible_product_count} visible product(s) published."
            if products_ok
            else "Add and mark at least one product visible in this storefront.",
        },
        {
            "key": "has_design",
            "label": "Storefront design configured",
            "completed": design_ok,
            "critical": False,
            "detail": "Storefront Studio design is saved."
            if design_ok
            else "Open Storefront Studio and save your storefront layout.",
        },
    ]

    critical_failures = [
        i["detail"] for i in items if i["critical"] and not i["completed"]
    ]
    non_critical_failures = [
        i["detail"] for i in items if not i["critical"] and not i["completed"]
    ]
    ready_to_publish = len(critical_failures) == 0 and len(non_critical_failures) == 0

    return {
        "ready_to_publish": ready_to_publish,
        "critical_failures": critical_failures,
        "non_critical_failures": non_critical_failures,
        "items": items,
    }


async def _notify_checklist_issue(
    db: AsyncSession,
    tenant_id: str,
    storefront_name: str,
    status_kind: str,
    reasons: List[str],
    unpublish_at: Optional[datetime] = None,
) -> None:
    try:
        cfg = await get_tenant_notification_emails_service(db, tenant_id)
        at_str = (
            unpublish_at.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
            if unpublish_at
            else None
        )
        for addr in cfg["effective_emails"]:
            try:
                send_storefront_checklist_email(
                    to=addr,
                    storefront_name=storefront_name,
                    status_kind=status_kind,  # type: ignore[arg-type]
                    reasons=reasons,
                    unpublish_at=at_str,
                )
            except Exception as exc:
                logger.warning("Checklist email failed for %s: %s", addr, exc)
    except Exception as exc:
        logger.warning("Could not load notification emails for tenant %s: %s", tenant_id, exc)


async def evaluate_and_reconcile_storefront_checklist(
    db: AsyncSession,
    storefront_id: str,
    *,
    verify_paystack: bool = False,
    notify: bool = True,
) -> Dict[str, Any]:
    """Evaluate a storefront's Go-Live checklist and enforce critical/grace-timer rules."""
    row = (
        await db.execute(
            text(
                """
                SELECT id, tenant_id, name, slug, status, design_config,
                       paystack_subaccount_code,
                       COALESCE(paystack_subaccount_active, TRUE) AS paystack_subaccount_active,
                       unpublish_scheduled_at, unpublish_reason
                FROM storefronts
                WHERE id = CAST(:id AS uuid) AND deleted_at IS NULL
                LIMIT 1
                """
            ),
            {"id": storefront_id},
        )
    ).mappings().first()

    if not row:
        raise ValueError("Storefront not found")

    visible_count = (
        await db.execute(
            text(
                """
                SELECT COUNT(*)::int FROM storefront_products
                WHERE storefront_id = CAST(:id AS uuid) AND is_visible = TRUE
                """
            ),
            {"id": storefront_id},
        )
    ).scalar_one()

    subaccount_code = row["paystack_subaccount_code"]
    subaccount_active = bool(row["paystack_subaccount_active"])
    if verify_paystack:
        checked_active, _ = await check_paystack_subaccount_active(
            subaccount_code, fallback_active=subaccount_active
        )
        if checked_active != subaccount_active:
            subaccount_active = checked_active
            await db.execute(
                text(
                    """
                    UPDATE storefronts
                    SET paystack_subaccount_active = :active, updated_at = NOW()
                    WHERE id = CAST(:id AS uuid)
                    """
                ),
                {"id": storefront_id, "active": subaccount_active},
            )

    design = row["design_config"]
    has_design_pages = bool(
        isinstance(design, dict)
        and isinstance(design.get("pages"), list)
        and len(design["pages"]) > 0
    )

    eval_result = evaluate_checklist_items(
        name=row["name"],
        slug=row["slug"],
        subaccount_code=subaccount_code,
        subaccount_active=subaccount_active,
        visible_product_count=int(visible_count or 0),
        has_design_pages=has_design_pages,
    )

    current_status = str(row["status"])
    scheduled_at: Optional[datetime] = row["unpublish_scheduled_at"]
    unpublish_reason: Optional[str] = row["unpublish_reason"]
    tenant_id = str(row["tenant_id"])

    if current_status == "active":
        if eval_result["critical_failures"]:
            reason_str = "; ".join(eval_result["critical_failures"])
            await db.execute(
                text(
                    """
                    UPDATE storefronts
                    SET status = 'inactive',
                        unpublish_scheduled_at = NULL,
                        unpublish_reason = :reason,
                        updated_at = NOW()
                    WHERE id = CAST(:id AS uuid)
                    """
                ),
                {"id": storefront_id, "reason": reason_str},
            )
            await db.commit()
            current_status = "inactive"
            scheduled_at = None
            unpublish_reason = reason_str
            if notify:
                await _notify_checklist_issue(
                    db,
                    tenant_id,
                    row["name"],
                    "unpublished_critical",
                    eval_result["critical_failures"],
                )
        elif eval_result["non_critical_failures"]:
            reason_str = "; ".join(eval_result["non_critical_failures"])
            now = datetime.now(timezone.utc)
            if scheduled_at is None:
                updated_row = (
                    await db.execute(
                        text(
                            """
                            UPDATE storefronts
                            SET unpublish_scheduled_at = NOW() + INTERVAL '24 hours',
                                unpublish_reason = :reason,
                                updated_at = NOW()
                            WHERE id = CAST(:id AS uuid)
                            RETURNING unpublish_scheduled_at
                            """
                        ),
                        {"id": storefront_id, "reason": reason_str},
                    )
                ).mappings().first()
                await db.commit()
                scheduled_at = updated_row["unpublish_scheduled_at"] if updated_row else None
                unpublish_reason = reason_str
                if notify:
                    await _notify_checklist_issue(
                        db,
                        tenant_id,
                        row["name"],
                        "grace_timer_started",
                        eval_result["non_critical_failures"],
                        unpublish_at=scheduled_at,
                    )
            elif scheduled_at <= now:
                await db.execute(
                    text(
                        """
                        UPDATE storefronts
                        SET status = 'inactive',
                            unpublish_scheduled_at = NULL,
                            unpublish_reason = :reason,
                            updated_at = NOW()
                        WHERE id = CAST(:id AS uuid)
                        """
                    ),
                    {"id": storefront_id, "reason": reason_str},
                )
                await db.commit()
                current_status = "inactive"
                scheduled_at = None
                unpublish_reason = reason_str
                if notify:
                    await _notify_checklist_issue(
                        db,
                        tenant_id,
                        row["name"],
                        "unpublished_expired",
                        eval_result["non_critical_failures"],
                    )
        else:
            if scheduled_at is not None or unpublish_reason is not None:
                await db.execute(
                    text(
                        """
                        UPDATE storefronts
                        SET unpublish_scheduled_at = NULL,
                            unpublish_reason = NULL,
                            updated_at = NOW()
                        WHERE id = CAST(:id AS uuid)
                        """
                    ),
                    {"id": storefront_id},
                )
                await db.commit()
                scheduled_at = None
                unpublish_reason = None

    return {
        "storefront_id": row["id"],
        "status": current_status,
        "ready_to_publish": eval_result["ready_to_publish"],
        "critical_failures": eval_result["critical_failures"],
        "non_critical_failures": eval_result["non_critical_failures"],
        "unpublish_scheduled_at": scheduled_at,
        "unpublish_reason": unpublish_reason,
        "items": eval_result["items"],
    }
