export interface PaystackFeeQuote {
  netAmount: number;
  processingFee: number;
  total: number;
  currency: "NGN";
}

const PAYSTACK_NGN_RATE = 0.015;
const PAYSTACK_NGN_FLAT_FEE = 100;
const PAYSTACK_NGN_FLAT_WAIVER_THRESHOLD = 2500;
const PAYSTACK_NGN_FEE_CAP = 2000;

/**
 * Mirrors `oja-backend/src/payments/fees.py` so the storefront cart
 * shows the exact NGN total passed to Paystack at checkout.
 */
export function calculatePaystackFeeNGN(netAmountNGN: number): PaystackFeeQuote {
  const net = Math.round(Math.max(0, Number(netAmountNGN) || 0) * 100) / 100;
  if (net <= 0) {
    return { netAmount: 0, processingFee: 0, total: 0, currency: "NGN" };
  }

  const noFlatTotal = Math.ceil((net / (1 - PAYSTACK_NGN_RATE)) * 100) / 100;
  let total: number;
  let processingFee: number;

  if (noFlatTotal < PAYSTACK_NGN_FLAT_WAIVER_THRESHOLD) {
    total = Math.round(noFlatTotal * 100) / 100;
    processingFee = Math.round((total - net) * 100) / 100;
  } else {
    const withFlatTotal =
      Math.ceil(((net + PAYSTACK_NGN_FLAT_FEE) / (1 - PAYSTACK_NGN_RATE)) * 100) /
      100;
    const candidateFee = Math.round((withFlatTotal - net) * 100) / 100;
    if (candidateFee >= PAYSTACK_NGN_FEE_CAP) {
      processingFee = PAYSTACK_NGN_FEE_CAP;
      total = Math.round((net + PAYSTACK_NGN_FEE_CAP) * 100) / 100;
    } else {
      total = Math.round(withFlatTotal * 100) / 100;
      processingFee = candidateFee;
    }
  }

  return {
    netAmount: net,
    processingFee,
    total,
    currency: "NGN",
  };
}
