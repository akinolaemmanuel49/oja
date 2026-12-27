"""Multi-channel communications service (Email + zero-cost social/messaging share kits)."""

import html
import json
import re
from typing import Any, Dict, List, Optional
from urllib.parse import quote

import httpx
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
    channel_payloads: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Generate copyable post text and one-click share URLs without paid API accounts."""
    parts = [title.strip(), body.strip()]
    if cta_url and cta_url.strip():
        parts.append(cta_url.strip())
    copy_text = "\n\n".join(p for p in parts if p)
    payloads = channel_payloads or {}

    def _channel_text_and_url(ch: str) -> tuple[str, str]:
        entry = payloads.get(ch)
        if isinstance(entry, dict):
            ch_text = str(entry.get("text") or "").strip()
            ch_hashtags = str(entry.get("hashtags") or "").strip()
            ch_url = str(entry.get("ctaUrl") or entry.get("cta_url") or "").strip() or (cta_url or "").strip()
            combined = "\n\n".join(p for p in [ch_text, ch_hashtags, ch_url] if p) if ch_text else copy_text
            return quote(combined), quote(ch_url)
        return quote(copy_text), quote((cta_url or "").strip())

    share_links: Dict[str, str] = {}
    channel_set = set(channels or [])
    if "whatsapp" in channel_set:
        enc_t, _ = _channel_text_and_url("whatsapp")
        share_links["whatsapp"] = f"https://wa.me/?text={enc_t}"
    if "telegram" in channel_set:
        enc_t, enc_u = _channel_text_and_url("telegram")
        if enc_u:
            share_links["telegram"] = f"https://t.me/share/url?url={enc_u}&text={enc_t}"
        else:
            share_links["telegram"] = f"https://t.me/share/url?text={enc_t}"
    if "facebook" in channel_set:
        enc_t, enc_u = _channel_text_and_url("facebook")
        if enc_u:
            share_links["facebook"] = (
                f"https://www.facebook.com/sharer/sharer.php?u={enc_u}&quote={enc_t}"
            )
        else:
            share_links["facebook"] = (
                f"https://www.facebook.com/sharer/sharer.php?quote={enc_t}"
            )
    if "x" in channel_set:
        enc_t, _ = _channel_text_and_url("x")
        share_links["x"] = f"https://x.com/intent/tweet?text={enc_t}"
    if "instagram" in channel_set:
        share_links["instagram"] = "https://www.instagram.com/"

    return {"copy_text": copy_text, "share_links": share_links}


def _enrich_channel_row(row: Any) -> Dict[str, Any]:
    data = dict(row)
    data["contact_url"] = build_channel_contact_url(
        data["channel_type"], data["handle_or_url"]
    )
    return data


def _parse_json_field(val: Any) -> Any:
    if isinstance(val, str):
        return json.loads(val)
    return val


def _enrich_campaign_row(row: Any) -> Dict[str, Any]:
    data = dict(row)
    raw_channels = _parse_json_field(data.get("channels"))
    channels = [str(c) for c in (raw_channels or [])]
    data["channels"] = channels
    if data.get("design_json") is not None:
        data["design_json"] = _parse_json_field(data["design_json"])
    data["channel_payloads"] = _parse_json_field(data.get("channel_payloads")) or {}
    if data.get("recipient_emails") is not None:
        data["recipient_emails"] = _parse_json_field(data["recipient_emails"])
    data["dispatch_results"] = _parse_json_field(data.get("dispatch_results")) or {}
    kit = build_campaign_share_kit(
        title=data["title"],
        body=data["body"],
        cta_url=data.get("cta_url"),
        channels=channels,
        channel_payloads=data["channel_payloads"],
    )
    data["copy_text"] = kit["copy_text"]
    data["share_links"] = kit["share_links"]
    return data


def _normalize_template_row(row: Any) -> Dict[str, Any]:
    data = dict(row)
    for key in ("header_json", "footer_json", "theme_json", "transactional_json"):
        data[key] = _parse_json_field(data.get(key)) or {}
    return data


LIST_CHANNEL_CONFIGS = text("""
    SELECT c.id, c.storefront_id, c.channel_type, c.label, c.handle_or_url,
           c.is_enabled, c.show_on_storefront,
           (c.credentials_json IS NOT NULL AND c.credentials_json <> '{}'::jsonb) AS has_api_credentials,
           c.created_at, c.updated_at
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
        is_enabled, show_on_storefront, credentials_json, created_at, updated_at
    )
    VALUES (
        :tenant_id, :storefront_id, :channel_type, :label, :handle_or_url,
        :is_enabled, :show_on_storefront,
        COALESCE(CAST(:credentials_json AS jsonb), '{}'::jsonb), NOW(), NOW()
    )
    ON CONFLICT (storefront_id, channel_type) DO UPDATE SET
        label = EXCLUDED.label,
        handle_or_url = EXCLUDED.handle_or_url,
        is_enabled = EXCLUDED.is_enabled,
        show_on_storefront = EXCLUDED.show_on_storefront,
        credentials_json = COALESCE(CAST(:credentials_json AS jsonb), storefront_channels.credentials_json),
        updated_at = NOW()
    RETURNING id, storefront_id, channel_type, label, handle_or_url,
              is_enabled, show_on_storefront,
              (credentials_json IS NOT NULL AND credentials_json <> '{}'::jsonb) AS has_api_credentials,
              created_at, updated_at
