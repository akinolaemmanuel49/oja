"""
Storefront management service layer.
Handles creation, listing and management of customer-facing storefronts:
- Unique slug enforcement
- Soft-delete via status field
"""

import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from xml.sax.saxutils import escape

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import AppError
from src.core.responses import PaginatedResponse
from src.storefronts.schemas import StorefrontCreate, StorefrontOut, StorefrontUpdate
from src.subscriptions.service import enforce_tenant_feature, enforce_tenant_quota

INSERT_STOREFRONT_QUERY = text("""
    INSERT INTO storefronts (
        tenant_id, name, slug, domain, status,
        meta_title, meta_description, og_image, favicon,
        created_at, updated_at
    )
    VALUES (
        :tenant_id, :name, :slug, :domain, :status,
        :meta_title, :meta_description, :og_image, :favicon,
        NOW(), NOW()
    )
    RETURNING id, tenant_id, name, slug, domain, status, design_config,
              meta_title, meta_description, og_image, favicon,
              created_at, updated_at
""")

GET_STOREFRONT_QUERY = text("""
    SELECT id, tenant_id, name, slug, slug_updated_at, domain, status, design_config,
           meta_title, meta_description, og_image, favicon,
           paystack_subaccount_code, unpublish_scheduled_at, unpublish_reason,
           deleted_at, created_at, updated_at
    FROM storefronts
    WHERE id = :id AND tenant_id = :tenant_id
""")

GET_STOREFRONT_BY_SLUG_QUERY = text("""
    SELECT id, tenant_id, name, slug, slug_updated_at, domain, status, design_config,
           meta_title, meta_description, og_image, favicon,
           unpublish_scheduled_at, unpublish_reason,
           deleted_at, created_at, updated_at
    FROM storefronts
    WHERE slug = :slug
""")

LIST_STOREFRONTS_QUERY = text("""
SELECT id, tenant_id, name, slug, slug_updated_at, domain, status, design_config,
       meta_title, meta_description, og_image, favicon,
       paystack_subaccount_code, unpublish_scheduled_at, unpublish_reason,
       deleted_at, created_at, updated_at
FROM storefronts
WHERE tenant_id = :tenant_id
ORDER BY created_at DESC
LIMIT :limit OFFSET :offset
""")

COUNT_STOREFRONTS_QUERY = text("""
    SELECT COUNT(*)
    FROM storefronts
    WHERE tenant_id = :tenant_id
""")

UPDATE_STOREFRONT_QUERY = text("""
UPDATE storefronts
SET status = 'deleted', updated_at = NOW(), deleted_at = NOW()
WHERE id = :id AND tenant_id = :tenant_id
RETURNING id
""")

SAVE_DESIGN_CONFIG_QUERY = text("""
    UPDATE storefronts
    SET design_config = :design_config, updated_at = NOW()
    WHERE id = :storefront_id AND tenant_id = :tenant_id
    RETURNING id
""")

GET_DESIGN_CONFIG_QUERY = text("""
    SELECT design_config
    FROM storefronts
    WHERE id = :storefront_id AND tenant_id = :tenant_id
""")

STOREFRONT_EXISTS_QUERY = text("""
    SELECT id FROM storefronts
    WHERE id = :storefront_id AND status = 'active' AND deleted_at IS NULL
    LIMIT 1
""")


async def storefront_exists_service(
    db: AsyncSession, storefront_id: str
) -> bool:
    """Check that a storefront exists and is active (public-facing check)."""
    result = await db.execute(STOREFRONT_EXISTS_QUERY, {"storefront_id": storefront_id})
    return result.scalar_one_or_none() is not None


