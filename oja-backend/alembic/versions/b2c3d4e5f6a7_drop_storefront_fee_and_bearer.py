"""drop storefront-level fee and bearer settings

Platform deductions are decided admin-side by plan/promo, not by the store.
These two columns are removed; settlement subaccount fields stay.

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-09-19 11:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, Sequence[str], None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Remove store-owned fee and bearer settings."""
    op.drop_column("storefronts", "paystack_fee_kobo")
    op.drop_column("storefronts", "paystack_bearer")


def downgrade() -> None:
    """Restore store-owned fee and bearer settings."""
    op.add_column(
        "storefronts", sa.Column("paystack_fee_kobo", sa.Integer(), nullable=True)
    )
    op.execute("""
        ALTER TABLE storefronts
        ADD COLUMN paystack_bearer TEXT NOT NULL DEFAULT 'subaccount'
        CHECK (paystack_bearer IN ('account', 'subaccount'));
    """)