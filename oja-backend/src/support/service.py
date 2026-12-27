"""Customer <-> store owner support ticketing service."""

import html
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.email import send_email


def generate_ticket_number() -> str:
    suffix = secrets.token_hex(3).upper()
    return datetime.now(timezone.utc).strftime("SUP-%y%m%d-") + suffix


GET_ACTIVE_STOREFRONT = text("""
    SELECT id, tenant_id, name, slug
    FROM storefronts
    WHERE id = :storefront_id AND status = 'active' AND deleted_at IS NULL
    LIMIT 1
""")

INSERT_TICKET = text("""
    INSERT INTO support_tickets (
        tenant_id, storefront_id, scope, ticket_number, customer_id,
        customer_email, customer_name, order_number, category, subject,
        status, created_at, updated_at
    )
    VALUES (
        :tenant_id, :storefront_id, 'storefront', :ticket_number, :customer_id,
        lower(:customer_email), :customer_name, :order_number, :category, :subject,
        'open', NOW(), NOW()
    )
    RETURNING id, storefront_id, scope, ticket_number, customer_email, customer_name,
              order_number, category, subject, status, created_at, updated_at
""")

INSERT_MESSAGE = text("""
    INSERT INTO support_messages (ticket_id, sender_type, sender_name, body, created_at)
    VALUES (:ticket_id, :sender_type, :sender_name, :body, NOW())
    RETURNING id, ticket_id, sender_type, sender_name, body, created_at
""")

LIST_TICKET_MESSAGES = text("""
    SELECT id, ticket_id, sender_type, sender_name, body, created_at
    FROM support_messages
    WHERE ticket_id = :ticket_id
    ORDER BY created_at ASC
""")

LIST_CUSTOMER_TICKETS = text("""
    SELECT t.id, t.storefront_id, sf.name AS storefront_name, t.scope,
           t.ticket_number, t.customer_email, t.customer_name,
           t.order_number, t.category, t.subject, t.status,
           t.created_at, t.updated_at,
           (SELECT COUNT(*)::int FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
           (SELECT m.body FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
    FROM support_tickets t
    LEFT JOIN storefronts sf ON sf.id = t.storefront_id
    WHERE t.storefront_id = :storefront_id
      AND (
          (:customer_id IS NOT NULL AND t.customer_id = CAST(:customer_id AS uuid))
          OR (:email IS NOT NULL AND lower(t.customer_email) = lower(:email))
      )
      AND (:ticket_number = '' OR t.ticket_number = :ticket_number)
    ORDER BY t.updated_at DESC
    LIMIT 50
""")

GET_CUSTOMER_TICKET = text("""
    SELECT t.id, t.storefront_id, sf.name AS storefront_name, t.scope,
           t.ticket_number, t.customer_email, t.customer_name,
           t.order_number, t.category, t.subject, t.status,
           t.created_at, t.updated_at
    FROM support_tickets t
    LEFT JOIN storefronts sf ON sf.id = t.storefront_id
    WHERE t.id = :ticket_id
      AND t.storefront_id = :storefront_id
      AND (
          (:customer_id IS NOT NULL AND t.customer_id = CAST(:customer_id AS uuid))
          OR (:email IS NOT NULL AND lower(t.customer_email) = lower(:email))
      )
    LIMIT 1
""")

LIST_TENANT_TICKETS = text("""
    SELECT t.id, t.storefront_id, sf.name AS storefront_name, t.scope,
           t.ticket_number, t.customer_email, t.customer_name,
           t.order_number, t.category, t.subject, t.status,
           t.created_at, t.updated_at,
           (SELECT COUNT(*)::int FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
           (SELECT m.body FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
    FROM support_tickets t
    LEFT JOIN storefronts sf ON sf.id = t.storefront_id
    WHERE t.tenant_id = :tenant_id
      AND t.scope = 'storefront'
      AND (CAST(:storefront_id AS uuid) IS NULL OR t.storefront_id = :storefront_id)
      AND (:status = '' OR t.status = :status)
    ORDER BY t.updated_at DESC
    LIMIT 100
""")

