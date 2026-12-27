"""Paystack NGN transaction fee calculation helpers.

Implements Paystack's official local NGN pricing:
- 1.5% + NGN 100 flat fee
- NGN 100 flat fee is waived for transactions under NGN 2,500
- Total fee is capped at NGN 2,000

When `pass_to_customer=True` (default), the processing fee is grossed up so
the merchant receives the exact `net_amount_ngn` and the shopper sees the exact
charge that appears on Paystack's checkout screen.
"""

import math
from typing import Any, Dict

PAYSTACK_NGN_RATE = 0.015
PAYSTACK_NGN_FLAT_FEE = 100.0
PAYSTACK_NGN_FLAT_WAIVER_THRESHOLD = 2500.0
PAYSTACK_NGN_FEE_CAP = 2000.0


def calculate_paystack_fee_ngn(
    net_amount_ngn: float,
    pass_to_customer: bool = True,
) -> Dict[str, Any]:
    """Return net_amount, processing_fee, total, and currency in NGN."""
    net = round(max(0.0, float(net_amount_ngn or 0.0)), 2)
    if net <= 0.0:
        return {
            "net_amount": 0.0,
            "processing_fee": 0.0,
            "total": 0.0,
            "currency": "NGN",
        }

    if not pass_to_customer:
        raw_fee = net * PAYSTACK_NGN_RATE + (
            0.0 if net < PAYSTACK_NGN_FLAT_WAIVER_THRESHOLD else PAYSTACK_NGN_FLAT_FEE
        )
        fee = round(min(raw_fee, PAYSTACK_NGN_FEE_CAP), 2)
        return {
            "net_amount": net,
            "processing_fee": fee,
            "total": net,
            "currency": "NGN",
        }

    no_flat_total = math.ceil((net / (1.0 - PAYSTACK_NGN_RATE)) * 100) / 100
    if no_flat_total < PAYSTACK_NGN_FLAT_WAIVER_THRESHOLD:
        total = round(no_flat_total, 2)
        fee = round(total - net, 2)
    else:
        with_flat_total = (
            math.ceil(((net + PAYSTACK_NGN_FLAT_FEE) / (1.0 - PAYSTACK_NGN_RATE)) * 100)
            / 100
        )
        candidate_fee = round(with_flat_total - net, 2)
        if candidate_fee >= PAYSTACK_NGN_FEE_CAP:
            fee = PAYSTACK_NGN_FEE_CAP
            total = round(net + PAYSTACK_NGN_FEE_CAP, 2)
        else:
            total = round(with_flat_total, 2)
            fee = candidate_fee

    return {
        "net_amount": net,
        "processing_fee": fee,
        "total": total,
        "currency": "NGN",
    }
