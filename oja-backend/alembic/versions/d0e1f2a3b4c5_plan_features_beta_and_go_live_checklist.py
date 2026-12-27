"""plan features, beta rollouts, tenant alert emails, and storefront go-live checklist

Revision ID: d0e1f2a3b4c5
Revises: c9d0e1f2a3b4
Create Date: 2026-12-27 08:50:00.000000

"""

from typing import Sequence, Union

from alembic import op


revision: str = "d0e1f2a3b4c5"
down_revision: Union[str, Sequence[str], None] = "c9d0e1f2a3b4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE subscription_plans
            ADD COLUMN IF NOT EXISTS entitlement_codes JSONB;
        """
    )

    op.execute(
        """
        UPDATE subscription_plans
        SET entitlement_codes = '["paystack_subaccounts"]'::jsonb
        WHERE code = 'free' AND entitlement_codes IS NULL;

        UPDATE subscription_plans
        SET entitlement_codes = '["paystack_subaccounts", "custom_seo", "promotions_coupons", "promotions_referrals", "commerce_analytics", "mailing_list", "custom_pages"]'::jsonb
        WHERE code = 'growth' AND entitlement_codes IS NULL;

        UPDATE subscription_plans
        SET entitlement_codes = '["paystack_subaccounts", "custom_seo", "promotions_coupons", "promotions_referrals", "commerce_analytics", "mailing_list", "custom_pages", "custom_domains"]'::jsonb
        WHERE code = 'enterprise' AND entitlement_codes IS NULL;
        """
    )

    op.execute(
        """
        ALTER TABLE platform_feature_flags
            ADD COLUMN IF NOT EXISTS is_beta BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS beta_plan_code VARCHAR(32),
            ADD COLUMN IF NOT EXISTS beta_tenant_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
        """
    )

    op.execute(
        """
        ALTER TABLE tenants
            ADD COLUMN IF NOT EXISTS notification_emails JSONB NOT NULL DEFAULT '[]'::jsonb;
        """
    )

    op.execute(
        """
        ALTER TABLE storefronts
            ADD COLUMN IF NOT EXISTS unpublish_scheduled_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS unpublish_reason TEXT,
            ADD COLUMN IF NOT EXISTS paystack_subaccount_active BOOLEAN NOT NULL DEFAULT TRUE;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE storefronts
            DROP COLUMN IF EXISTS paystack_subaccount_active,
            DROP COLUMN IF EXISTS unpublish_reason,
            DROP COLUMN IF EXISTS unpublish_scheduled_at;
        ALTER TABLE tenants
            DROP COLUMN IF EXISTS notification_emails;
        ALTER TABLE platform_feature_flags
            DROP COLUMN IF EXISTS beta_tenant_ids,
            DROP COLUMN IF EXISTS beta_plan_code,
            DROP COLUMN IF EXISTS is_beta;
        ALTER TABLE subscription_plans
            DROP COLUMN IF EXISTS entitlement_codes;
        """
    )
