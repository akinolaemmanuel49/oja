"""Multi-channel communications service (Email + zero-cost social/messaging share kits)."""

import html
import json
import re
from typing import Any, Dict, List, Optional
from urllib.parse import quote

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.email import send_email

CHANNEL_DEFAULT_LABELS: Dict[str, str] = {
    "email": "Email",
    "whatsapp": "WhatsApp",
    "instagram": "Instagram",
    "facebook": "Facebook",
    "telegram": "Telegram",
    "x": "X (Twitter)",
}


def build_channel_contact_url(channel_type: str, handle_or_url: str) -> str:
    """Normalize a handle, phone number, email, or URL into a clickable contact link."""
    raw = (handle_or_url or "").strip()
    if not raw:
        return ""
    if raw.startswith(("http://", "https://", "mailto:")):
        return raw

    cleaned = raw.lstrip("@").strip()

    if channel_type == "email":
        return f"mailto:{raw}"
    if channel_type == "whatsapp":
        digits = re.sub(r"\D+", "", raw)
        return f"https://wa.me/{digits}" if digits else f"https://wa.me/{cleaned}"
    if channel_type == "instagram":
        return f"https://instagram.com/{cleaned}"
    if channel_type == "facebook":
        return f"https://facebook.com/{cleaned}"
    if channel_type == "telegram":
        return f"https://t.me/{cleaned}"
    if channel_type == "x":
        return f"https://x.com/{cleaned}"
    return raw


def build_campaign_share_kit(
    *,
    title: str,
    body: str,
    cta_url: Optional[str],
    channels: List[str],
) -> Dict[str, Any]:
    """Generate copyable post text and one-click share URLs without paid API accounts."""
    parts = [title.strip(), body.strip()]
    if cta_url and cta_url.strip():
        parts.append(cta_url.strip())
    copy_text = "\n\n".join(p for p in parts if p)
    encoded_text = quote(copy_text)
    encoded_url = quote((cta_url or "").strip())

    share_links: Dict[str, str] = {}
    channel_set = set(channels or [])
    if "whatsapp" in channel_set:
        share_links["whatsapp"] = f"https://wa.me/?text={encoded_text}"
    if "telegram" in channel_set:
        if encoded_url:
            share_links["telegram"] = (
                f"https://t.me/share/url?url={encoded_url}&text={encoded_text}"
            )
        else:
            share_links["telegram"] = f"https://t.me/share/url?text={encoded_text}"
    if "facebook" in channel_set:
        if encoded_url:
            share_links["facebook"] = (
                f"https://www.facebook.com/sharer/sharer.php?u={encoded_url}&quote={encoded_text}"
            )
        else:
            share_links["facebook"] = (
                f"https://www.facebook.com/sharer/sharer.php?quote={encoded_text}"
            )
    if "x" in channel_set:
        share_links["x"] = f"https://x.com/intent/tweet?text={encoded_text}"
    if "instagram" in channel_set:
        share_links["instagram"] = "https://www.instagram.com/"

    return {"copy_text": copy_text, "share_links": share_links}


def _enrich_channel_row(row: Any) -> Dict[str, Any]:
    data = dict(row)
    data["contact_url"] = build_channel_contact_url(
        data["channel_type"], data["handle_or_url"]
    )
    return data


def _enrich_campaign_row(row: Any) -> Dict[str, Any]:
    data = dict(row)
    raw_channels = data.get("channels")
    if isinstance(raw_channels, str):
        raw_channels = json.loads(raw_channels)
    channels = [str(c) for c in (raw_channels or [])]
    data["channels"] = channels
    kit = build_campaign_share_kit(
        title=data["title"],
        body=data["body"],
        cta_url=data.get("cta_url"),
        channels=channels,
    )
    data["copy_text"] = kit["copy_text"]
    data["share_links"] = kit["share_links"]
    return data


LIST_CHANNEL_CONFIGS = text("""
    SELECT c.id, c.storefront_id, c.channel_type, c.label, c.handle_or_url,
           c.is_enabled, c.show_on_storefront, c.created_at, c.updated_at
    FROM storefront_channels c
    INNER JOIN storefronts sf ON sf.id = c.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR c.storefront_id = :storefront_id)
    ORDER BY c.channel_type ASC
""")

VERIFY_STOREFRONT_TENANT = text("""
    SELECT id FROM storefronts
    WHERE id = :storefront_id AND tenant_id = :tenant_id AND deleted_at IS NULL
    LIMIT 1
""")

