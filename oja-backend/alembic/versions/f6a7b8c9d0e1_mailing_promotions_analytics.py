"""mailing list, promotions, referrals, and analytics events

Revision ID: f6a7b8c9d0e1
Revises: e4f5a6b7c8d9
Create Date: 2026-12-16 15:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "f6a7b8c9d0e1"
down_revision: Union[str, Sequence[str], None] = "e4f5a6b7c8d9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS mailing_list_subscribers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID NOT NULL REFERENCES storefronts(id) ON DELETE CASCADE,
            email VARCHAR(255) NOT NULL,
            first_name VARCHAR(100),
            last_name VARCHAR(100),
            source VARCHAR(50) NOT NULL DEFAULT 'form',
            status VARCHAR(20) NOT NULL DEFAULT 'subscribed',
            subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            unsubscribed_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_mailing_subscriber_store_email UNIQUE (storefront_id, email)
        );
        CREATE INDEX IF NOT EXISTS idx_mailing_subscribers_tenant ON mailing_list_subscribers(tenant_id);
        CREATE INDEX IF NOT EXISTS idx_mailing_subscribers_storefront ON mailing_list_subscribers(storefront_id);
        CREATE INDEX IF NOT EXISTS idx_mailing_subscribers_status ON mailing_list_subscribers(status);

        CREATE TABLE IF NOT EXISTS coupons (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID REFERENCES storefronts(id) ON DELETE CASCADE,
            code VARCHAR(50) NOT NULL,
            name VARCHAR(150),
            description TEXT,
            discount_type VARCHAR(20) NOT NULL, -- percentage|fixed
            discount_value NUMERIC(12,2) NOT NULL,
            currency VARCHAR(3) NOT NULL DEFAULT 'NGN',
            min_order_amount NUMERIC(12,2),
            max_discount_amount NUMERIC(12,2),
            max_redemptions INTEGER,
            max_redemptions_per_customer INTEGER,
            redeemed_count INTEGER NOT NULL DEFAULT 0,
            starts_at TIMESTAMPTZ,
            ends_at TIMESTAMPTZ,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_coupon_tenant_code UNIQUE (tenant_id, code)
        );
        CREATE INDEX IF NOT EXISTS idx_coupons_tenant ON coupons(tenant_id);
        CREATE INDEX IF NOT EXISTS idx_coupons_storefront ON coupons(storefront_id);
        CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);

        CREATE TABLE IF NOT EXISTS coupon_redemptions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            coupon_id UUID NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
            order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
            customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
            customer_email VARCHAR(255),
            discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);
        CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_order ON coupon_redemptions(order_id);

        CREATE TABLE IF NOT EXISTS referral_codes (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID REFERENCES storefronts(id) ON DELETE CASCADE,
            code VARCHAR(50) NOT NULL,
            owner_customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
            owner_email VARCHAR(255),
            reward_type VARCHAR(20) NOT NULL DEFAULT 'percentage', -- percentage|fixed
            reward_value NUMERIC(12,2) NOT NULL DEFAULT 0,
            referee_discount_type VARCHAR(20),
            referee_discount_value NUMERIC(12,2),
            max_redemptions INTEGER,
            redeemed_count INTEGER NOT NULL DEFAULT 0,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_referral_tenant_code UNIQUE (tenant_id, code)
        );
        CREATE INDEX IF NOT EXISTS idx_referral_codes_tenant ON referral_codes(tenant_id);
        CREATE INDEX IF NOT EXISTS idx_referral_codes_storefront ON referral_codes(storefront_id);

        CREATE TABLE IF NOT EXISTS referral_redemptions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            referral_code_id UUID NOT NULL REFERENCES referral_codes(id) ON DELETE CASCADE,
            order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
            referee_customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
            referee_email VARCHAR(255),
            discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
            reward_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
            status VARCHAR(20) NOT NULL DEFAULT 'completed',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_referral_redemptions_code ON referral_redemptions(referral_code_id);

        -- order-level promotion snapshot
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_code VARCHAR(50);
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_type VARCHAR(30);
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS referral_code VARCHAR(50);

        -- analytics events for product views / cart / purchase / storefront behavior
        CREATE TABLE IF NOT EXISTS analytics_events (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID REFERENCES storefronts(id) ON DELETE CASCADE,
            customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
            session_id VARCHAR(100),
            event_type VARCHAR(50) NOT NULL, -- product_view|add_to_cart|purchase|page_view
            product_id UUID REFERENCES products(id) ON DELETE SET NULL,
            order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
            metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_analytics_events_storefront ON analytics_events(storefront_id);
        CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(event_type);
        CREATE INDEX IF NOT EXISTS idx_analytics_events_product ON analytics_events(product_id);
        CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events(created_at);
        CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id);

        -- permissions for new modules
        INSERT INTO permissions (code, name, resource, action, description)
        VALUES
            ('marketing:read', 'View Marketing', 'marketing', 'read', 'View mailing list and marketing data'),
            ('marketing:write', 'Manage Marketing', 'marketing', 'write', 'Manage mailing list and marketing data'),
            ('promotions:read', 'View Promotions', 'promotions', 'read', 'View coupons and referrals'),
            ('promotions:write', 'Manage Promotions', 'promotions', 'write', 'Manage coupons and referrals'),
            ('analytics:read', 'View Analytics', 'analytics', 'read', 'View analytics')
        ON CONFLICT (code) DO NOTHING;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DROP TABLE IF EXISTS analytics_events;
        DROP TABLE IF EXISTS referral_redemptions;
        DROP TABLE IF EXISTS referral_codes;
        DROP TABLE IF EXISTS coupon_redemptions;
        DROP TABLE IF EXISTS coupons;
        DROP TABLE IF EXISTS mailing_list_subscribers;
        ALTER TABLE orders DROP COLUMN IF EXISTS referral_code;
        ALTER TABLE orders DROP COLUMN IF EXISTS discount_type;
        ALTER TABLE orders DROP COLUMN IF EXISTS discount_code;
        ALTER TABLE orders DROP COLUMN IF EXISTS discount_amount;
        """
    )