COUNT_TENANT_TICKETS = text("""
    SELECT status, COUNT(*)::int AS count
    FROM support_tickets
    WHERE tenant_id = :tenant_id
      AND scope = 'storefront'
      AND (CAST(:storefront_id AS uuid) IS NULL OR storefront_id = :storefront_id)
    GROUP BY status
""")

GET_TENANT_TICKET = text("""
    SELECT t.id, t.storefront_id, sf.name AS storefront_name, t.scope,
           t.ticket_number, t.customer_email, t.customer_name,
           t.order_number, t.category, t.subject, t.status,
           t.created_at, t.updated_at
    FROM support_tickets t
    LEFT JOIN storefronts sf ON sf.id = t.storefront_id
    WHERE t.id = :ticket_id AND t.tenant_id = :tenant_id
    LIMIT 1
""")

TOUCH_TICKET = text("""
    UPDATE support_tickets
    SET status = COALESCE(:next_status, status), updated_at = NOW()
    WHERE id = :ticket_id
""")


async def create_storefront_ticket_service(
    db: AsyncSession,
    storefront_id: str,
    customer_id: Optional[str],
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    sf = (
        await db.execute(GET_ACTIVE_STOREFRONT, {"storefront_id": storefront_id})
    ).mappings().first()
    if not sf:
        raise ValueError("Storefront not found")

    ticket_number = generate_ticket_number()
    t_row = (
        await db.execute(
            INSERT_TICKET,
            {
                "tenant_id": sf["tenant_id"],
                "storefront_id": storefront_id,
                "ticket_number": ticket_number,
                "customer_id": customer_id,
                "customer_email": str(payload["customer_email"]).strip(),
                "customer_name": (payload.get("customer_name") or "").strip() or None,
                "order_number": (payload.get("order_number") or "").strip() or None,
                "category": payload.get("category") or "general",
                "subject": payload["subject"].strip(),
            },
        )
    ).mappings().first()

    m_row = (
        await db.execute(
            INSERT_MESSAGE,
            {
                "ticket_id": t_row["id"],
                "sender_type": "customer",
                "sender_name": (payload.get("customer_name") or "").strip()
                or str(payload["customer_email"]).strip(),
                "body": payload["message"].strip(),
            },
        )
    ).mappings().first()

    await db.commit()
    return {
        **dict(t_row),
        "storefront_name": sf["name"],
        "message_count": 1,
        "last_message": m_row["body"],
        "messages": [dict(m_row)],
    }


async def list_customer_tickets_service(
    db: AsyncSession,
    storefront_id: str,
    customer_id: Optional[str],
    email: Optional[str],
    ticket_number: Optional[str] = None,
) -> List[Dict[str, Any]]:
    if not customer_id and not email:
        return []
    rows = (
        await db.execute(
            LIST_CUSTOMER_TICKETS,
            {
                "storefront_id": storefront_id,
                "customer_id": customer_id,
                "email": email,
                "ticket_number": (ticket_number or "").strip(),
            },
        )
    ).mappings().all()
    return [dict(r) for r in rows]


async def get_customer_ticket_detail_service(
    db: AsyncSession,
    storefront_id: str,
    ticket_id: str,
    customer_id: Optional[str],
    email: Optional[str],
) -> Dict[str, Any]:
    if not customer_id and not email:
        raise ValueError("Customer identity required")
    t_row = (
        await db.execute(
            GET_CUSTOMER_TICKET,
            {
                "ticket_id": ticket_id,
                "storefront_id": storefront_id,
                "customer_id": customer_id,
                "email": email,
            },
        )
    ).mappings().first()
    if not t_row:
        raise ValueError("Ticket not found")
    msgs = (
        await db.execute(LIST_TICKET_MESSAGES, {"ticket_id": ticket_id})
    ).mappings().all()
    return {
        **dict(t_row),
        "message_count": len(msgs),
        "last_message": msgs[-1]["body"] if msgs else None,
        "messages": [dict(m) for m in msgs],
    }


async def list_merchant_platform_tickets_service(
    db: AsyncSession, tenant_id: str, status: Optional[str] = None
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            text(
                """
                SELECT t.id, t.storefront_id, sf.name AS storefront_name, t.scope,
                       t.ticket_number, t.customer_email, t.customer_name,
                       t.order_number, t.category, t.subject, t.status,
                       t.created_at, t.updated_at,
                       (SELECT COUNT(*)::int FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
                       (SELECT m.body FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
                FROM support_tickets t
                LEFT JOIN storefronts sf ON sf.id = t.storefront_id
                WHERE t.tenant_id = :tenant_id
                  AND t.scope = 'platform'
                  AND (:status = '' OR t.status = :status)
                ORDER BY t.updated_at DESC
                LIMIT 100
                """
            ),
            {"tenant_id": tenant_id, "status": status or ""},
        )
    ).mappings().all()

    count_rows = (
        await db.execute(
            text(
                """
                SELECT status, COUNT(*)::int AS count
                FROM support_tickets
                WHERE tenant_id = :tenant_id AND scope = 'platform'
                GROUP BY status
                """
            ),
            {"tenant_id": tenant_id},
        )
    ).mappings().all()
    counts = {"open": 0, "in_progress": 0, "resolved": 0, "closed": 0}
    for cr in count_rows:
        counts[cr["status"]] = int(cr["count"])
    return {"items": [dict(r) for r in rows], "counts": counts}


