"""Dedicated Platform Admin authentication using `platform_admins` + signed HttpOnly cookie."""

import hashlib
import hmac
import json
import base64
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import bcrypt
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.core.dependencies import get_db

ADMIN_COOKIE_NAME = "oja_admin_session"
ADMIN_SESSION_HOURS = 24


def hash_admin_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_admin_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(
            password.encode("utf-8"), password_hash.encode("utf-8")
        )
    except Exception:
        return False


def _sign_token(payload: Dict[str, Any]) -> str:
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    secret = settings.SECRET_KEY.get_secret_value().encode("utf-8")
    sig = hmac.new(secret, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_token(token: str) -> Optional[Dict[str, Any]]:
    if not token or "." not in token:
        return None
    b64, sig = token.split(".", 1)
    secret = settings.SECRET_KEY.get_secret_value().encode("utf-8")
    expected = hmac.new(secret, b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        padded = b64 + "=" * (-len(b64) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if int(data.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
            return None
        return data
    except Exception:
        return None


def set_admin_session_cookie(response: Response, admin_id: str, email: str) -> None:
    exp = int((datetime.now(timezone.utc) + timedelta(hours=ADMIN_SESSION_HOURS)).timestamp())
    token = _sign_token({"admin_id": admin_id, "email": email, "exp": exp})
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="none" if settings.is_production else "lax",
        secure=settings.is_production,
        max_age=ADMIN_SESSION_HOURS * 3600,
        path="/",
    )


def clear_admin_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=ADMIN_COOKIE_NAME,
        path="/",
        httponly=True,
        samesite="none" if settings.is_production else "lax",
        secure=settings.is_production,
    )


async def ensure_default_platform_admin(db: AsyncSession) -> None:
    """Ensure the configured bootstrap platform admin exists."""
    email = (settings.PLATFORM_ADMIN_EMAIL or "").strip().lower()
    password = settings.PLATFORM_ADMIN_PASSWORD or ""
    if not email or not password:
        return
    try:
        existing = (
            await db.execute(
                text("SELECT id FROM platform_admins WHERE lower(email) = :email LIMIT 1"),
                {"email": email},
            )
        ).first()
        if not existing:
            await db.execute(
                text(
                    """
                    INSERT INTO platform_admins (email, password_hash, full_name, role, is_active)
                    VALUES (:email, :password_hash, 'Oja Platform Admin', 'superadmin', TRUE)
                    ON CONFLICT (email) DO NOTHING
                    """
                ),
                {"email": email, "password_hash": hash_admin_password(password)},
            )
            await db.commit()
    except Exception:
        await db.rollback()


async def authenticate_platform_admin(
    db: AsyncSession, email: str, password: str
) -> Optional[Dict[str, Any]]:
    row = (
        await db.execute(
            text(
                """
                SELECT id, email, password_hash, full_name, role, is_active, last_login_at
                FROM platform_admins
                WHERE lower(email) = lower(:email)
                LIMIT 1
                """
            ),
            {"email": email.strip()},
        )
    ).mappings().first()
    if not row or not row["is_active"]:
        return None
    if not verify_admin_password(password, row["password_hash"]):
        return None

    await db.execute(
        text("UPDATE platform_admins SET last_login_at = NOW(), updated_at = NOW() WHERE id = :id"),
        {"id": row["id"]},
    )
    await db.commit()
    return {
        "id": row["id"],
        "email": row["email"],
        "full_name": row["full_name"],
        "role": row["role"],
        "is_active": row["is_active"],
        "last_login_at": row["last_login_at"],
    }


async def require_platform_admin(
    request: Request, db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    token = request.cookies.get(ADMIN_COOKIE_NAME)
    claims = _verify_token(token or "")
    if not claims or not claims.get("admin_id"):
        raise HTTPException(status_code=401, detail="Platform admin authentication required")

    row = (
        await db.execute(
            text(
                """
                SELECT id, email, full_name, role, is_active, last_login_at
                FROM platform_admins
                WHERE id = CAST(:id AS uuid)
                LIMIT 1
                """
            ),
            {"id": claims["admin_id"]},
        )
    ).mappings().first()
    if not row or not row["is_active"]:
        raise HTTPException(status_code=401, detail="Platform admin account disabled")
    return dict(row)
