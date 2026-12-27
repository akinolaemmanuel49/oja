import unittest

from src.admin.auth import (
    _sign_token,
    _verify_token,
    hash_admin_password,
    verify_admin_password,
)
from src.core.email import (
    render_feature_access_change_email_html,
    render_feature_status_email_html,
    render_storefront_checklist_email_html,
    render_transactional_email_html,
)
from src.payments.fees import calculate_paystack_fee_ngn
from src.storefronts.checklist import evaluate_checklist_items
from src.storefronts.service import apply_plan_entitlements_to_public_storefront
from src.subscriptions.entitlements import resolve_entitlements
from src.subscriptions.service import evaluate_plan_change_conflicts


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

    def test_dynamic_plan_features_and_beta_rollout_rules(self) -> None:
        # Dynamic plan_feature_codes overrides static min_plan
        custom_free = resolve_entitlements(
            "free", plan_feature_codes=["paystack_subaccounts", "custom_seo"]
        )
        self.assertTrue(custom_free["custom_seo"])
        self.assertFalse(custom_free["commerce_analytics"])

        beta_cfg = {
            "commerce_analytics": {
                "is_beta": True,
                "beta_plan_code": "growth",
                "beta_tenant_ids": ["tenant-qualifies", "tenant-on-free"],
            }
        }
        # Enrolled & qualifying plan -> enabled
        self.assertTrue(
            resolve_entitlements(
                "growth", beta_flags=beta_cfg, tenant_id="tenant-qualifies"
            )["commerce_analytics"]
        )
        # Enrolled but plan does not qualify -> denied
        self.assertFalse(
            resolve_entitlements(
                "free", beta_flags=beta_cfg, tenant_id="tenant-on-free"
            )["commerce_analytics"]
        )
        # Qualifying plan but not enrolled -> denied
        self.assertFalse(
            resolve_entitlements(
                "enterprise", beta_flags=beta_cfg, tenant_id="tenant-other"
            )["commerce_analytics"]
        )
        # Global kill-switch overrides beta
        self.assertFalse(
            resolve_entitlements(
                "growth",
                beta_flags=beta_cfg,
                global_flags={"commerce_analytics": False},
                tenant_id="tenant-qualifies",
            )["commerce_analytics"]
        )

    def test_feature_access_change_and_checklist_emails(self) -> None:
        subj, html, plain = render_feature_access_change_email_html(
            title="Plan update: Growth",
            added_features=["Custom Domains"],
            removed_features=["Mailing List"],
            summary="Your Growth plan features changed.",
        )
        self.assertIn("Plan update: Growth", subj)
        self.assertIn("Custom Domains", html)
        self.assertIn("Mailing List", plain)

        c_subj, c_html, _ = render_storefront_checklist_email_html(
            storefront_name="Vole",
            status_kind="unpublished_critical",
            reasons=["Paystack subaccount is frozen."],
        )
        self.assertIn("Vole", c_subj)
        self.assertIn("UNPUBLISHED IMMEDIATELY", c_html)

    def test_storefront_checklist_evaluation(self) -> None:
        missing_sub = evaluate_checklist_items(
            name="Vole",
            slug="vole",
            subaccount_code=None,
            subaccount_active=True,
            visible_product_count=2,
            has_design_pages=True,
        )
        self.assertFalse(missing_sub["ready_to_publish"])
        self.assertEqual(len(missing_sub["critical_failures"]), 1)

        frozen_sub = evaluate_checklist_items(
            name="Vole",
            slug="vole",
            subaccount_code="ACCT_123",
            subaccount_active=False,
            visible_product_count=2,
            has_design_pages=True,
        )
        self.assertFalse(frozen_sub["ready_to_publish"])
        self.assertEqual(len(frozen_sub["critical_failures"]), 1)

        no_products = evaluate_checklist_items(
            name="Vole",
            slug="vole",
            subaccount_code="ACCT_123",
            subaccount_active=True,
            visible_product_count=0,
            has_design_pages=True,
        )
        self.assertFalse(no_products["ready_to_publish"])
        self.assertEqual(len(no_products["critical_failures"]), 0)
        self.assertEqual(len(no_products["non_critical_failures"]), 1)

        ready = evaluate_checklist_items(
            name="Vole",
            slug="vole",
            subaccount_code="ACCT_123",
            subaccount_active=True,
            visible_product_count=3,
            has_design_pages=True,
        )
        self.assertTrue(ready["ready_to_publish"])
        self.assertEqual(ready["critical_failures"], [])
        self.assertEqual(ready["non_critical_failures"], [])

    def test_plan_change_paid_lock_and_downgrade_conflicts(self) -> None:
        # 1. Switching from an active paid plan is blocked
        paid_switch = evaluate_plan_change_conflicts(
            current_plan_code="growth",
            current_status="active",
            target_plan_code="enterprise",
            usage_counts={"storefronts": 1, "products": 10, "team_members": 1},
            target_limits={"storefronts": -1, "products": -1, "team_members": -1},
            target_entitlements=resolve_entitlements("enterprise"),
            active_feature_usage={},
        )
        self.assertFalse(paid_switch["allowed"])
        self.assertTrue(paid_switch["blocked_by_active_paid_plan"])
        self.assertEqual(paid_switch["direction"], "upgrade")

        # 2. Downgrade with quota and active feature conflicts is allowed with warnings
        downgrade_warned = evaluate_plan_change_conflicts(
            current_plan_code="enterprise",
            current_status="canceled",
            target_plan_code="free",
            usage_counts={"storefronts": 3, "products": 30, "team_members": 1},
            target_limits={"storefronts": 1, "products": 25, "team_members": 2},
            target_entitlements=resolve_entitlements("free"),
            active_feature_usage={"custom_domains": 1, "promotions_coupons": 2},
        )
        self.assertTrue(downgrade_warned["allowed"])
        self.assertTrue(downgrade_warned["has_warnings"])
        self.assertFalse(downgrade_warned["blocked_by_active_paid_plan"])
        self.assertEqual(len(downgrade_warned["quota_conflicts"]), 2)
        self.assertEqual(len(downgrade_warned["feature_conflicts"]), 2)

        # 3. Clean upgrade from free is allowed
        free_upgrade = evaluate_plan_change_conflicts(
            current_plan_code="free",
            current_status="active",
            target_plan_code="growth",
            usage_counts={"storefronts": 1, "products": 10, "team_members": 1},
            target_limits={"storefronts": 5, "products": 500, "team_members": 10},
            target_entitlements=resolve_entitlements("growth"),
            active_feature_usage={},
        )
        self.assertTrue(free_upgrade["allowed"])
        self.assertEqual(free_upgrade["direction"], "upgrade")

    def test_public_storefront_runtime_degrades_with_plan(self) -> None:
        raw_sf = {
            "id": "sf-1",
            "domain": "shop.example.com",
            "meta_title": "Custom SEO Title",
            "meta_description": "Custom Desc",
            "og_image": "https://img.example.com/og.png",
            "favicon": "https://img.example.com/fav.ico",
            "design_config": {
                "pages": [
                    {"id": "p1", "kind": "home"},
                    {"id": "p2", "kind": "custom"},
                    {"id": "p3", "kind": "custom"},
                ]
            },
        }
        degraded = apply_plan_entitlements_to_public_storefront(
            raw_sf, resolve_entitlements("free")
        )
        self.assertFalse(degraded["promotions_coupons_enabled"])
        self.assertFalse(degraded["promotions_referrals_enabled"])
        self.assertIsNone(degraded["meta_title"])
        self.assertIsNone(degraded["domain"])
        self.assertEqual(len(degraded["design_config"]["pages"]), 2)

        full = apply_plan_entitlements_to_public_storefront(
            raw_sf, resolve_entitlements("enterprise")
        )
        self.assertTrue(full["promotions_coupons_enabled"])
        self.assertEqual(full["meta_title"], "Custom SEO Title")
        self.assertEqual(full["domain"], "shop.example.com")
        self.assertEqual(len(full["design_config"]["pages"]), 3)


if __name__ == "__main__":
    unittest.main()