async def create_storefront_service(
    db: AsyncSession, tenant_id: str, data: StorefrontCreate
) -> Dict[str, Any]:
    """
    Create a new storefront for a tenant.

    Args:
        db: Database session
        tenant_id: Tenant identifier
        data: Storefront creation data

    Returns:
        Created storefront dictionary

    Raises:
        ValueError: If slug or name already taken
    """

    await enforce_tenant_quota(db, tenant_id, "storefronts")
    if data.status == "active":
        raise ValueError(
            "Complete the Go-Live checklist (Paystack subaccount, design, and at least one visible product) before publishing your storefront."
        )
    if data.domain and data.domain.strip():
        await enforce_tenant_feature(db, tenant_id, "custom_domains")
    if any(
        val and val.strip()
        for val in (data.meta_title, data.meta_description, data.og_image, data.favicon)
    ):
        await enforce_tenant_feature(db, tenant_id, "custom_seo")

    try:
        result = await db.execute(
            INSERT_STOREFRONT_QUERY,
            {
                "tenant_id": tenant_id,
                "name": data.name,
                "slug": data.slug,
                "domain": data.domain,
                "status": data.status,
                "meta_title": data.meta_title,
                "meta_description": data.meta_description,
                "og_image": data.og_image,
                "favicon": data.favicon,
            },
        )

        row = result.mappings().first()
        if not row:
            raise RuntimeError("Failed to create storefront")

        return dict(row)
    except AppError:
        raise
    except IntegrityError as e:
        if "storefronts_slug_key" in str(e):
            raise ValueError("Storefront slug already taken")
        elif "storefronts_tenant_id_name_key" in str(e):
            raise ValueError("Storefront name already taken")
        raise ValueError("Database constraint violation") from e
    except Exception as e:
        await db.rollback()
        raise RuntimeError(f"Failed to create storefront: {str(e)}") from e


async def get_storefront_service(
    db: AsyncSession, storefront_id: str, tenant_id: str
) -> StorefrontOut:
    """
    Retrieve a single storefront by ID (tenant-scoped).

    Args:
        db: Database session
        storefront_id: Storefront UUID
        tenant_id: Tenant scope

    Returns:
        Storefront dictionary or None if not found
    """
    result = await db.execute(
        GET_STOREFRONT_QUERY,
        {"id": storefront_id, "tenant_id": tenant_id},
    )

    row = result.mappings().first()
    if row:
        return StorefrontOut(**dict(row))
    raise ValueError("Storefront not found")


def apply_plan_entitlements_to_public_storefront(
    data_dict: Dict[str, Any], entitlements: Dict[str, bool]
) -> Dict[str, Any]:
    """Strip paid-tier runtime advantages on public storefront resolution when downgraded."""
    out = dict(data_dict)
    out["promotions_coupons_enabled"] = bool(
        entitlements.get("promotions_coupons", False)
    )
    out["promotions_referrals_enabled"] = bool(
        entitlements.get("promotions_referrals", False)
    )
    if not entitlements.get("custom_seo", False):
        out["meta_title"] = None
        out["meta_description"] = None
        out["og_image"] = None
        out["favicon"] = None
    if not entitlements.get("custom_domains", False):
        out["domain"] = None
    if not entitlements.get("custom_pages", False):
        design = out.get("design_config")
        if isinstance(design, dict) and isinstance(design.get("pages"), list):
            kept_pages: List[Any] = []
            custom_seen = 0
            for p in design["pages"]:
                if isinstance(p, dict) and p.get("kind") == "custom":
                    if custom_seen >= 1:
                        continue
                    custom_seen += 1
                kept_pages.append(p)
            out["design_config"] = {**design, "pages": kept_pages}
    return out