UPSERT_CHANNEL_CONFIG = text("""
    INSERT INTO storefront_channels (
        tenant_id, storefront_id, channel_type, label, handle_or_url,
        is_enabled, show_on_storefront, created_at, updated_at
    )
    VALUES (
        :tenant_id, :storefront_id, :channel_type, :label, :handle_or_url,
        :is_enabled, :show_on_storefront, NOW(), NOW()
    )
    ON CONFLICT (storefront_id, channel_type) DO UPDATE SET
        label = EXCLUDED.label,
        handle_or_url = EXCLUDED.handle_or_url,
        is_enabled = EXCLUDED.is_enabled,
        show_on_storefront = EXCLUDED.show_on_storefront,
        updated_at = NOW()
    RETURNING id, storefront_id, channel_type, label, handle_or_url,
              is_enabled, show_on_storefront, created_at, updated_at
""")

LIST_PUBLIC_CHANNELS = text("""
    SELECT c.channel_type, c.label, c.handle_or_url
    FROM storefront_channels c
    INNER JOIN storefronts sf ON sf.id = c.storefront_id
    WHERE c.storefront_id = :storefront_id
      AND sf.status = 'active'
      AND sf.deleted_at IS NULL
      AND c.is_enabled = TRUE
      AND c.show_on_storefront = TRUE
    ORDER BY c.channel_type ASC
""")

LIST_CAMPAIGNS = text("""
    SELECT id, storefront_id, title, subject, body, category, channels,
           cta_label, cta_url, status, email_recipients_count, sent_at,
           created_at, updated_at
    FROM channel_campaigns
    WHERE tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR storefront_id = :storefront_id)
    ORDER BY created_at DESC
    LIMIT 100
""")

GET_CAMPAIGN = text("""
    SELECT id, storefront_id, title, subject, body, category, channels,
           cta_label, cta_url, status, email_recipients_count, sent_at,
           created_at, updated_at
    FROM channel_campaigns
    WHERE id = :campaign_id AND tenant_id = :tenant_id
    LIMIT 1
""")

INSERT_CAMPAIGN = text("""
    INSERT INTO channel_campaigns (
        tenant_id, storefront_id, title, subject, body, category,
        channels, cta_label, cta_url, status, created_at, updated_at
    )
    VALUES (
        :tenant_id, :storefront_id, :title, :subject, :body, :category,
        CAST(:channels AS jsonb), :cta_label, :cta_url, 'draft', NOW(), NOW()
    )
    RETURNING id, storefront_id, title, subject, body, category, channels,
              cta_label, cta_url, status, email_recipients_count, sent_at,
              created_at, updated_at
""")

LIST_SUBSCRIBER_EMAILS = text("""
    SELECT DISTINCT lower(s.email) AS email
    FROM mailing_list_subscribers s
    INNER JOIN storefronts sf ON sf.id = s.storefront_id
    WHERE sf.tenant_id = :tenant_id
      AND s.status = 'subscribed'
      AND (CAST(:storefront_id AS uuid) IS NULL OR s.storefront_id = :storefront_id)
    LIMIT 500
""")

MARK_CAMPAIGN_SENT = text("""
    UPDATE channel_campaigns
    SET status = :status,
        email_recipients_count = :recipients_count,
        sent_at = NOW(),
        updated_at = NOW()
    WHERE id = :campaign_id AND tenant_id = :tenant_id
    RETURNING id, storefront_id, title, subject, body, category, channels,
              cta_label, cta_url, status, email_recipients_count, sent_at,
              created_at, updated_at
""")


async def list_channel_configs_service(
    db: AsyncSession, tenant_id: str, storefront_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            LIST_CHANNEL_CONFIGS,
            {"tenant_id": tenant_id, "storefront_id": storefront_id},
        )
    ).mappings().all()
    return [_enrich_channel_row(r) for r in rows]


async def upsert_channel_config_service(
    db: AsyncSession, tenant_id: str, payload: Dict[str, Any]
) -> Dict[str, Any]:
    sf = (
        await db.execute(
            VERIFY_STOREFRONT_TENANT,
            {
                "storefront_id": str(payload["storefront_id"]),
                "tenant_id": tenant_id,
            },
        )
    ).first()
    if not sf:
        raise ValueError("Storefront not found")

    res = await db.execute(
        UPSERT_CHANNEL_CONFIG,
        {
            "tenant_id": tenant_id,
            "storefront_id": str(payload["storefront_id"]),
            "channel_type": payload["channel_type"],
            "label": (payload.get("label") or "").strip()
            or CHANNEL_DEFAULT_LABELS.get(payload["channel_type"], "Channel"),
            "handle_or_url": payload["handle_or_url"].strip(),
            "is_enabled": bool(payload.get("is_enabled", True)),
            "show_on_storefront": bool(payload.get("show_on_storefront", True)),
        },
    )
    row = res.mappings().first()
    await db.commit()
    return _enrich_channel_row(row)