async def create_merchant_platform_ticket_service(
    db: AsyncSession,
    tenant_id: str,
    sender_email: str,
    sender_name: str,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    ticket_number = generate_ticket_number()
    t_row = (
        await db.execute(
            text(
                """
                INSERT INTO support_tickets (
                    tenant_id, storefront_id, scope, ticket_number,
                    customer_email, customer_name, category, subject,
                    status, created_at, updated_at
                )
                VALUES (
                    CAST(:tenant_id AS uuid), NULL, 'platform', :ticket_number,
                    :email, :name, :category, :subject,
                    'open', NOW(), NOW()
                )
                RETURNING id, storefront_id, scope, ticket_number, customer_email,
                          customer_name, order_number, category, subject, status,
                          created_at, updated_at
                """
            ),
            {
                "tenant_id": tenant_id,
                "ticket_number": ticket_number,
                "email": sender_email,
                "name": sender_name,
                "category": payload.get("category") or "general",
                "subject": payload["subject"].strip(),
            },
        )
    ).mappings().first()

    msg = (
        await db.execute(
            text(
                """
                INSERT INTO support_messages (ticket_id, sender_type, sender_name, body, created_at)
                VALUES (:tid, 'customer', :sname, :body, NOW())
                RETURNING id, ticket_id, sender_type, sender_name, body, created_at
                """
            ),
            {
                "tid": t_row["id"],
                "sname": sender_name,
                "body": payload["message"].strip(),
            },
        )
    ).mappings().first()
    await db.commit()
    return {
        **dict(t_row),
        "storefront_name": None,
        "message_count": 1,
        "last_message": msg["body"],
        "messages": [dict(msg)],
    }


async def add_merchant_platform_message_service(
    db: AsyncSession,
    tenant_id: str,
    ticket_id: str,
    sender_name: str,
    body: str,
) -> Dict[str, Any]:
    t_row = (
        await db.execute(
            text(
                "SELECT id, status FROM support_tickets WHERE id = CAST(:tid AS uuid) AND tenant_id = CAST(:tenant_id AS uuid) AND scope = 'platform' LIMIT 1"
            ),
            {"tid": ticket_id, "tenant_id": tenant_id},
        )
    ).mappings().first()
    if not t_row:
        raise ValueError("Ticket not found")

    msg = (
        await db.execute(
            text(
                """
                INSERT INTO support_messages (ticket_id, sender_type, sender_name, body, created_at)
                VALUES (:tid, 'customer', :sname, :body, NOW())
                RETURNING id, ticket_id, sender_type, sender_name, body, created_at
                """
            ),
            {"tid": t_row["id"], "sname": sender_name, "body": body.strip()},
        )
    ).mappings().first()
    next_status = "open" if t_row["status"] in ("resolved", "closed") else None
    await db.execute(
        TOUCH_TICKET, {"ticket_id": t_row["id"], "next_status": next_status}
    )
    await db.commit()
    return dict(msg)


async def add_customer_message_service(
    db: AsyncSession,
    storefront_id: str,
    ticket_id: str,
    customer_id: Optional[str],
    email: Optional[str],
    body: str,
) -> Dict[str, Any]:
    detail = await get_customer_ticket_detail_service(
        db, storefront_id, ticket_id, customer_id, email
    )
    msg = (
        await db.execute(
            INSERT_MESSAGE,
            {
                "ticket_id": ticket_id,
                "sender_type": "customer",
                "sender_name": detail.get("customer_name") or detail["customer_email"],
                "body": body.strip(),
            },
        )
    ).mappings().first()
    next_status = "open" if detail["status"] in ("resolved", "closed") else None
    await db.execute(
        TOUCH_TICKET, {"ticket_id": ticket_id, "next_status": next_status}
    )
    await db.commit()
    return dict(msg)


async def list_tenant_tickets_service(
    db: AsyncSession,
    tenant_id: str,
    storefront_id: Optional[str] = None,
    status: Optional[str] = None,
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            LIST_TENANT_TICKETS,
            {
                "tenant_id": tenant_id,
                "storefront_id": storefront_id,
                "status": status or "",
            },
        )
    ).mappings().all()
    count_rows = (
        await db.execute(
            COUNT_TENANT_TICKETS,
            {"tenant_id": tenant_id, "storefront_id": storefront_id},
        )
    ).mappings().all()
    counts = {"open": 0, "in_progress": 0, "resolved": 0, "closed": 0}
    for cr in count_rows:
        counts[cr["status"]] = int(cr["count"])
    return {"items": [dict(r) for r in rows], "counts": counts}