async def get_resolve_slug_and_get_storefront_service(
    db: AsyncSession, storefront_slug: str
) -> StorefrontOut:
    """
    Retrieve a single storefront by slug.

    Args:
        db: Database session
        storefront_slug: Storefront slug

    Returns:
        Storefront dictionary or None if not found
    """
    result = await db.execute(
        GET_STOREFRONT_BY_SLUG_QUERY,
        {"slug": storefront_slug},
    )

    row = result.mappings().first()
    if row:
        if row["status"] == "active":
            try:
                from src.storefronts.checklist import (
                    evaluate_and_reconcile_storefront_checklist,
                )

                reconciled = await evaluate_and_reconcile_storefront_checklist(
                    db, str(row["id"]), verify_paystack=False, notify=True
                )
                if reconciled["status"] != row["status"]:
                    refreshed = await db.execute(
                        GET_STOREFRONT_BY_SLUG_QUERY,
                        {"slug": storefront_slug},
                    )
                    row = refreshed.mappings().first() or row
            except Exception:
                pass
        data_dict = dict(row)
        try:
            from src.subscriptions.service import get_tenant_subscription_service

            sub = await get_tenant_subscription_service(db, str(row["tenant_id"]))
            data_dict = apply_plan_entitlements_to_public_storefront(
                data_dict, sub.entitlements
            )
        except Exception:
            pass
        return StorefrontOut(**data_dict)
    raise ValueError("Storefront not found")


async def list_storefronts_service(
    db: AsyncSession, tenant_id: str, page: int = 1, page_size: int = 20
) -> PaginatedResponse[StorefrontOut]:
    """
    List all storefronts belonging to a tenant.

    Args:
        db: Database session
        tenant_id: Tenant identifier
        page: Page number (1-indexed)
        page_size: Items per page

    Returns:
        Paginated list of groups storefronts
    """
    offset = (page - 1) * page_size

    # Get storefronts
    storefronts_result = await db.execute(
        LIST_STOREFRONTS_QUERY,
        {"tenant_id": tenant_id, "limit": page_size, "offset": offset},
    )

    storefronts_rows = storefronts_result.mappings().all()
    storefronts = [StorefrontOut(**row) for row in storefronts_rows]

    # Get total count
    count_result = await db.execute(
        COUNT_STOREFRONTS_QUERY,
        {"tenant_id": tenant_id},
    )
    total = count_result.scalar_one()

    return PaginatedResponse(
        data=storefronts,
        total=total,
        page=page,
        page_size=page_size,
    )


