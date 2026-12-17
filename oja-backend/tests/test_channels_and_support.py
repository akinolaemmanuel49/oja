import unittest

from src.channels.service import (
    build_campaign_share_kit,
    build_channel_contact_url,
)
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


if __name__ == "__main__":
    unittest.main()
