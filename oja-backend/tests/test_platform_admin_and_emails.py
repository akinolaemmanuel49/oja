import unittest

from src.admin.auth import (
    _sign_token,
    _verify_token,
    hash_admin_password,
    verify_admin_password,
)
from src.core.email import (
    render_feature_status_email_html,
    render_transactional_email_html,
)
from src.payments.fees import calculate_paystack_fee_ngn
from src.subscriptions.entitlements import resolve_entitlements


class PlatformAdminAndEmailsTests(unittest.TestCase):
    def test_global_kill_switch_and_tenant_override_precedence(self) -> None:
        # Growth plan normally unlocks custom_seo
        base = resolve_entitlements("growth")
        self.assertTrue(base["custom_seo"])

        # Per-tenant override can unlock an enterprise feature on free plan
        with_override = resolve_entitlements(
            "free", overrides={"custom_seo": True}
        )
        self.assertTrue(with_override["custom_seo"])

        # Global kill-switch disables the feature even if plan + tenant override allow it
        with_kill_switch = resolve_entitlements(
            "enterprise",
            overrides={"custom_seo": True},
            global_flags={"custom_seo": False},
        )
        self.assertFalse(with_kill_switch["custom_seo"])

    def test_transactional_email_rendering_alignment_and_positioning(self) -> None:
        subject, html_body, plain = render_transactional_email_html(
            "order_confirmation",
            store_name="Vole Studio",
            order_number="OJ-261227-XYZ123",
            total="NGN 24,500",
            items=[
                {
                    "product_name": "Heavyweight Tee",
                    "variant_label": "Size: L",
                    "quantity": 1,
                    "subtotal": "NGN 24,500",
                }
            ],
            template_row={
                "header_json": {"brandName": "Vole Studio", "align": "center"},
                "footer_json": {"companyName": "Vole Studio Ltd"},
                "transactional_json": {
                    "order_confirmation": {
                        "heading": "Confirmed for {{store_name}}!",
                        "headingAlign": "center",
                        "ctaAlign": "right",
                        "showCtaButton": True,
                        "ctaLabel": "Track Package",
                        "ctaUrl": "https://vole.oja.ng/orders",
                        "sectionOrder": [
                            "cta",
                            "heading",
                            "intro",
                            "summary",
                            "note",
                            "outro",
                        ],
                    }
                },
            },
        )
        self.assertIn("OJ-261227-XYZ123", subject)
        self.assertIn("Confirmed for Vole Studio!", html_body)
        self.assertIn("text-align:center", html_body)
        self.assertIn("text-align:right", html_body)
        self.assertIn("Track Package", html_body)
        self.assertIn("Heavyweight Tee", html_body)
        self.assertIn("OJ-261227-XYZ123", plain)
        # cta was placed before heading in sectionOrder
        self.assertLess(
            html_body.index("Track Package"),
            html_body.index("Confirmed for Vole Studio!"),
        )

    def test_admin_password_hash_and_session_token(self) -> None:
        pw_hash = hash_admin_password("password")
        self.assertTrue(verify_admin_password("password", pw_hash))
        self.assertFalse(verify_admin_password("wrong", pw_hash))

        token = _sign_token(
            {"admin_id": "00000000-0000-0000-0000-000000000001", "exp": 9999999999}
        )
        claims = _verify_token(token)
        self.assertIsNotNone(claims)
        self.assertEqual(claims["admin_id"], "00000000-0000-0000-0000-000000000001")
        self.assertIsNone(_verify_token(token + "tampered"))

    def test_paystack_subaccounts_unlocked_on_free_plan(self) -> None:
        free_entitlements = resolve_entitlements("free")
        self.assertTrue(free_entitlements["paystack_subaccounts"])
        self.assertFalse(free_entitlements["custom_domains"])

    def test_feature_status_email_html_disabled_and_restored(self) -> None:
        subj_off, html_off, plain_off = render_feature_status_email_html(
            "Coupon Codes", False, recipient_name="Jane"
        )
        self.assertIn("temporarily unavailable", subj_off)
        self.assertIn("TEMPORARILY PAUSED", html_off)
        self.assertIn("Coupon Codes", plain_off)
        self.assertIn("Hi Jane,", plain_off)

        subj_on, html_on, plain_on = render_feature_status_email_html(
            "Coupon Codes", True
        )
        self.assertIn("back online", subj_on)
        self.assertIn("RESTORED", html_on)
        self.assertIn("Coupon Codes", plain_on)

    def test_paystack_fee_calculation_ngn(self) -> None:
        zero = calculate_paystack_fee_ngn(0)
        self.assertEqual(zero["processing_fee"], 0.0)
        self.assertEqual(zero["total"], 0.0)

        # Under NGN 2,500: NGN 100 flat fee is waived (only 1.5%)
        small = calculate_paystack_fee_ngn(1000)
        self.assertEqual(small["net_amount"], 1000.0)
        self.assertGreater(small["processing_fee"], 0.0)
        self.assertLess(small["processing_fee"], 100.0)
        self.assertEqual(small["total"], round(1000.0 + small["processing_fee"], 2))

        # Mid-range: includes 1.5% + NGN 100 flat fee
        mid = calculate_paystack_fee_ngn(10000)
        self.assertEqual(mid["net_amount"], 10000.0)
        self.assertGreater(mid["processing_fee"], 200.0)
        self.assertEqual(mid["total"], round(10000.0 + mid["processing_fee"], 2))

        # High value: fee capped at NGN 2,000
        high = calculate_paystack_fee_ngn(200000)
        self.assertEqual(high["processing_fee"], 2000.0)
        self.assertEqual(high["total"], 202000.0)


if __name__ == "__main__":
    unittest.main()
