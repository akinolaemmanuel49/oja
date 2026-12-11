"""Unit and API contract tests for enterprise middleware, billing quotas, webhooks, and variants."""

import hashlib
import hmac
import unittest
from decimal import Decimal

from fastapi.testclient import TestClient

from src.core.exceptions import QuotaExceededError
from src.main import app
from src.payments.webhooks import verify_paystack_signature
from src.products.schemas import ProductCreate, ProductSimpleFields, VariantOptionInput
from src.subscriptions.service import check_quota_limit


class EnterpriseMiddlewareTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app, raise_server_exceptions=False)

    def test_health_includes_request_id_and_security_headers(self) -> None:
        resp = self.client.get("/health", headers={"X-Request-ID": "req-test-123"})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), {"status": "ok"})
        self.assertEqual(resp.headers.get("X-Request-ID"), "req-test-123")
        self.assertEqual(resp.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(resp.headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(
            resp.headers.get("Referrer-Policy"),
            "strict-origin-when-cross-origin",
        )


class SubscriptionQuotaTests(unittest.TestCase):
    def test_quota_allows_below_limit(self) -> None:
        check_quota_limit(
            plan_name="Starter",
            plan_code="free",
            resource="storefronts",
            used=0,
            limit=1,
        )

    def test_quota_blocks_at_limit_with_402(self) -> None:
        with self.assertRaises(QuotaExceededError) as ctx:
            check_quota_limit(
                plan_name="Starter",
                plan_code="free",
                resource="products",
                used=25,
                limit=25,
            )
        self.assertEqual(ctx.exception.status_code, 402)
        self.assertEqual(ctx.exception.code, "QUOTA_EXCEEDED")
        self.assertEqual(ctx.exception.details["resource"], "products")

    def test_quota_unlimited_allows_any_count(self) -> None:
        check_quota_limit(
            plan_name="Enterprise",
            plan_code="enterprise",
            resource="storefronts",
            used=9999,
            limit=-1,
        )


class PaystackWebhookSignatureTests(unittest.TestCase):
    def test_valid_hmac_sha512_signature(self) -> None:
        secret = "sk_test_secret_key"
        body = b'{"event":"charge.success","data":{"reference":"OJ-123"}}'
        sig = hmac.new(secret.encode("utf-8"), body, hashlib.sha512).hexdigest()
        self.assertTrue(verify_paystack_signature(body, sig, secret))

    def test_invalid_or_missing_signature_rejected(self) -> None:
        secret = "sk_test_secret_key"
        body = b'{"event":"charge.success"}'
        self.assertFalse(verify_paystack_signature(body, "bad-sig", secret))
        self.assertFalse(verify_paystack_signature(body, "", secret))
        self.assertFalse(verify_paystack_signature(body, "abc", "N/A"))


class ProductAndVariantSchemaTests(unittest.TestCase):
    def test_simple_product_valid(self) -> None:
        product = ProductCreate(
            name="Classic Tee",
            type="simple",
            simple=ProductSimpleFields(
                base_price=Decimal("4500.00"),
                sku="TEE-001",
                stock_quantity=12,
                re_order_level=2,
            ),
        )
        self.assertEqual(product.type, "simple")

    def test_variable_product_with_variant_options_valid(self) -> None:
        product = ProductCreate(
            name="Studio Hoodie",
            type="variable",
            variant_options=VariantOptionInput(
                options={"color": ["Black", "Cream"], "size": ["M", "L"]},
                price=Decimal("18000.00"),
                stock_quantity=5,
                sku_prefix="HOODIE",
            ),
        )
        self.assertIsNotNone(product.variant_options)

    def test_variable_product_cannot_include_simple_fields(self) -> None:
        with self.assertRaises(Exception):
            ProductCreate(
                name="Bad Hybrid",
                type="variable",
                simple=ProductSimpleFields(
                    base_price=Decimal("1000"),
                    sku="BAD-1",
                ),
            )


if __name__ == "__main__":
    unittest.main()