async def get_tenant_ticket_detail_service(
    db: AsyncSession, tenant_id: str, ticket_id: str
) -> Dict[str, Any]:
    t_row = (
        await db.execute(
            GET_TENANT_TICKET, {"ticket_id": ticket_id, "tenant_id": tenant_id}
        )
    ).mappings().first()
    if not t_row:
        raise ValueError("Ticket not found")
    msgs = (
        await db.execute(LIST_TICKET_MESSAGES, {"ticket_id": ticket_id})
    ).mappings().all()
    return {
        **dict(t_row),
        "message_count": len(msgs),
        "last_message": msgs[-1]["body"] if msgs else None,
        "messages": [dict(m) for m in msgs],
    }


async def list_merchant_platform_tickets_service(
    db: AsyncSession, tenant_id: str, status: Optional[str] = None
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            text(
                """
                SELECT t.id, t.storefront_id, sf.name AS storefront_name, t.scope,
                       t.ticket_number, t.customer_email, t.customer_name,
                       t.order_number, t.category, t.subject, t.status,
                       t.created_at, t.updated_at,
                       (SELECT COUNT(*)::int FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
                       (SELECT m.body FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
                FROM support_tickets t
                LEFT JOIN storefronts sf ON sf.id = t.storefront_id
                WHERE t.tenant_id = :tenant_id
                  AND t.scope = 'platform'
                  AND (:status = '' OR t.status = :status)
                ORDER BY t.updated_at DESC
                LIMIT 100
                """
            ),
            {"tenant_id": tenant_id, "status": status or ""},
        )
    ).mappings().all()

    count_rows = (
        await db.execute(
            text(
                """
                SELECT status, COUNT(*)::int AS count
                FROM support_tickets
                WHERE tenant_id = :tenant_id AND scope = 'platform'
                GROUP BY status
                """
            ),
            {"tenant_id": tenant_id},
        )
    ).mappings().all()
    counts = {"open": 0, "in_progress": 0, "resolved": 0, "closed": 0}
    for cr in count_rows:
        counts[cr["status"]] = int(cr["count"])
    return {"items": [dict(r) for r in rows], "counts": counts}


