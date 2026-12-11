"""add subscription plans, tenant subscriptions, and payment webhook events

Revision ID: e4f5a6b7c8d9
Revises: d3e4f5a6b7c8
Create Date: 2026-12-11 23:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "e4f5a6b7c8d9"
down_revision: Union[str, Sequence[str], None] = "d3e4f5a6b7c8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create subscription_plans, tenant_subscriptions, and payment_webhook_events."""
    op.create_table(
        "subscription_plans",
        sa.Column("code", sa.Text(), primary_key=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("price_monthly_kobo", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("price_yearly_kobo", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("currency", sa.Text(), nullable=False, server_default=sa.text("'NGN'")),
        sa.Column("paystack_plan_code_monthly", sa.Text(), nullable=True),
        sa.Column("paystack_plan_code_yearly", sa.Text(), nullable=True),
        sa.Column("max_storefronts", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("max_products", sa.Integer(), nullable=False, server_default="25"),
        sa.Column("max_team_members", sa.Integer(), nullable=False, server_default="2"),
        sa.Column("platform_fee_bps", sa.Integer(), nullable=False, server_default="250"),
        sa.Column(
            "features",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
    )

    op.execute("""
        INSERT INTO subscription_plans (
            code, name, description,
            price_monthly_kobo, price_yearly_kobo, currency,
            max_storefronts, max_products, max_team_members, platform_fee_bps,
            features, is_active
        )
        VALUES
            (
                'free',
                'Starter',
                'Launch your first storefront with core commerce essentials.',
                0,
                0,
                'NGN',
                1,
                25,
                2,
                250,
                '["1 active storefront", "Up to 25 products", "Up to 2 team members", "Visual storefront designer", "Paystack checkout (2.5% platform fee)"]'::jsonb,
                true
            ),
            (
                'growth',
                'Growth',
                'Scale multi-storefront operations with lower transaction fees.',
                1500000,
                14400000,
                'NGN',
                5,
                500,
                10,
                150,
                '["Up to 5 storefronts", "Up to 500 products", "Up to 10 team members", "Custom SEO & theme presets", "Paystack checkout (1.5% platform fee)"]'::jsonb,
                true
            ),
            (
                'enterprise',
                'Enterprise',
                'Unlimited scale, priority settlement, and minimal platform fees.',
                5500000,
                52800000,
                'NGN',
                -1,
                -1,
                -1,
                50,
                '["Unlimited storefronts", "Unlimited products", "Unlimited team members", "Dedicated Paystack subaccounts", "Paystack checkout (0.5% platform fee)", "Priority support"]'::jsonb,
                true
            )
        ON CONFLICT (code) DO NOTHING;
    """)

    op.create_table(
        "tenant_subscriptions",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "tenant_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tenants.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column(
            "plan_code",
            sa.Text(),
            sa.ForeignKey("subscription_plans.code"),
            nullable=False,
            server_default=sa.text("'free'"),
        ),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'active'")),
        sa.Column(
            "billing_interval",
            sa.Text(),
            nullable=False,
            server_default=sa.text("'monthly'"),
        ),
        sa.Column("paystack_customer_code", sa.Text(), nullable=True),
        sa.Column("paystack_subscription_code", sa.Text(), nullable=True),
        sa.Column("paystack_email_token", sa.Text(), nullable=True),
        sa.Column("last_payment_reference", sa.Text(), nullable=True),
        sa.Column("current_period_start", sa.DateTime(timezone=True), nullable=True),
        sa.Column("current_period_end", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "cancel_at_period_end",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
        sa.CheckConstraint(
            "status IN ('active', 'trialing', 'past_due', 'canceled')",
            name="tenant_subscriptions_status_check",
        ),
        sa.CheckConstraint(
            "billing_interval IN ('monthly', 'yearly')",
            name="tenant_subscriptions_interval_check",
        ),
    )

    op.execute("""
        INSERT INTO tenant_subscriptions (tenant_id, plan_code, status, billing_interval)
        SELECT id, 'free', 'active', 'monthly'
        FROM tenants
        ON CONFLICT (tenant_id) DO NOTHING;
    """)

    op.create_table(
        "payment_webhook_events",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("provider", sa.Text(), nullable=False, server_default=sa.text("'paystack'")),
        sa.Column("event_id", sa.Text(), nullable=False, unique=True),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column(
            "payload",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'processed'")),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column(
            "processed_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
    )

    op.execute("""
        INSERT INTO permissions (code, name, resource, action, description)
        VALUES
            ('billing:read', 'View Billing', 'billing', 'read', 'View tenant subscription plan and usage'),
            ('billing:manage', 'Manage Billing', 'billing', 'manage', 'Upgrade, downgrade, or cancel tenant subscription'),
            ('billing:*', 'Billing Administration', 'billing', '*', 'Full billing administration')
        ON CONFLICT (code) DO NOTHING;
    """)

    op.execute("ALTER TABLE tenant_subscriptions ENABLE ROW LEVEL SECURITY;")
    op.execute("""
        CREATE POLICY tenant_isolation_tenant_subscriptions ON tenant_subscriptions
        FOR ALL
        USING (
            current_setting('app.current_tenant_id', true) IS NULL
            OR current_setting('app.current_tenant_id', true) = ''
            OR tenant_id = current_setting('app.current_tenant_id', true)::UUID
        )
        WITH CHECK (
            current_setting('app.current_tenant_id', true) IS NULL
            OR current_setting('app.current_tenant_id', true) = ''
            OR tenant_id = current_setting('app.current_tenant_id', true)::UUID
        );
    """)


def downgrade() -> None:
    """Drop subscription and webhook tables and remove billing permissions."""
    op.execute(
        "DROP POLICY IF EXISTS tenant_isolation_tenant_subscriptions ON tenant_subscriptions;"
    )
    op.execute(
        "ALTER TABLE tenant_subscriptions DISABLE ROW LEVEL SECURITY;"
    )
    op.execute("""
        DELETE FROM permissions
        WHERE code IN ('billing:read', 'billing:manage', 'billing:*');
    """)
    op.drop_table("payment_webhook_events")
    op.drop_table("tenant_subscriptions")
    op.drop_table("subscription_plans")
