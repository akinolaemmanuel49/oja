"""platform admin, feature overrides, transactional emails, and cross-store order linking

Revision ID: c9d0e1f2a3b4
Revises: b8c9d0e1f2a3
Create Date: 2026-12-27 07:30:00.000000

"""

from typing import Sequence, Union

import bcrypt
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "c9d0e1f2a3b4"
down_revision: Union[str, Sequence[str], None] = "b8c9d0e1f2a3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS platform_admins (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            full_name VARCHAR(150) NOT NULL DEFAULT 'Platform Admin',
            role VARCHAR(30) NOT NULL DEFAULT 'superadmin',
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            last_login_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS platform_feature_flags (
            feature_code VARCHAR(64) PRIMARY KEY,
            is_globally_enabled BOOLEAN NOT NULL DEFAULT TRUE,
            updated_by UUID,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS tenant_feature_overrides (
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            feature_code VARCHAR(64) NOT NULL,
            is_enabled BOOLEAN NOT NULL,
            updated_by UUID,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (tenant_id, feature_code)
        );
        """
    )

    op.execute(
        """
        ALTER TABLE tenants
            ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE email_templates
            ADD COLUMN IF NOT EXISTS transactional_json JSONB NOT NULL DEFAULT '{}'::jsonb;
        ALTER TABLE orders
            ADD COLUMN IF NOT EXISTS platform_customer_id UUID REFERENCES platform_customers(id) ON DELETE SET NULL;
        CREATE INDEX IF NOT EXISTS ix_orders_lower_customer_email
            ON orders (lower(customer_email));
        CREATE INDEX IF NOT EXISTS ix_orders_platform_customer_id
            ON orders (platform_customer_id);
        """
    )

    # Backfill platform_customer_id on historical guest/authenticated orders matching platform_customers by email
    op.execute(
        """
        UPDATE orders o
        SET platform_customer_id = pc.id
        FROM platform_customers pc
        WHERE o.platform_customer_id IS NULL
          AND o.customer_email IS NOT NULL
          AND lower(o.customer_email) = lower(pc.email);
        """
    )

    # Seed default platform admin account
    default_hash = bcrypt.hashpw(b"password", bcrypt.gensalt()).decode("utf-8")
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            INSERT INTO platform_admins (email, password_hash, full_name, role, is_active)
            VALUES (:email, :password_hash, 'Oja Platform Admin', 'superadmin', TRUE)
            ON CONFLICT (email) DO NOTHING
            """
        ),
        {"email": "biteatertest@gmail.com", "password_hash": default_hash},
    )


def downgrade() -> None:
    op.execute(
        """
        DROP INDEX IF EXISTS ix_orders_platform_customer_id;
        DROP INDEX IF EXISTS ix_orders_lower_customer_email;
        ALTER TABLE orders DROP COLUMN IF EXISTS platform_customer_id;
        ALTER TABLE email_templates DROP COLUMN IF EXISTS transactional_json;
        ALTER TABLE tenants DROP COLUMN IF EXISTS is_suspended;
        DROP TABLE IF EXISTS tenant_feature_overrides;
        DROP TABLE IF EXISTS platform_feature_flags;
        DROP TABLE IF EXISTS platform_admins;
        """
    )
