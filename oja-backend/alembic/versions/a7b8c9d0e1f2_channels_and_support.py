"""channels and support ticketing

Revision ID: a7b8c9d0e1f2
Revises: f6a7b8c9d0e1
Create Date: 2026-12-17 12:50:00.000000

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "a7b8c9d0e1f2"
down_revision: Union[str, Sequence[str], None] = "f6a7b8c9d0e1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS storefront_channels (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID NOT NULL REFERENCES storefronts(id) ON DELETE CASCADE,
            channel_type VARCHAR(30) NOT NULL,
            label VARCHAR(100),
            handle_or_url VARCHAR(255) NOT NULL,
            is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
            show_on_storefront BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_storefront_channels_type UNIQUE (storefront_id, channel_type)
        );
        CREATE INDEX IF NOT EXISTS ix_storefront_channels_tenant
            ON storefront_channels (tenant_id, storefront_id);
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS channel_campaigns (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID REFERENCES storefronts(id) ON DELETE SET NULL,
            title VARCHAR(180) NOT NULL,
            subject VARCHAR(255),
            body TEXT NOT NULL,
            category VARCHAR(40) NOT NULL DEFAULT 'promotion',
            channels JSONB NOT NULL DEFAULT '["email"]'::jsonb,
            cta_label VARCHAR(80),
            cta_url VARCHAR(500),
            status VARCHAR(20) NOT NULL DEFAULT 'draft',
            email_recipients_count INT NOT NULL DEFAULT 0,
            sent_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS ix_channel_campaigns_tenant
            ON channel_campaigns (tenant_id, created_at DESC);
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS support_tickets (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
            storefront_id UUID REFERENCES storefronts(id) ON DELETE SET NULL,
            scope VARCHAR(20) NOT NULL DEFAULT 'storefront',
            ticket_number VARCHAR(32) NOT NULL UNIQUE,
            customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
            customer_email VARCHAR(255) NOT NULL,
            customer_name VARCHAR(150),
            order_number VARCHAR(64),
            category VARCHAR(30) NOT NULL DEFAULT 'general',
            subject VARCHAR(255) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'open',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS ix_support_tickets_tenant_status
            ON support_tickets (tenant_id, status, updated_at DESC);
        CREATE INDEX IF NOT EXISTS ix_support_tickets_storefront_email
            ON support_tickets (storefront_id, lower(customer_email), created_at DESC);
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS support_messages (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
            sender_type VARCHAR(20) NOT NULL,
            sender_name VARCHAR(150),
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS ix_support_messages_ticket
            ON support_messages (ticket_id, created_at ASC);
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS support_messages;")
    op.execute("DROP TABLE IF EXISTS support_tickets;")
    op.execute("DROP TABLE IF EXISTS channel_campaigns;")
    op.execute("DROP TABLE IF EXISTS storefront_channels;")
