import { resolveStorefrontSlug } from "./utils/subdomain";
import StorefrontApp from "./StorefrontApp";
import LandingPage from "./pages/LandingPage";

export default function App() {
  const { slug, routerBasename } = resolveStorefrontSlug(window.location);

  if (slug) {
    return <StorefrontApp storefrontSlug={slug} routerBasename={routerBasename} />;
  }

  // No storefront context → platform landing page
  return <LandingPage />;
}