async def list_public_storefront_channels_service(
    db: AsyncSession, storefront_id: str
) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(LIST_PUBLIC_CHANNELS, {"storefront_id": storefront_id})
    ).mappings().all()
    out: List[Dict[str, Any]] = []
    for r in rows:
        ctype = r["channel_type"]
        out.append(
            {
                "channel_type": ctype,
                "label": r["label"] or CHANNEL_DEFAULT_LABELS.get(ctype, ctype),
                "handle_or_url": r["handle_or_url"],
                "contact_url": build_channel_contact_url(ctype, r["handle_or_url"]),
            }
        )
    return out


async def list_campaigns_service(
    db: AsyncSession, tenant_id: str, storefront_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    rows = (
        await db.execute(
            LIST_CAMPAIGNS,
            {"tenant_id": tenant_id, "storefront_id": storefront_id},
        )
    ).mappings().all()
    return [_enrich_campaign_row(r) for r in rows]


async def create_campaign_service(
    db: AsyncSession, tenant_id: str, payload: Dict[str, Any]
) -> Dict[str, Any]:
    storefront_id = str(payload["storefront_id"]) if payload.get("storefront_id") else None
    if storefront_id:
        sf = (
            await db.execute(
                VERIFY_STOREFRONT_TENANT,
                {"storefront_id": storefront_id, "tenant_id": tenant_id},
            )
        ).first()
        if not sf:
            raise ValueError("Storefront not found")

    channels = list(dict.fromkeys(payload.get("channels") or ["email"]))
    res = await db.execute(
        INSERT_CAMPAIGN,
        {
            "tenant_id": tenant_id,
            "storefront_id": storefront_id,
            "title": payload["title"].strip(),
            "subject": (payload.get("subject") or "").strip() or payload["title"].strip(),
            "body": payload["body"].strip(),
            "category": payload.get("category") or "promotion",
            "channels": json.dumps(channels),
            "cta_label": (payload.get("cta_label") or "").strip() or None,
            "cta_url": (payload.get("cta_url") or "").strip() or None,
        },
    )
    row = res.mappings().first()
    await db.commit()
    return _enrich_campaign_row(row)


async def dispatch_campaign_service(
    db: AsyncSession, tenant_id: str, campaign_id: str
) -> Dict[str, Any]:
    row = (
        await db.execute(
            GET_CAMPAIGN,
            {"campaign_id": campaign_id, "tenant_id": tenant_id},
        )
    ).mappings().first()
    if not row:
        raise ValueError("Campaign not found")

    enriched = _enrich_campaign_row(row)
    recipients_count = 0

    if "email" in enriched["channels"]:
        emails = (
            await db.execute(
                LIST_SUBSCRIBER_EMAILS,
                {
                    "tenant_id": tenant_id,
                    "storefront_id": str(row["storefront_id"])
                    if row.get("storefront_id")
                    else None,
                },
            )
        ).scalars().all()
        safe_title = html.escape(enriched["title"])
        safe_body = html.escape(enriched["body"]).replace("\n", "<br/>")
        cta_html = ""
        if enriched.get("cta_url"):
            safe_url = html.escape(enriched["cta_url"])
            safe_cta = html.escape(enriched.get("cta_label") or "Learn more")
            cta_html = (
                f'<p style="margin-top:20px;">'
                f'<a href="{safe_url}" style="display:inline-block;padding:10px 18px;'
                f'background:#111827;color:#ffffff;text-decoration:none;border-radius:6px;'
                f'font-weight:600;">{safe_cta}</a></p>'
            )
        html_body = (
            f'<div style="font-family:sans-serif;max-width:560px;margin:0 auto;line-height:1.6;">'
            f'<h2 style="margin-bottom:12px;">{safe_title}</h2>'
            f'<div>{safe_body}</div>{cta_html}</div>'
        )
        subject = enriched.get("subject") or enriched["title"]
        for recipient in emails:
            send_email(to=recipient, subject=subject, html=html_body, text=enriched["copy_text"])
            recipients_count += 1

    status_value = "sent" if "email" in enriched["channels"] else "shared"
    updated = (
        await db.execute(
            MARK_CAMPAIGN_SENT,
            {
                "campaign_id": campaign_id,
                "tenant_id": tenant_id,
                "status": status_value,
                "recipients_count": recipients_count,
            },
        )
    ).mappings().first()
    await db.commit()
    return _enrich_campaign_row(updated)
