import unittest

from src.channels.schemas import CampaignCreateIn, EmailTemplateUpsertIn
from src.channels.service import (
    build_campaign_share_kit,
    build_channel_contact_url,
)
from src.core.config import DEFAULT_ALLOWED_ORIGINS
from src.middleware.wildcard_cors_middleware import WildcardCORSMiddleware
from src.support.service import generate_ticket_number


class ChannelsAndSupportTests(unittest.TestCase):
    def test_channel_contact_url_normalization(self) -> None:
        self.assertEqual(
            build_channel_contact_url("whatsapp", "+234 803 123 4567"),
            "https://wa.me/2348031234567",
        )
        self.assertEqual(
            build_channel_contact_url("instagram", "@ojamarket"),
            "https://instagram.com/ojamarket",
        )
        self.assertEqual(
            build_channel_contact_url("telegram", "@ojashop"),
            "https://t.me/ojashop",
        )
        self.assertEqual(
            build_channel_contact_url("x", "@ojang"),
            "https://x.com/ojang",
        )
        self.assertEqual(
            build_channel_contact_url("email", "hello@oja.shop"),
            "mailto:hello@oja.shop",
        )
        self.assertEqual(
            build_channel_contact_url("facebook", "https://facebook.com/ojastore"),
            "https://facebook.com/ojastore",
        )

    def test_campaign_share_kit_generates_zero_cost_links(self) -> None:
        kit = build_campaign_share_kit(
            title="Weekend Flash Sale",
            body="Get 20% off all sneakers!",
            cta_url="https://shop.oja.ng/janes/products",
            channels=["email", "whatsapp", "telegram", "facebook", "x", "instagram"],
        )
        self.assertIn("Weekend Flash Sale", kit["copy_text"])
        self.assertIn("https://wa.me/?text=", kit["share_links"]["whatsapp"])
        self.assertIn("https://t.me/share/url", kit["share_links"]["telegram"])
        self.assertIn("facebook.com/sharer/sharer.php", kit["share_links"]["facebook"])
        self.assertIn("x.com/intent/tweet", kit["share_links"]["x"])
        self.assertEqual(
            kit["share_links"]["instagram"], "https://www.instagram.com/"
        )

    def test_ticket_number_format(self) -> None:
        num = generate_ticket_number()
        self.assertTrue(num.startswith("SUP-"))
        self.assertEqual(len(num), 17)

    def test_email_template_and_campaign_html_schemas(self) -> None:
        tpl = EmailTemplateUpsertIn(
            name="Brand Header & Footer",
            header_json={"brandName": "Jane's Store", "logoUrl": "https://cdn.example/logo.png"},
            footer_json={"companyName": "Jane's Store LLC"},
            theme_json={"accentColor": "#111827"},
        )
        self.assertEqual(tpl.name, "Brand Header & Footer")
        self.assertEqual(tpl.header_json["brandName"], "Jane's Store")

        campaign = CampaignCreateIn(
            title="Spring Drop",
            subject="New arrivals are here",
            body="Check out our latest collection.",
            html_body="<html><body><h1>Spring Drop</h1></body></html>",
            design_json={"blocks": [{"id": "b1", "type": "heading"}]},
            channel_payloads={"x": {"text": "Spring Drop is live!", "ctaUrl": "https://shop.oja.ng"}},
            recipient_emails=["vip@example.com"],
            channels=["email", "whatsapp", "x"],
        )
        self.assertIn("<h1>Spring Drop</h1>", campaign.html_body or "")
        self.assertEqual(campaign.design_json["blocks"][0]["type"], "heading")
        self.assertEqual(campaign.recipient_emails, ["vip@example.com"])

        custom_kit = build_campaign_share_kit(
            title="Spring Drop",
            body="Default body",
            cta_url="https://shop.oja.ng",
            channels=["x"],
            channel_payloads={"x": {"text": "Short X post!", "hashtags": "#oja"}},
        )
        self.assertIn("Short%20X%20post%21", custom_kit["share_links"]["x"])

    def test_wildcard_cors_allows_local_subdomain_storefronts(self) -> None:
        middleware = WildcardCORSMiddleware(
            app=lambda scope, receive, send: None,
            allow_origins=DEFAULT_ALLOWED_ORIGINS,
        )
        self.assertTrue(middleware.is_allowed_origin("http://vole.localhost:5174"))
        self.assertTrue(middleware.is_allowed_origin("http://localhost:5174"))
        self.assertFalse(middleware.is_allowed_origin("http://evil.example.com"))


if __name__ == "__main__":
    unittest.main()