async def create_merchant_platform_ticket_service(
    db: AsyncSession,
    tenant_id: str,
    sender_email: str,
    sender_name: str,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    ticket_number = generate_ticket_number()
    t_row = (
        await db.execute(
            text(
                """
                INSERT INTO support_tickets (
                    tenant_id, storefront_id, scope, ticket_number,
                    customer_email, customer_name, category, subject,
                    status, created_at, updated_at
                )
                VALUES (
                    CAST(:tenant_id AS uuid), NULL, 'platform', :ticket_number,
                    :email, :name, :category, :subject,
                    'open', NOW(), NOW()
                )
                RETURNING id, storefront_id, scope, ticket_number, customer_email,
                          customer_name, order_number, category, subject, status,
                          created_at, updated_at
                """
            ),
            {
                "tenant_id": tenant_id,
                "ticket_number": ticket_number,
                "email": sender_email,
                "name": sender_name,
                "category": payload.get("category") or "general",
                "subject": payload["subject"].strip(),
            },
        )
    ).mappings().first()

    msg = (
        await db.execute(
            text(
                """
                INSERT INTO support_messages (ticket_id, sender_type, sender_name, body, created_at)
                VALUES (:tid, 'customer', :sname, :body, NOW())
                RETURNING id, ticket_id, sender_type, sender_name, body, created_at
                """
            ),
            {
                "tid": t_row["id"],
                "sname": sender_name,
                "body": payload["message"].strip(),
            },
        )
    ).mappings().first()
    await db.commit()
    return {
        **dict(t_row),
        "storefront_name": None,
        "message_count": 1,
        "last_message": msg["body"],
        "messages": [dict(msg)],
    }


async def add_merchant_platform_message_service(
    db: AsyncSession,
    tenant_id: str,
    ticket_id: str,
    sender_name: str,
    body: str,
) -> Dict[str, Any]:
    t_row = (
        await db.execute(
            text(
                "SELECT id, status FROM support_tickets WHERE id = CAST(:tid AS uuid) AND tenant_id = CAST(:tenant_id AS uuid) AND scope = 'platform' LIMIT 1"
            ),
            {"tid": ticket_id, "tenant_id": tenant_id},
        )
    ).mappings().first()
    if not t_row:
        raise ValueError("Ticket not found")

    msg = (
        await db.execute(
            text(
                """
                INSERT INTO support_messages (ticket_id, sender_type, sender_name, body, created_at)
                VALUES (:tid, 'customer', :sname, :body, NOW())
                RETURNING id, ticket_id, sender_type, sender_name, body, created_at
                """
            ),
            {"tid": t_row["id"], "sname": sender_name, "body": body.strip()},
        )
    ).mappings().first()
    next_status = "open" if t_row["status"] in ("resolved", "closed") else None
    await db.execute(
        TOUCH_TICKET, {"ticket_id": t_row["id"], "next_status": next_status}
    )
    await db.commit()
    return dict(msg)


async def add_merchant_reply_service(
    db: AsyncSession,
    tenant_id: str,
    ticket_id: str,
    sender_name: str,
    body: str,
) -> Dict[str, Any]:
    detail = await get_tenant_ticket_detail_service(db, tenant_id, ticket_id)
    msg = (
        await db.execute(
            INSERT_MESSAGE,
            {
                "ticket_id": ticket_id,
                "sender_type": "merchant",
                "sender_name": sender_name or "Store Support",
                "body": body.strip(),
            },
        )
    ).mappings().first()
    next_status = "in_progress" if detail["status"] == "open" else None
    await db.execute(
        TOUCH_TICKET, {"ticket_id": ticket_id, "next_status": next_status}
    )
    await db.commit()

    store_label = detail.get("storefront_name") or "Store Support"
    safe_body = html.escape(body.strip()).replace("\n", "<br/>")
    send_email(
        to=detail["customer_email"],
        subject=f"[{detail['ticket_number']}] Re: {detail['subject']}",
        html=(
            f"<div style=\"font-family:sans-serif;max-width:560px;line-height:1.6;\">"
            f"<p><strong>{html.escape(store_label)}</strong> replied to your support ticket "
            f"<code>{html.escape(detail['ticket_number'])}</code>:</p>"
            f"<blockquote style=\"border-left:3px solid #e5e7eb;padding-left:12px;margin:12px 0;\">"
            f"{safe_body}</blockquote></div>"
        ),
        text=f"{store_label} replied to {detail['ticket_number']}:\n\n{body.strip()}",
    )
    return dict(msg)


async def update_ticket_status_service(
    db: AsyncSession, tenant_id: str, ticket_id: str, status_value: str
) -> Dict[str, Any]:
    await get_tenant_ticket_detail_service(db, tenant_id, ticket_id)
    await db.execute(
        TOUCH_TICKET, {"ticket_id": ticket_id, "next_status": status_value}
    )
    await db.commit()
    return await get_tenant_ticket_detail_service(db, tenant_id, ticket_id)
