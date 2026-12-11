export type StorefrontPaymentConfig = {
  storefront_id: string;
  business_name: string;
  configured: boolean;
  paystack_available: boolean;
  subaccount_code?: string | null;
  domain?: string | null;
  bank_code?: string | null;
  account_number_masked?: string | null;
  account_name?: string | null;
};

export type PaystackBank = {
  code: string;
  name: string;
};