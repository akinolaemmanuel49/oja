"""
Transactional email via Resend.

In development (no RESEND_API_KEY configured) emails are not sent; the
payload is logged to the console so flows can be exercised locally.
"""

import html as html_lib
import logging
from typing import Any, Dict, List, Literal, Optional, Tuple

import httpx

from src.core.config import settings

logger = logging.getLogger("oja.email")

RESEND_API_BASE = "https://api.resend.com/emails"

TransactionalKind = Literal["order_confirmation", "order_status"]

DEFAULT_SECTION_ORDER: List[str] = [
    "heading",
    "intro",
    "summary",
    "note",
    "cta",
    "outro",
]

DEFAULT_TRANSACTIONAL_CONFIG: Dict[str, Dict[str, Any]] = {
    "order_confirmation": {
        "subject": "Order {{order_number}} confirmed — {{store_name}}",
        "heading": "Thank you for your order",
        "introText": "We've received your payment and your order {{order_number}} at {{store_name}} is now confirmed.",
        "outroText": "We'll send another update as soon as your items ship.",
        "ctaLabel": "View your order",
        "ctaUrl": "",
        "accentColor": "#111827",
        "showOrderSummary": True,
        "showNote": True,
        "showCtaButton": False,
        "headingAlign": "left",
        "introAlign": "left",
        "summaryAlign": "left",
        "ctaAlign": "left",
        "outroAlign": "left",
        "sectionOrder": list(DEFAULT_SECTION_ORDER),
    },
    "order_status": {
        "subject": "Order {{order_number}} is now {{status_label}} — {{store_name}}",
        "heading": "Order status update: {{status_label}}",
        "introText": "Your order {{order_number}} at {{store_name}} has been updated to {{status_label}}.",
        "outroText": "Reply to this email or reach out via the store Help widget if you have any questions.",
        "ctaLabel": "Track order",
        "ctaUrl": "",
        "accentColor": "#111827",
        "showOrderSummary": True,
        "showNote": True,
        "showCtaButton": False,
        "headingAlign": "left",
        "introAlign": "left",
        "summaryAlign": "left",
        "ctaAlign": "left",
        "outroAlign": "left",
        "sectionOrder": list(DEFAULT_SECTION_ORDER),
    },
}


def _safe_align(val: Any) -> str:
    return val if val in ("left", "center", "right") else "left"


def _safe_url(val: Any) -> str:
    raw = str(val or "").strip()
    if raw.startswith(("http://", "https://", "mailto:")):
        return html_lib.escape(raw, quote=True)
    return ""


def _interpolate_tokens(text_val: str, tokens: Dict[str, str]) -> str:
    out = str(text_val or "")
    for key, val in tokens.items():
        out = out.replace(f"{{{{{key}}}}}", val)
    return out