""")

LIST_CHANNEL_CREDENTIALS = text("""
    SELECT c.channel_type, c.credentials_json
    FROM storefront_channels c
    WHERE c.tenant_id = :tenant_id
      AND c.is_enabled = TRUE
      AND (CAST(:storefront_id AS uuid) IS NULL OR c.storefront_id = :storefront_id)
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
    SELECT id, storefront_id, title, subject, body, html_body, design_json,
           channel_payloads, recipient_emails, dispatch_results,
           category, channels, cta_label, cta_url, status,
           email_recipients_count, sent_at, created_at, updated_at
    FROM channel_campaigns
    WHERE tenant_id = :tenant_id
      AND (CAST(:storefront_id AS uuid) IS NULL OR storefront_id = :storefront_id)
    ORDER BY created_at DESC
    LIMIT 100
""")

GET_CAMPAIGN = text("""
    SELECT id, storefront_id, title, subject, body, html_body, design_json,
           channel_payloads, recipient_emails, dispatch_results,
           category, channels, cta_label, cta_url, status,
           email_recipients_count, sent_at, created_at, updated_at
    FROM channel_campaigns
    WHERE id = :campaign_id AND tenant_id = :tenant_id
    LIMIT 1
""")

INSERT_CAMPAIGN = text("""
    INSERT INTO channel_campaigns (
        tenant_id, storefront_id, title, subject, body, html_body, design_json,
        channel_payloads, recipient_emails,
        category, channels, cta_label, cta_url, status, created_at, updated_at
    )
    VALUES (
        :tenant_id, :storefront_id, :title, :subject, :body, :html_body,
        CAST(:design_json AS jsonb), CAST(:channel_payloads AS jsonb),
        CAST(:recipient_emails AS jsonb), :category,
        CAST(:channels AS jsonb), :cta_label, :cta_url, 'draft', NOW(), NOW()
    )
    RETURNING id, storefront_id, title, subject, body, html_body, design_json,
              channel_payloads, recipient_emails, dispatch_results,
              category, channels, cta_label, cta_url, status,
              email_recipients_count, sent_at, created_at, updated_at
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
        dispatch_results = CAST(:dispatch_results AS jsonb),
        sent_at = NOW(),
        updated_at = NOW()
    WHERE id = :campaign_id AND tenant_id = :tenant_id
    RETURNING id, storefront_id, title, subject, body, html_body, design_json,
              channel_payloads, recipient_emails, dispatch_results,
              category, channels, cta_label, cta_url, status,
              email_recipients_count, sent_at, created_at, updated_at
""")

GET_EMAIL_TEMPLATE_FOR_STOREFRONT = text("""
    SELECT id, storefront_id, name, header_json, footer_json, theme_json,
           transactional_json, created_at, updated_at
    FROM email_templates
    WHERE tenant_id = :tenant_id AND storefront_id = CAST(:storefront_id AS uuid)
    LIMIT 1
""")

GET_EMAIL_TEMPLATE_DEFAULT = text("""
    SELECT id, storefront_id, name, header_json, footer_json, theme_json,
           transactional_json, created_at, updated_at
    FROM email_templates
    WHERE tenant_id = :tenant_id AND storefront_id IS NULL
    LIMIT 1