async def update_storefront_service(
    db: AsyncSession, storefront_id: str, tenant_id: str, data: StorefrontUpdate
) -> Optional[Dict[str, Any]]:
    try:
        updatable_fields = (
            "name",
            "slug",
            "domain",
            "status",
            "meta_title",
            "meta_description",
            "og_image",
            "favicon",
        )
        if not any(getattr(data, f) is not None for f in updatable_fields):
            return None

        # Handle Slug Change Restriction Logic
        if data.slug is not None:
            # Fetch current slug and last update time
            check_query = text("""
                SELECT slug, slug_updated_at FROM storefronts
                WHERE id = :id AND tenant_id = :tenant_id
            """)
            current = await db.execute(
                check_query, {"id": storefront_id, "tenant_id": tenant_id}
            )
            row = current.mappings().first()

            if not row:
                return None

            # Only enforce the 30-day rule if the slug is actually changing
            if row["slug"] != data.slug:
                if row["slug_updated_at"] is not None:
                    # Check if 30 days have passed
                    # Note: Using database-agnostic comparison or Python side
                    last_update = row["slug_updated_at"]
                    if datetime.now(timezone.utc) < last_update + timedelta(days=30):
                        days_remaining = (
                            30 - (datetime.now(timezone.utc) - last_update).days
                        )
                        raise ValueError(
                            f"Slug can only be changed once every 30 days. Please wait {days_remaining} more days."
                        )

        updates = []
        params = {"id": storefront_id, "tenant_id": tenant_id}

        if data.name is not None:
            updates.append("name = :name")
            params["name"] = data.name

        if data.slug is not None:
            updates.append("slug = :slug")
            # If the slug is actually different, update the cooldown timer
            updates.append("slug_updated_at = NOW()")
            params["slug"] = data.slug

        if data.domain is not None:
            if data.domain.strip():
                await enforce_tenant_feature(db, tenant_id, "custom_domains")
            updates.append("domain = :domain")
            params["domain"] = data.domain

        if data.status is not None:
            if data.status == "active":
                from src.storefronts.checklist import (
                    evaluate_and_reconcile_storefront_checklist,
                )

                checklist = await evaluate_and_reconcile_storefront_checklist(
                    db, storefront_id, verify_paystack=True, notify=False
                )
                if not checklist["ready_to_publish"]:
                    missing = (
                        checklist["critical_failures"]
                        + checklist["non_critical_failures"]
                    )
                    raise ValueError(
                        "Cannot publish storefront until the Go-Live checklist is complete: "
                        + " ".join(missing)
                    )
                updates.append("unpublish_scheduled_at = NULL")
                updates.append("unpublish_reason = NULL")
            updates.append("status = :status")
            params["status"] = data.status

        if any(
            val is not None and val.strip()
            for val in (
                data.meta_title,
                data.meta_description,
                data.og_image,
                data.favicon,
            )
        ):
            await enforce_tenant_feature(db, tenant_id, "custom_seo")

        if data.meta_title is not None:
            updates.append("meta_title = :meta_title")
            params["meta_title"] = data.meta_title

        if data.meta_description is not None:
            updates.append("meta_description = :meta_description")
            params["meta_description"] = data.meta_description

        if data.og_image is not None:
            updates.append("og_image = :og_image")
            params["og_image"] = data.og_image

        if data.favicon is not None:
            updates.append("favicon = :favicon")
            params["favicon"] = data.favicon

        query = text(f"""
            UPDATE storefronts
            SET {", ".join(updates)}, updated_at = NOW()
            WHERE id = :id AND tenant_id = :tenant_id
            RETURNING id, tenant_id, name, slug, domain, status, design_config,
                      meta_title, meta_description, og_image, favicon,
                      paystack_subaccount_code, unpublish_scheduled_at, unpublish_reason,
                      created_at, updated_at, slug_updated_at
        """)

        result = await db.execute(query, params)
        row = result.mappings().first()
        return dict(row) if row else None

    except AppError:
        raise
    except IntegrityError as e:
        if "storefronts_slug_key" in str(e):
            raise ValueError("Storefront slug already taken")
        elif "storefronts_tenant_id_name_key" in str(e):
            raise ValueError("Storefront name already taken")
        raise ValueError("Database constraint violation") from e
    except AppError:
        raise
    except ValueError:
        raise
    except Exception as e:
        await db.rollback()
        raise RuntimeError(f"Failed to update storefront: {str(e)}") from e


async def delete_storefront_service(
    db: AsyncSession, storefront_id: str, tenant_id: str
) -> bool:
    """
    Soft-delete a storefront (sets status = 'deleted').

    Args:
        db: Database session
        storefront_id: Storefront UUID
        tenant_id: Tenant scope

    Returns:
        True if storefront was marked deleted, False if not found
    """
    result = await db.execute(
        UPDATE_STOREFRONT_QUERY,
        {"id": storefront_id, "tenant_id": tenant_id},
    )

    row = result.scalar_one_or_none()
    return row is not None


async def save_design_config_service(
    db: AsyncSession, storefront_id: str, tenant_id: str, design_config: Dict[str, Any]
) -> bool:
    """
    Save the design configuration for a storefront.

    Args:
        db: Database session
        storefront_id: Storefront UUID
        tenant_id: Tenant scope (for security)
        design_config: The complete design JSON

    Returns:
        True if saved successfully

    Raises:
        ValueError: If storefront not found
    """
    pages = design_config.get("pages", []) if isinstance(design_config, dict) else []
    custom_page_count = sum(
        1 for p in pages if isinstance(p, dict) and p.get("kind") == "custom"
    )
    if custom_page_count > 1:
        await enforce_tenant_feature(db, tenant_id, "custom_pages")

    result = await db.execute(
        SAVE_DESIGN_CONFIG_QUERY,
        {
            "storefront_id": storefront_id,
            "tenant_id": tenant_id,
            "design_config": json.dumps(design_config),
        },
    )

    row = result.scalar_one_or_none()
    if not row:
        raise ValueError("Storefront not found")

    return True


