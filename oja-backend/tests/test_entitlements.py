import unittest

from src.core.exceptions import FeatureNotAllowedError
from src.subscriptions.entitlements import (
    FEATURE_REGISTRY,
    check_feature_access,
    resolve_entitlements,
)


class PlanEntitlementsTests(unittest.TestCase):
    def test_free_plan_blocks_paid_features(self) -> None:
        ent = resolve_entitlements("free")
        for code, defn in FEATURE_REGISTRY.items():
            if defn.min_plan == "free":
                self.assertTrue(ent[code], f"{code} should be enabled on free plan")
            else:
                self.assertFalse(ent[code], f"{code} should be disabled on free plan")

    def test_growth_plan_unlocks_growth_features_only(self) -> None:
        ent = resolve_entitlements("growth")
        self.assertTrue(ent["custom_seo"])
        self.assertTrue(ent["promotions_coupons"])
        self.assertTrue(ent["promotions_referrals"])
        self.assertTrue(ent["commerce_analytics"])
        self.assertTrue(ent["mailing_list"])
        self.assertTrue(ent["custom_pages"])
        self.assertTrue(ent["paystack_subaccounts"])
        self.assertFalse(ent["custom_domains"])

    def test_enterprise_plan_unlocks_all_features(self) -> None:
        ent = resolve_entitlements("enterprise")
        for code in FEATURE_REGISTRY:
            self.assertTrue(ent[code], f"{code} should be enabled on enterprise plan")

    def test_lapsed_subscription_falls_back_to_free(self) -> None:
        ent = resolve_entitlements("enterprise", status="past_due")
        for code, defn in FEATURE_REGISTRY.items():
            if defn.min_plan == "free":
                self.assertTrue(ent[code])
            else:
                self.assertFalse(ent[code])

    def test_per_tenant_overrides_take_precedence(self) -> None:
        ent = resolve_entitlements(
            "free",
            overrides={"commerce_analytics": True, "custom_seo": True},
        )
        self.assertTrue(ent["commerce_analytics"])
        self.assertTrue(ent["custom_seo"])
        self.assertFalse(ent["custom_domains"])

        revoked = resolve_entitlements(
            "enterprise",
            overrides={"custom_domains": False},
        )
        self.assertFalse(revoked["custom_domains"])
        self.assertTrue(revoked["paystack_subaccounts"])

    def test_check_feature_access_raises_402_with_details(self) -> None:
        with self.assertRaises(FeatureNotAllowedError) as ctx:
            check_feature_access(
                feature="commerce_analytics",
                plan_code="free",
                plan_name="Starter",
            )
        exc = ctx.exception
        self.assertEqual(exc.status_code, 402)
        self.assertEqual(exc.code, "FEATURE_NOT_AVAILABLE")
        self.assertEqual(exc.details["feature"], "commerce_analytics")
        self.assertEqual(exc.details["required_plan"], "growth")

        # Allowed when upgraded
        check_feature_access(
            feature="commerce_analytics",
            plan_code="growth",
            plan_name="Growth",
        )


if __name__ == "__main__":
    unittest.main()