""")

FIND_EMAIL_TEMPLATE_EXACT = text("""
    SELECT id
    FROM email_templates
    WHERE tenant_id = :tenant_id
      AND storefront_id IS NOT DISTINCT FROM CAST(:storefront_id AS uuid)
    LIMIT 1
""")

UPDATE_EMAIL_TEMPLATE = text("""
    UPDATE email_templates
    SET name = :name,
        header_json = CAST(:header_json AS jsonb),
        footer_json = CAST(:footer_json AS jsonb),
        theme_json = CAST(:theme_json AS jsonb),
        transactional_json = COALESCE(CAST(:transactional_json AS jsonb), transactional_json),
        updated_at = NOW()
    WHERE id = :id
    RETURNING id, storefront_id, name, header_json, footer_json, theme_json,
              transactional_json, created_at, updated_at
""")

INSERT_EMAIL_TEMPLATE = text("""
    INSERT INTO email_templates (
        tenant_id, storefront_id, name, header_json, footer_json, theme_json,
        transactional_json, created_at, updated_at
    )
    VALUES (
        :tenant_id, CAST(:storefront_id AS uuid), :name,
        CAST(:header_json AS jsonb), CAST(:footer_json AS jsonb),
        CAST(:theme_json AS jsonb),
        COALESCE(CAST(:transactional_json AS jsonb), '{}'::jsonb), NOW(), NOW()
    )
    RETURNING id, storefront_id, name, header_json, footer_json, theme_json,
              transactional_json, created_at, updated_at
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

    creds = payload.get("credentials_json")
    cleaned_creds = (
        {str(k): str(v).strip() for k, v in creds.items() if str(v).strip()}
        if isinstance(creds, dict)
        else None
    )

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
            "credentials_json": json.dumps(cleaned_creds)
            if cleaned_creds is not None
            else None,
        },
    )
    row = res.mappings().first()
    await db.commit()
    return _enrich_channel_row(row)


async def _tenant_has_mailing_feature(db: AsyncSession, tenant_id: str) -> bool:
    try:
        from src.subscriptions.service import get_tenant_subscription_service

        sub = await get_tenant_subscription_service(db, str(tenant_id))
        return bool(sub.entitlements.get("mailing_list", False))
    except Exception:
        return True