async def get_design_config_service(
    db: AsyncSession, storefront_id: str, tenant_id: str
) -> Optional[Dict[str, Any]]:
    """
    Retrieve the design configuration for a storefront.

    Args:
        db: Database session
        storefront_id: Storefront UUID
        tenant_id: Tenant scope

    Returns:
        Design config dict or None
    """
    result = await db.execute(
        GET_DESIGN_CONFIG_QUERY,
        {"storefront_id": storefront_id, "tenant_id": tenant_id},
    )

    row = result.mappings().first()
    if row:
        return row.get("design_config")
    return None


GET_PUBLIC_SITEMAP_PRODUCTS_QUERY = text("""
    SELECT sp.product_id
    FROM storefront_products sp
    WHERE sp.storefront_id = :storefront_id
      AND sp.is_visible = TRUE
    ORDER BY sp.display_order ASC, sp.product_id ASC
    LIMIT 1000
""")


def build_storefront_sitemap_xml(
    store_base_url: str,
    design_config: Optional[Dict[str, Any]],
    product_ids: List[str],
) -> str:
    """Build an XML sitemap for an individual storefront."""
    base = store_base_url.rstrip("/")
    entries: List[tuple[str, str, str]] = [
        (f"{base}/", "daily", "1.0"),
        (f"{base}/products", "daily", "0.9"),
    ]
    seen = {f"{base}/", f"{base}/products"}

    pages = (
        design_config.get("pages", [])
        if isinstance(design_config, dict)
        else []
    )
    for page in pages:
        if not isinstance(page, dict):
            continue
        meta = page.get("meta") if isinstance(page.get("meta"), dict) else {}
        if meta.get("noIndex") is True:
            continue
        kind = page.get("kind")
        if kind in ("home", "products", "product_detail"):
            continue
        raw_slug = str(page.get("slug") or "").strip()
        if not raw_slug or raw_slug == "/":
            continue
        slug_path = raw_slug if raw_slug.startswith("/") else f"/{raw_slug}"
        url = f"{base}{slug_path}"
        if url not in seen:
            seen.add(url)
            entries.append((url, "weekly", "0.7"))

    for pid in product_ids:
        pid_str = str(pid).strip()
        if not pid_str:
            continue
        url = f"{base}/products/{pid_str}"
        if url not in seen:
            seen.add(url)
            entries.append((url, "weekly", "0.8"))

    url_nodes = "\n".join(
        f"  <url>\n"
        f"    <loc>{escape(loc)}</loc>\n"
        f"    <changefreq>{changefreq}</changefreq>\n"
        f"    <priority>{priority}</priority>\n"
        f"  </url>"
        for loc, changefreq, priority in entries
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{url_nodes}\n"
        "</urlset>\n"
    )


def build_storefront_robots_txt(sitemap_url: str) -> str:
    """Build a robots.txt payload for an individual storefront."""
    return (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /payment-callback\n"
        f"Sitemap: {sitemap_url}\n"
    )


async def get_storefront_seo_data_service(
    db: AsyncSession, storefront_slug: str
) -> Optional[Dict[str, Any]]:
    """Fetch active storefront metadata and visible product IDs for SEO endpoints."""
    res = await db.execute(GET_STOREFRONT_BY_SLUG_QUERY, {"slug": storefront_slug})
    storefront = res.mappings().first()
    if (
        not storefront
        or storefront.get("status") != "active"
        or storefront.get("deleted_at") is not None
    ):
        return None

    prod_res = await db.execute(
        GET_PUBLIC_SITEMAP_PRODUCTS_QUERY,
        {"storefront_id": storefront["id"]},
    )
    product_ids = [str(row["product_id"]) for row in prod_res.mappings().all()]
    return {
        "storefront": dict(storefront),
        "product_ids": product_ids,
    }
