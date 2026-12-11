"""add order payment domain (test/live stamp)

Adopts revision d3e4f5a6b7c8 from the branch the running API image was built
from. The column already exists in the current database (stamped at this
revision); the file makes the revision resolvable and reproducible on fresh
databases.

Revision ID: d3e4f5a6b7c8
Revises: b2c3d4e5f6a7
Create Date: 2026-09-19 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d3e4f5a6b7c8"
down_revision: Union[str, Sequence[str], None] = "b2c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Stamp each order with the Paystack domain it was paid through."""
    op.add_column(
        "orders",
        sa.Column(
            "payment_domain",
            sa.Text(),
            server_default=sa.text("'test'"),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "orders_payment_domain_check",
        "orders",
        "payment_domain IN ('test', 'live')",
    )


def downgrade() -> None:
    """Remove the payment domain stamp."""
    op.drop_constraint(
        "orders_payment_domain_check", "orders", type_="check"
    )
    op.drop_column("orders", "payment_domain")