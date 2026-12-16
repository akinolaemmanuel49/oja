import unittest
import xml.etree.ElementTree as ET

from src.storefronts.service import (
    build_storefront_robots_txt,
    build_storefront_sitemap_xml,
)


class StorefrontSeoTests(unittest.TestCase):
    def test_sitemap_includes_core_custom_pages_and_products(self) -> None:
        design_config = {
            "version": "2.0",
            "pages": [
                {"id": "p1", "kind": "home", "slug": "/", "meta": {"title": "Home"}},
                {
                    "id": "p2",
                    "kind": "products",
                    "slug": "/products",
                    "meta": {"title": "Catalog"},
                },
                {
                    "id": "p3",
                    "kind": "custom",
                    "slug": "/about",
                    "meta": {"title": "About"},
                },
                {
                    "id": "p4",
                    "kind": "custom",
                    "slug": "/hidden-draft",
                    "meta": {"title": "Draft", "noIndex": True},
                },
            ],
        }
        xml = build_storefront_sitemap_xml(
            store_base_url="https://shop.example.com/janes",
            design_config=design_config,
            product_ids=["prod-1", "prod-2&extra"],
        )

        root = ET.fromstring(xml)
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [el.text for el in root.findall("sm:url/sm:loc", ns)]

        self.assertIn("https://shop.example.com/janes/", locs)
        self.assertIn("https://shop.example.com/janes/products", locs)
        self.assertIn("https://shop.example.com/janes/about", locs)
        self.assertIn("https://shop.example.com/janes/products/prod-1", locs)
        self.assertIn("https://shop.example.com/janes/products/prod-2&extra", locs)
        self.assertNotIn("https://shop.example.com/janes/hidden-draft", locs)

    def test_robots_txt_contains_sitemap_and_disallow(self) -> None:
        txt = build_storefront_robots_txt(
            "https://api.example.com/storefronts/resolve/janes/sitemap.xml"
        )
        self.assertIn("User-agent: *", txt)
        self.assertIn("Disallow: /payment-callback", txt)
        self.assertIn(
            "Sitemap: https://api.example.com/storefronts/resolve/janes/sitemap.xml",
            txt,
        )


if __name__ == "__main__":
    unittest.main()
