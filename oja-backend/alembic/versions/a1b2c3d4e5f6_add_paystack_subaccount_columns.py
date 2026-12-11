"""add paystack subaccount columns to storefronts

Revision ID: a1b2c3d4e5f6
Revises: 9c0d1e2f3a4b
Create Date: 2026-09-19 10:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "9c0d1e2f3a4b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add per-storefront Paystack settlement configuration."""
    op.add_column(
        "storefronts", sa.Column("paystack_subaccount_code", sa.Text(), nullable=True)
    )
    op.add_column(
        "storefronts",
        sa.Column("paystack_settlement_bank_code", sa.Text(), nullable=True),
    )
    op.add_column(
        "storefronts",
        sa.Column(
            "paystack_settlement_account_number", sa.Text(), nullable=True
        ),
    )
    op.add_column(
        "storefronts",
        sa.Column("paystack_settlement_account_name", sa.Text(), nullable=True),
    )
    op.add_column(
        "storefronts", sa.Column("paystack_fee_kobo", sa.Integer(), nullable=True)
    )
    op.execute("""
        ALTER TABLE storefronts
        ADD COLUMN paystack_bearer TEXT NOT NULL DEFAULT 'subaccount'
        CHECK (paystack_bearer IN ('account', 'subaccount'));
    """)


def downgrade() -> None:
    """Drop per-storefront Paystack settlement configuration."""
    op.drop_column("storefronts", "paystack_bearer")
    op.drop_column("storefronts", "paystack_fee_kobo")
    op.drop_column("storefronts", "paystack_settlement_account_name")
    op.drop_column("storefronts", "paystack_settlement_account_number")
    op.drop_column("storefronts", "paystack_settlement_bank_code")
    op.drop_column("storefronts", "paystack_subaccount_code")