def send_email(
    to: str,
    subject: str,
    html: str,
    text: Optional[str] = None,
) -> None:
    """
    Send a transaction email to a single recipient.
    """
    payload: Dict[str, Any] = {
        "from": settings.RESEND_FROM,
        "to": [to],
        "subject": subject,
        "html": html,
    }
    if text:
        payload["text"] = text

    if not settings.RESEND_API_KEY or settings.RESEND_API_KEY == "N/A":
        logger.warning(
            "RESEND_API_KEY not configured - email NOT sent. Payload: %s",
            payload,
        )
        return

    try:
        response = httpx.post(
            RESEND_API_BASE,
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=15.0,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.error("Failed to send email to %s: %s", to, exc)
        raise RuntimeError("Failed to send email") from exc


def render_transactional_email_html(
    kind: TransactionalKind,
    *,
    store_name: str,
    order_number: str,
    total: str,
    status: Optional[str] = None,
    note: Optional[str] = None,
    items: Optional[List[Dict[str, Any]]] = None,
    template_row: Optional[Dict[str, Any]] = None,
) -> Tuple[str, str, str]:
    """
    Render a branded ọjà transactional email (inheriting storefront Email Studio
    header/footer/theme + per-storefront alignment & section positioning).

    Returns (subject, html, plain_text).
    """
    tpl = template_row or {}
    theme = tpl.get("theme_json") if isinstance(tpl.get("theme_json"), dict) else {}
    header = tpl.get("header_json") if isinstance(tpl.get("header_json"), dict) else {}
    footer = tpl.get("footer_json") if isinstance(tpl.get("footer_json"), dict) else {}
    trans_all = (
        tpl.get("transactional_json")
        if isinstance(tpl.get("transactional_json"), dict)
        else {}
    )
    raw_cfg = trans_all.get(kind) if isinstance(trans_all.get(kind), dict) else {}
    cfg: Dict[str, Any] = {**DEFAULT_TRANSACTIONAL_CONFIG[kind], **raw_cfg}

    status_label = (status or "confirmed").replace("_", " ").capitalize()
    tokens = {
        "store_name": store_name,
        "order_number": order_number,
        "total": total,
        "status_label": status_label,
    }

    subject = _interpolate_tokens(str(cfg.get("subject") or ""), tokens)
    heading = _interpolate_tokens(str(cfg.get("heading") or ""), tokens)
    intro_text = _interpolate_tokens(str(cfg.get("introText") or ""), tokens)
    outro_text = _interpolate_tokens(str(cfg.get("outroText") or ""), tokens)
    cta_label = _interpolate_tokens(str(cfg.get("ctaLabel") or "View Order"), tokens)
    cta_url = _safe_url(cfg.get("ctaUrl"))

    bg_color = html_lib.escape(str(theme.get("backgroundColor") or "#f4f4f5"))
    surface_color = html_lib.escape(str(theme.get("surfaceColor") or "#ffffff"))
    text_color = html_lib.escape(str(theme.get("textColor") or "#09090b"))
    muted_color = html_lib.escape(str(theme.get("mutedColor") or "#71717a"))
    accent_color = html_lib.escape(
        str(cfg.get("accentColor") or theme.get("accentColor") or "#111827")
    )
    radius = int(theme.get("borderRadius") or 14)

    # Header (inherits Email Studio header_json if present; falls back to modern oja header)
    header_enabled = header.get("enabled", True)
    header_html = ""
    if header_enabled:
        h_bg = html_lib.escape(str(header.get("backgroundColor") or "#09090b"))
        h_fg = html_lib.escape(str(header.get("textColor") or "#ffffff"))
        h_align = _safe_align(header.get("align") or "left")
        h_pad = int(header.get("paddingY") or 22)
        h_brand = html_lib.escape(str(header.get("brandName") or store_name))
        h_tagline = html_lib.escape(str(header.get("tagline") or ""))
        h_logo = _safe_url(header.get("logoUrl"))
        h_logo_h = int(header.get("logoHeight") or 36)
        logo_block = (
            f'<div style="margin-bottom:8px;"><img src="{h_logo}" alt="{h_brand}" '
            f'style="height:{h_logo_h}px;max-width:100%;object-fit:contain;display:inline-block;" /></div>'
            if h_logo
            else ""
        )
        tagline_block = (
            f'<div style="font-size:12px;opacity:0.78;margin-top:4px;">{h_tagline}</div>'
            if h_tagline
            else ""
        )
        header_html = f"""
        <tr>
          <td style="background:{h_bg};color:{h_fg};padding:{h_pad}px 28px;text-align:{h_align};">
            {logo_block}
            <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;">{h_brand}</div>
            {tagline_block}
          </td>
        </tr>
        """

    # Build individual sections
    status_pill = (
        f'<span style="display:inline-block;padding:4px 10px;border-radius:9999px;'
        f'background:#ecfdf5;color:#047857;font-size:11px;font-weight:700;'
        f'letter-spacing:0.04em;text-transform:uppercase;margin-bottom:10px;">'
        f'{html_lib.escape(status_label)}</span><br/>'
    )

    heading_html = (
        f'<div style="margin:0 0 12px 0;text-align:{_safe_align(cfg.get("headingAlign"))};">'
        f'{status_pill}'
        f'<h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:{text_color};">'
        f'{html_lib.escape(heading)}</h1></div>'
    )

    intro_html = (
        f'<div style="margin:0 0 18px 0;text-align:{_safe_align(cfg.get("introAlign"))};'
        f'font-size:14px;line-height:1.65;color:{text_color};">'
        f'{html_lib.escape(intro_text).replace(chr(10), "<br/>")}</div>'
        if intro_text
        else ""
    )

    summary_html = ""
    if cfg.get("showOrderSummary", True):
        sum_align = _safe_align(cfg.get("summaryAlign"))
        rows_html = ""
        if items:
            for item in items:
                p_name = html_lib.escape(str(item.get("product_name") or "Item"))
                v_lbl = html_lib.escape(str(item.get("variant_label") or ""))
                qty = int(item.get("quantity") or 1)
                sub_val = item.get("subtotal") or 0
                variant_line = (
                    f'<div style="font-size:11px;color:{muted_color};">{v_lbl}</div>'
                    if v_lbl
                    else ""
                )
                rows_html += (
                    f'<tr>'
                    f'<td style="padding:8px 0;border-bottom:1px solid #e4e4e7;font-size:13px;color:{text_color};">'
                    f'<div style="font-weight:600;">{p_name}</div>{variant_line}'
                    f'<div style="font-size:11px;color:{muted_color};">Qty: {qty}</div>'
                    f'</td>'
                    f'<td style="padding:8px 0;border-bottom:1px solid #e4e4e7;font-size:13px;font-weight:600;'
                    f'color:{text_color};text-align:right;white-space:nowrap;">{html_lib.escape(str(sub_val))}</td>'
                    f'</tr>'
                )
        summary_html = f"""
        <div style="margin:18px 0;padding:16px 18px;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;text-align:{sum_align};">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:{muted_color};margin-bottom:8px;">
            Order Summary · {html_lib.escape(order_number)}
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            {rows_html}
            <tr>
              <td style="padding-top:10px;font-size:13px;font-weight:600;color:{muted_color};">Total</td>
              <td style="padding-top:10px;font-size:15px;font-weight:700;color:{text_color};text-align:right;">{html_lib.escape(total)}</td>
            </tr>
          </table>
        </div>
        """

    note_html = ""
    if cfg.get("showNote", True) and note and note.strip():
        note_html = (
            f'<div style="margin:16px 0;padding:12px 14px;border-left:3px solid {accent_color};'
            f'background:#f4f4f5;border-radius:0 8px 8px 0;font-size:13px;color:{text_color};">'
            f'<div style="font-size:11px;font-weight:700;color:{muted_color};margin-bottom:4px;">Note from {html_lib.escape(store_name)}</div>'
            f'{html_lib.escape(note.strip()).replace(chr(10), "<br/>")}</div>'
        )

    cta_html = ""
    if cfg.get("showCtaButton", False) and cta_label:
        href = cta_url or "#"
        cta_align = _safe_align(cfg.get("ctaAlign"))
        cta_html = (
            f'<div style="margin:20px 0;text-align:{cta_align};">'
            f'<a href="{href}" target="_blank" rel="noopener noreferrer" '
            f'style="display:inline-block;padding:11px 22px;background:{accent_color};'
            f'color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;border-radius:8px;">'
            f'{html_lib.escape(cta_label)}</a></div>'
        )

    outro_html = (
        f'<div style="margin:16px 0 0 0;text-align:{_safe_align(cfg.get("outroAlign"))};'
        f'font-size:13px;line-height:1.6;color:{muted_color};">'
        f'{html_lib.escape(outro_text).replace(chr(10), "<br/>")}</div>'
        if outro_text
        else ""
    )

    section_map = {
        "heading": heading_html,
        "intro": intro_html,
        "summary": summary_html,
        "note": note_html,
        "cta": cta_html,
        "outro": outro_html,
    }

    raw_order = cfg.get("sectionOrder")
    order_list = (
        [str(s) for s in raw_order if str(s) in section_map]
        if isinstance(raw_order, list) and raw_order
        else list(DEFAULT_SECTION_ORDER)
    )
    for key in DEFAULT_SECTION_ORDER:
        if key not in order_list:
            order_list.append(key)

    body_html = "\n".join(section_map[k] for k in order_list if section_map[k])

    # Footer
    footer_enabled = footer.get("enabled", True)
    footer_html = ""
    if footer_enabled:
        f_bg = html_lib.escape(str(footer.get("backgroundColor") or "#fafafa"))
        f_fg = html_lib.escape(str(footer.get("textColor") or "#71717a"))
        f_align = _safe_align(footer.get("align") or "center")
        f_pad = int(footer.get("paddingY") or 18)
        f_company = html_lib.escape(str(footer.get("companyName") or store_name))
        f_addr = html_lib.escape(str(footer.get("address") or "Powered by ọjà"))
        footer_html = f"""
        <tr>
          <td style="background:{f_bg};color:{f_fg};padding:{f_pad}px 28px;text-align:{f_align};border-top:1px solid #e4e4e7;">
            <div style="font-size:12px;font-weight:600;">{f_company}</div>
            <div style="font-size:11px;opacity:0.8;margin-top:3px;">{f_addr}</div>
          </td>
        </tr>
        """

    full_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html_lib.escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:{bg_color};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:{text_color};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:{bg_color};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background:{surface_color};border-radius:{radius}px;overflow:hidden;border:1px solid rgba(0,0,0,0.08);">
          {header_html}
          <tr>
            <td style="padding:28px;background:{surface_color};color:{text_color};">
              {body_html}
            </td>
          </tr>
          {footer_html}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    plain_parts = [heading, intro_text, f"Order: {order_number} · Total: {total}"]
    if note:
        plain_parts.append(f"Note: {note}")
    if outro_text:
        plain_parts.append(outro_text)
    plain_text = "\n\n".join(p for p in plain_parts if p)

    return subject, full_html, plain_text


def send_login_code_email(to: str, code: str, store_name: str) -> None:
    """Email the one-time sign-in / membership code for a storefront."""
    send_email(
        to=to,
        subject=f"Your {store_name} sign-in code",
        html=(
            f"<p>Hi,</p>"
            f"<p>Your one-time sign-in code for <strong>{html_lib.escape(store_name)}</strong> is:</p>"
            f"<h1 style='letter-spacing:6px'>{html_lib.escape(code)}</h1>"
            f"<p>This code expires in 10 minutes. If you didn't request it, "
            f"you can safely ignore this email.</p>"
        ),
        text=f"Your {store_name} sign-in code is {code}. It expires in 10 minutes.",
    )


def send_password_reset_email(to: str, code: str) -> None:
    """Email a dashboard password reset code."""
    send_email(
        to=to,
        subject="Reset your Oja password",
        html=(
            "<p>Hi,</p>"
            "<p>We received a request to reset your Oja password. "
            "Use this code to set a new one:</p>"
            f"<h1 style='letter-spacing:6px'>{html_lib.escape(code)}</h1>"
            "<p>This code expires in 30 minutes. "
            "If you didn't request it, you can safely ignore this email.</p>"
        ),
        text=f"Your Oja password reset code is {code}. It expires in 30 minutes.",
    )


def send_order_confirmation_email(
    to: str,
    store_name: str,
    order_number: str,
    total: str,
    items: Optional[List[Dict[str, Any]]] = None,
    template_row: Optional[Dict[str, Any]] = None,
) -> None:
    """Email an order confirmation after a successful payment."""
    subject, html_body, plain_text = render_transactional_email_html(
        "order_confirmation",
        store_name=store_name,
        order_number=order_number,
        total=total,
        status="paid",
        items=items,
        template_row=template_row,
    )
    send_email(to=to, subject=subject, html=html_body, text=plain_text)


def send_order_status_email(
    to: str,
    store_name: str,
    order_number: str,
    status: str,
    note: Optional[str] = None,
    total: str = "",
    items: Optional[List[Dict[str, Any]]] = None,
    template_row: Optional[Dict[str, Any]] = None,
) -> None:
    """Notify a customer that their order status changed."""
    subject, html_body, plain_text = render_transactional_email_html(
        "order_status",
        store_name=store_name,
        order_number=order_number,
        total=total or "—",
        status=status,
        note=note,
        items=items,
        template_row=template_row,
    )
    send_email(to=to, subject=subject, html=html_body, text=plain_text)


def render_feature_status_email_html(
    feature_label: str,
    is_enabled: bool,
    recipient_name: Optional[str] = None,
) -> Tuple[str, str, str]:
    """Render a branded ọjà platform notice when a feature kill-switch changes."""
    safe_label = html_lib.escape(feature_label)
    greeting = (
        f"Hi {html_lib.escape(recipient_name)},"
        if recipient_name
        else "Hi there,"
    )
    if is_enabled:
        badge_bg = "#ECFDF5"
        badge_fg = "#065F46"
        badge_text = "RESTORED"
        subject = f"{feature_label} is back online — ọjà"
        heading = f"{safe_label} has been re-enabled"
        body_copy = (
            f"Good news: <strong>{safe_label}</strong> is now active again across your ọjà "
            "dashboard and storefronts. No action is required on your part."
        )
        plain_body = (
            f"{greeting}\n\n"
            f"Good news: {feature_label} is now active again across your oja dashboard and storefronts."
        )
    else:
        badge_bg = "#FEF3C7"
        badge_fg = "#92400E"
        badge_text = "TEMPORARILY PAUSED"
        subject = f"Notice: {feature_label} is temporarily unavailable — ọjà"
        heading = f"{safe_label} has been temporarily disabled"
        body_copy = (
            f"Our platform team has temporarily paused <strong>{safe_label}</strong> for "
            "maintenance and review. Your existing data remains safe, and we'll send you an "
            "email as soon as the feature is restored."
        )
        plain_body = (
            f"{greeting}\n\n"
            f"Our platform team has temporarily paused {feature_label} for maintenance and review. "
            "Your existing data remains safe, and we'll notify you by email once it is restored."
        )

    full_html = f"""<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #F4F4F5;background:#FAFAFA;">
              <span style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#111827;">ọjà</span>
              <span style="display:inline-block;margin-left:10px;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:600;background:{badge_bg};color:{badge_fg};">{badge_text}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#111827;">{heading}</h1>
              <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3F3F46;">{greeting}</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3F3F46;">{body_copy}</p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#71717A;">
                If you have questions, reach out anytime via Platform Support in your ọjà dashboard.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    return subject, full_html, plain_body


def send_feature_status_email(
    to: str,
    feature_label: str,
    is_enabled: bool,
    recipient_name: Optional[str] = None,
) -> None:
    """Email a tenant owner when a platform-wide feature kill-switch is toggled."""
    subject, html_body, plain_text = render_feature_status_email_html(
        feature_label=feature_label,
        is_enabled=is_enabled,
        recipient_name=recipient_name,
    )
    send_email(to=to, subject=subject, html=html_body, text=plain_text)


def render_feature_access_change_email_html(
    title: str,
    added_features: List[str],
    removed_features: List[str],
    summary: str,
) -> Tuple[str, str, str]:
    """Render a branded email when plan features or beta access changes for a workspace."""
    added_html = ""
    if added_features:
        items = "".join(
            f"<li style='margin:4px 0;color:#065F46;'>+ {html_lib.escape(f)}</li>"
            for f in added_features
        )
        added_html = f"<p style='margin:14px 0 6px;font-size:13px;font-weight:600;color:#111827;'>Now available:</p><ul style='margin:0 0 12px;padding-left:18px;font-size:13px;'>{items}</ul>"

    removed_html = ""
    if removed_features:
        items = "".join(
            f"<li style='margin:4px 0;color:#991B1B;'>- {html_lib.escape(f)}</li>"
            for f in removed_features
        )
        removed_html = f"<p style='margin:14px 0 6px;font-size:13px;font-weight:600;color:#111827;'>No longer included:</p><ul style='margin:0 0 12px;padding-left:18px;font-size:13px;'>{items}</ul>"

    subject = f"{title} — ọjà"
    full_html = f"""<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #F4F4F5;background:#FAFAFA;">
              <span style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#111827;">ọjà</span>
              <span style="display:inline-block;margin-left:10px;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:600;background:#EFF6FF;color:#1D4ED8;">FEATURE UPDATE</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 10px;font-size:19px;line-height:1.3;color:#111827;">{html_lib.escape(title)}</h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#3F3F46;">{html_lib.escape(summary)}</p>
              {added_html}
              {removed_html}
              <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#71717A;">
                Manage who receives these alerts under Billing &rarr; Alert Emails in your ọjà dashboard.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    plain_lines = [title, "", summary]
    if added_features:
        plain_lines.append("Now available: " + ", ".join(added_features))
    if removed_features:
        plain_lines.append("No longer included: " + ", ".join(removed_features))
    return subject, full_html, "\n".join(plain_lines)


def send_feature_access_change_email(
    to: str,
    title: str,
    added_features: List[str],
    removed_features: List[str],
    summary: str,
) -> None:
    subject, html_body, plain_text = render_feature_access_change_email_html(
        title=title,
        added_features=added_features,
        removed_features=removed_features,
        summary=summary,
    )
    send_email(to=to, subject=subject, html=html_body, text=plain_text)


def render_storefront_checklist_email_html(
    storefront_name: str,
    status_kind: Literal[
        "unpublished_critical", "grace_timer_started", "unpublished_expired"
    ],
    reasons: List[str],
    unpublish_at: Optional[str] = None,
) -> Tuple[str, str, str]:
    """Render a branded notice when a storefront's go-live checklist fails."""
    safe_name = html_lib.escape(storefront_name)
    if status_kind == "unpublished_critical":
        badge_bg = "#FEF2F2"
        badge_fg = "#991B1B"
        badge_text = "UNPUBLISHED IMMEDIATELY"
        subject = f"Action required: {storefront_name} was taken offline — ọjà"
        heading = f"{safe_name} has been unpublished"
        intro = (
            f"Your storefront <strong>{safe_name}</strong> was immediately taken offline because "
            "a critical settlement requirement failed."
        )
    elif status_kind == "grace_timer_started":
        badge_bg = "#FEF3C7"
        badge_fg = "#92400E"
        badge_text = "ACTION REQUIRED"
        subject = f"Checklist incomplete for {storefront_name} — ọjà"
        heading = f"{safe_name} has an incomplete go-live checklist"
        deadline_note = f" by <strong>{html_lib.escape(unpublish_at)}</strong>" if unpublish_at else " within 24 hours"
        intro = (
            f"Your storefront <strong>{safe_name}</strong> is missing required launch items and "
            f"will be automatically unpublished{deadline_note} unless resolved."
        )
    else:
        badge_bg = "#FEF2F2"
        badge_fg = "#991B1B"
        badge_text = "AUTO-UNPUBLISHED"
        subject = f"{storefront_name} was unpublished — checklist expired — ọjà"
        heading = f"{safe_name} has been unpublished"
        intro = (
            f"The grace period for <strong>{safe_name}</strong> expired before its go-live "
            "checklist was completed, so the storefront has been set to inactive."
        )

    reasons_html = "".join(
        f"<li style='margin:4px 0;color:#3F3F46;'>{html_lib.escape(r)}</li>"
        for r in reasons
    )
    full_html = f"""<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #F4F4F5;background:#FAFAFA;">
              <span style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#111827;">ọjà</span>
              <span style="display:inline-block;margin-left:10px;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:600;background:{badge_bg};color:{badge_fg};">{badge_text}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:19px;line-height:1.3;color:#111827;">{heading}</h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#3F3F46;">{intro}</p>
              <ul style="margin:0 0 16px;padding-left:18px;font-size:13px;">{reasons_html}</ul>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#71717A;">
                Open Storefront Settings in your ọjà dashboard to resolve these items and republish.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    plain = "\n".join([heading, "", *reasons])
    return subject, full_html, plain


def send_storefront_checklist_email(
    to: str,
    storefront_name: str,
    status_kind: Literal[
        "unpublished_critical", "grace_timer_started", "unpublished_expired"
    ],
    reasons: List[str],
    unpublish_at: Optional[str] = None,
) -> None:
    subject, html_body, plain_text = render_storefront_checklist_email_html(
        storefront_name=storefront_name,
        status_kind=status_kind,
        reasons=reasons,
        unpublish_at=unpublish_at,
    )
    send_email(to=to, subject=subject, html=html_body, text=plain_text)
