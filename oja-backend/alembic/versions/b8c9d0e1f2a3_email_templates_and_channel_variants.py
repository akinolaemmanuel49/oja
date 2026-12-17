"""email templates and multi-platform channel variants

Revision ID: b8c9d0e1f2a3
Revises: a7b8c9d0e1f2
Create Date: 2026-12-17 13:20:00.000000

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "b8c9d0e1f2a3"
down_revision: Union[str, Sequence[str], None] = "a7b8c9d0e1f2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS email_templates (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID REFERENCES storefronts(id) ON DELETE CASCADE,
            name VARCHAR(120) NOT NULL DEFAULT 'Default Email Template',
            header_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            footer_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            theme_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS uq_email_templates_tenant_storefront
            ON email_templates (
                tenant_id,
                COALESCE(storefront_id, '00000000-0000-0000-0000-000000000000'::uuid)
            );
        """
    )

    op.execute(
        """
        ALTER TABLE channel_campaigns ADD COLUMN IF NOT EXISTS html_body TEXT;
        ALTER TABLE channel_campaigns ADD COLUMN IF NOT EXISTS design_json JSONB;
        ALTER TABLE channel_campaigns
            ADD COLUMN IF NOT EXISTS channel_payloads JSONB NOT NULL DEFAULT '{}'::jsonb;
        ALTER TABLE channel_campaigns ADD COLUMN IF NOT EXISTS recipient_emails JSONB;
        ALTER TABLE channel_campaigns
            ADD COLUMN IF NOT EXISTS dispatch_results JSONB NOT NULL DEFAULT '{}'::jsonb;
        ALTER TABLE storefront_channels
            ADD COLUMN IF NOT EXISTS credentials_json JSONB NOT NULL DEFAULT '{}'::jsonb;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        ALTER TABLE storefront_channels DROP COLUMN IF EXISTS credentials_json;
        ALTER TABLE channel_campaigns DROP COLUMN IF EXISTS dispatch_results;
        ALTER TABLE channel_campaigns DROP COLUMN IF EXISTS recipient_emails;
        ALTER TABLE channel_campaigns DROP COLUMN IF EXISTS channel_payloads;
        ALTER TABLE channel_campaigns DROP COLUMN IF EXISTS design_json;
        ALTER TABLE channel_campaigns DROP COLUMN IF EXISTS html_body;
        DROP TABLE IF EXISTS email_templates;
        """
    )