async def list_public_storefront_channels_service(
    db: AsyncSession, storefront_id: str
) -> List[Dict[str, Any]]:
    sf = (
        await db.execute(
            text(
                "SELECT tenant_id FROM storefronts WHERE id = CAST(:id AS uuid) AND status = 'active' AND deleted_at IS NULL LIMIT 1"
            ),
            {"id": storefront_id},
        )
    ).mappings().first()
    if sf and not await _tenant_has_mailing_feature(db, str(sf["tenant_id"])):
        return []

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
    if not await _tenant_has_mailing_feature(db, tenant_id):
        await db.execute(
            text(
                """
                UPDATE channel_campaigns
                SET status = 'failed',
                    dispatch_results = CAST(:res AS jsonb),
                    updated_at = NOW()
                WHERE tenant_id = CAST(:tenant_id AS uuid)
                  AND status = 'scheduled'
                """
            ),
            {
                "tenant_id": tenant_id,
                "res": json.dumps(
                    {
                        "error": "Scheduled campaign failed: Channels & Campaigns is not available on your current plan."
                    }
                ),
            },
        )
        await db.commit()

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
    design_json = payload.get("design_json")
    channel_payloads = payload.get("channel_payloads") or {}
    raw_recipients = payload.get("recipient_emails")
    recipient_emails = (
        list(
            dict.fromkeys(
                e.strip().lower() for e in raw_recipients if isinstance(e, str) and e.strip()
            )
        )
        if raw_recipients is not None
        else None
    )
    res = await db.execute(
        INSERT_CAMPAIGN,
        {
            "tenant_id": tenant_id,
            "storefront_id": storefront_id,
            "title": payload["title"].strip(),
            "subject": (payload.get("subject") or "").strip() or payload["title"].strip(),
            "body": payload["body"].strip(),
            "html_body": (payload.get("html_body") or "").strip() or None,
            "design_json": json.dumps(design_json) if design_json is not None else None,
            "channel_payloads": json.dumps(channel_payloads),
            "recipient_emails": json.dumps(recipient_emails)
            if recipient_emails is not None
            else None,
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

    if not await _tenant_has_mailing_feature(db, tenant_id):
        failed_row = (
            await db.execute(
                text(
                    """
                    UPDATE channel_campaigns
                    SET status = 'failed',
                        dispatch_results = CAST(:res AS jsonb),
                        updated_at = NOW()
                    WHERE id = CAST(:id AS uuid) AND tenant_id = CAST(:tenant_id AS uuid)
                    RETURNING id, tenant_id, storefront_id, title, subject, body, html_body,
                              design_json, media_url, cta_label, cta_url, recipient_emails,
                              channels, status, recipients_count, dispatch_results,
                              scheduled_at, sent_at, created_at, updated_at
                    """
                ),
                {
                    "id": campaign_id,
                    "tenant_id": tenant_id,
                    "res": json.dumps(
                        {
                            "error": "Campaign failed: Channels & Campaigns is not available on your current plan."
                        }
                    ),
                },
            )
        ).mappings().first()
        await db.commit()
        return _enrich_campaign_row(failed_row)

    enriched = _enrich_campaign_row(row)
    recipients_count = 0
    dispatch_results: Dict[str, Any] = {}

    if "email" in enriched["channels"]:
        if enriched.get("recipient_emails"):
            emails = list(
                dict.fromkeys(
                    e.strip().lower()
                    for e in enriched["recipient_emails"]
                    if isinstance(e, str) and e.strip()
                )
            )
        else:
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

        if enriched.get("html_body"):
            html_body = enriched["html_body"]
        else:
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
        dispatch_results["email"] = {"status": "sent", "recipients": recipients_count}

    other_channels = [ch for ch in enriched["channels"] if ch != "email"]
    if other_channels:
        cred_rows = (
            await db.execute(
                LIST_CHANNEL_CREDENTIALS,
                {
                    "tenant_id": tenant_id,
                    "storefront_id": str(row["storefront_id"])
                    if row.get("storefront_id")
                    else None,
                },
            )
        ).mappings().all()
        creds_by_channel: Dict[str, Dict[str, Any]] = {}
        for cr in cred_rows:
            ctype = str(cr["channel_type"])
            parsed = _parse_json_field(cr.get("credentials_json")) or {}
            if ctype not in creds_by_channel and isinstance(parsed, dict) and parsed:
                creds_by_channel[ctype] = parsed

        payloads = enriched.get("channel_payloads") or {}
        async with httpx.AsyncClient(timeout=10.0) as client:
            for ch in other_channels:
                ch_payload = payloads.get(ch) if isinstance(payloads.get(ch), dict) else {}
                ch_text = str(ch_payload.get("text") or "").strip() or enriched["copy_text"]
                ch_hashtags = str(ch_payload.get("hashtags") or "").strip()
                ch_cta = str(ch_payload.get("ctaUrl") or ch_payload.get("cta_url") or "").strip()
                full_msg = "\n\n".join(p for p in [ch_text, ch_hashtags, ch_cta] if p)
                media_url = str(ch_payload.get("mediaUrl") or ch_payload.get("media_url") or "").strip()
                creds = creds_by_channel.get(ch) or {}

                if ch == "telegram" and creds.get("bot_token") and creds.get("chat_id"):
                    try:
                        token = creds["bot_token"]
                        chat_id = creds["chat_id"]
                        if media_url:
                            r = await client.post(
                                f"https://api.telegram.org/bot{token}/sendPhoto",
                                json={"chat_id": chat_id, "photo": media_url, "caption": full_msg[:1024]},
                            )
                        else:
                            r = await client.post(
                                f"https://api.telegram.org/bot{token}/sendMessage",
                                json={"chat_id": chat_id, "text": full_msg[:4096]},
                            )
                        if r.is_success:
                            dispatch_results[ch] = {"status": "sent", "via": "telegram_bot_api"}
                        else:
                            dispatch_results[ch] = {"status": "failed", "error": r.text[:200]}
                    except Exception as exc:
                        dispatch_results[ch] = {"status": "failed", "error": str(exc)[:200]}
                elif ch == "facebook" and creds.get("page_id") and creds.get("access_token"):
                    try:
                        page_id = creds["page_id"]
                        token = creds["access_token"]
                        if media_url:
                            r = await client.post(
                                f"https://graph.facebook.com/v20.0/{page_id}/photos",
                                data={"url": media_url, "caption": full_msg, "access_token": token},
                            )
                        else:
                            r = await client.post(
                                f"https://graph.facebook.com/v20.0/{page_id}/feed",
                                data={"message": full_msg, "access_token": token},
                            )
                        if r.is_success:
                            dispatch_results[ch] = {"status": "sent", "via": "meta_graph_api"}
                        else:
                            dispatch_results[ch] = {"status": "failed", "error": r.text[:200]}
                    except Exception as exc:
                        dispatch_results[ch] = {"status": "failed", "error": str(exc)[:200]}
                elif ch == "whatsapp" and creds.get("phone_number_id") and creds.get("access_token"):
                    raw_phones = str(
                        ch_payload.get("recipientPhones")
                        or creds.get("test_recipient")
                        or ""
                    )
                    phones = [re.sub(r"\D+", "", p) for p in raw_phones.split(",") if re.sub(r"\D+", "", p)]
                    if phones:
                        sent_wa = 0
                        last_err = ""
                        for phone in phones[:50]:
                            try:
                                body_json: Dict[str, Any] = (
                                    {
                                        "messaging_product": "whatsapp",
                                        "to": phone,
                                        "type": "image",
                                        "image": {"link": media_url, "caption": full_msg[:1024]},
                                    }
                                    if media_url
                                    else {
                                        "messaging_product": "whatsapp",
                                        "to": phone,
                                        "type": "text",
                                        "text": {"body": full_msg[:4096]},
                                    }
                                )
                                r = await client.post(
                                    f"https://graph.facebook.com/v20.0/{creds['phone_number_id']}/messages",
                                    headers={"Authorization": f"Bearer {creds['access_token']}"},
                                    json=body_json,
                                )
                                if r.is_success:
                                    sent_wa += 1
                                else:
                                    last_err = r.text[:200]
                            except Exception as exc:
                                last_err = str(exc)[:200]
                        dispatch_results[ch] = (
                            {"status": "sent", "via": "whatsapp_cloud_api", "recipients": sent_wa}
                            if sent_wa > 0
                            else {"status": "failed", "error": last_err or "Delivery failed"}
                        )
                    else:
                        dispatch_results[ch] = {"status": "ready_to_share"}
                else:
                    dispatch_results[ch] = {"status": "ready_to_share"}

    status_value = "sent" if "email" in enriched["channels"] else "shared"
    updated = (
        await db.execute(
            MARK_CAMPAIGN_SENT,
            {
                "campaign_id": campaign_id,
                "tenant_id": tenant_id,
                "status": status_value,
                "recipients_count": recipients_count,
                "dispatch_results": json.dumps(dispatch_results),
            },
        )
    ).mappings().first()
    await db.commit()
    return _enrich_campaign_row(updated)


async def get_email_template_service(
    db: AsyncSession, tenant_id: str, storefront_id: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    row = None
    if storefront_id:
        row = (
            await db.execute(
                GET_EMAIL_TEMPLATE_FOR_STOREFRONT,
                {"tenant_id": tenant_id, "storefront_id": storefront_id},
            )
        ).mappings().first()
    if row is None:
        row = (
            await db.execute(
                GET_EMAIL_TEMPLATE_DEFAULT,
                {"tenant_id": tenant_id},
            )
        ).mappings().first()
    return _normalize_template_row(row) if row else None


async def upsert_email_template_service(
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

    existing = (
        await db.execute(
            FIND_EMAIL_TEMPLATE_EXACT,
            {"tenant_id": tenant_id, "storefront_id": storefront_id},
        )
    ).mappings().first()

    transactional_json = payload.get("transactional_json")
    params = {
        "name": (payload.get("name") or "").strip() or "Default Email Template",
        "header_json": json.dumps(payload.get("header_json") or {}),
        "footer_json": json.dumps(payload.get("footer_json") or {}),
        "theme_json": json.dumps(payload.get("theme_json") or {}),
        "transactional_json": json.dumps(transactional_json)
        if transactional_json is not None
        else None,
    }

    if existing:
        res = await db.execute(
            UPDATE_EMAIL_TEMPLATE,
            {"id": existing["id"], **params},
        )
    else:
        res = await db.execute(
            INSERT_EMAIL_TEMPLATE,
            {"tenant_id": tenant_id, "storefront_id": storefront_id, **params},
        )
    row = res.mappings().first()
    await db.commit()
    return _normalize_template_row(row)
