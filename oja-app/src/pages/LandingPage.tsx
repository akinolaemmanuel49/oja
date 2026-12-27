import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  BarChart3,
  Check,
  CreditCard,
  Layers,
  LifeBuoy,
  Megaphone,
  Package,
  Paintbrush,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@oja/ui";
import { AppHref } from "@/routes/constants";

const FEATURES = [
  {
    icon: Paintbrush,
    title: "WYSIWYG Storefront Studio",
    description:
      "Design multi-page storefronts with drag-and-drop sections, theme presets, mobile preview, and built-in OpenGraph + JSON-LD SEO.",
    accent: "text-blue-600 bg-blue-50",
  },
  {
    icon: Megaphone,
    title: "Multi-Channel Campaigns",
    description:
      "Build visual emails with reusable Header & Footer templates, plus formatted posts and downloadable PNG cards for WhatsApp, Instagram, Facebook, Telegram, and X.",
    accent: "text-pink-600 bg-pink-50",
  },
  {
    icon: CreditCard,
    title: "Paystack Checkout & Splits",
    description:
      "Accept NGN & multi-currency payments out of the box with automated subaccount settlements, coupons, and referral codes.",
    accent: "text-emerald-600 bg-emerald-50",
  },
  {
    icon: Package,
    title: "Product Variants & Catalog",
    description:
      "Manage simple and multi-attribute variable products, per-SKU inventory, Cloudinary media, and bulk storefront publishing.",
    accent: "text-amber-600 bg-amber-50",
  },
  {
    icon: LifeBuoy,
    title: "Built-in Customer Support",
    description:
      "Every storefront includes a Help widget connected to your merchant Support inbox with order-linked tickets and live replies.",
    accent: "text-teal-600 bg-teal-50",
  },
  {
    icon: ShieldCheck,
    title: "Enterprise RBAC & Analytics",
    description:
      "Multi-tenant isolation, role-based team permissions, real-time revenue charts, and top-product performance insights.",
    accent: "text-indigo-600 bg-indigo-50",
  },
];

const PLANS = [
  {
    code: "free",
    name: "Starter (Free)",
    description: "Launch your first storefront and start accepting payments.",
    monthlyPrice: "₦0",
    yearlyPrice: "₦0",
    monthlySub: "Free forever",
    yearlySub: "Free forever",
    highlighted: false,
    cta: "Start free",
    features: [
      "1 active storefront",
      "Up to 25 products",
      "Up to 2 team members",
      "Visual storefront designer",
      "Dedicated Paystack subaccounts",
      "Paystack checkout (2.5% platform fee)",
    ],
  },
  {
    code: "growth",
    name: "Growth",
    description: "Scale multi-storefront operations with lower transaction fees.",
    monthlyPrice: "₦15,000",
    yearlyPrice: "₦144,000",
    monthlySub: "per month",
    yearlySub: "per year (save 20%)",
    highlighted: true,
    cta: "Start with Growth",
    features: [
      "Up to 5 storefronts",
      "Up to 500 products",
      "Up to 10 team members",
      "Channels & WYSIWYG Email Studio",
      "Promotions, referrals & commerce analytics",
      "Custom SEO & theme presets",
      "Paystack checkout (1.5% platform fee)",
    ],
  },
  {
    code: "enterprise",
    name: "Enterprise",
    description: "Unlimited scale, priority settlement, and minimal platform fees.",
    monthlyPrice: "₦55,000",
    yearlyPrice: "₦528,000",
    monthlySub: "per month",
    yearlySub: "per year (save 20%)",
    highlighted: false,
    cta: "Choose Enterprise",
    features: [
      "Unlimited storefronts",
      "Unlimited products",
      "Unlimited team members",
      "Custom storefront domains",
      "Paystack checkout (0.5% platform fee)",
      "Priority support",
    ],
  },
];

export default function LandingPage() {
  const [yearly, setYearly] = useState(false);

  return (
    <div className="min-h-screen bg-white text-zinc-950 selection:bg-zinc-900 selection:text-white">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
              ọ
            </span>
            <span className="text-lg font-bold tracking-tight">ọjà</span>
            <Badge variant="outline" className="hidden sm:inline-flex text-[10px]">
              Commerce OS
            </Badge>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
            <a href="#features" className="hover:text-zinc-950 transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-zinc-950 transition-colors">
              How it works
            </a>
            <a href="#pricing" className="hover:text-zinc-950 transition-colors">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link to={AppHref.loginRoute}>
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link to={AppHref.signupRoute}>
              <Button variant="primary" size="sm">
                Start free <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-zinc-100">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.08),transparent_60%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.06),transparent_55%)]" />

        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mx-auto max-w-3xl text-center"
          >
            <Badge
              variant="secondary"
              className="mb-5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Storefront Studio · Multi-Channel Marketing · Paystack Checkout
            </Badge>

            <h1 className="text-4xl font-extrabold tracking-tight text-zinc-950 sm:text-6xl sm:leading-[1.08]">
              Launch branded storefronts, sell everywhere, and grow on autopilot.
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base text-zinc-600 sm:text-lg leading-relaxed">
              ọjà gives modern merchants a visual WYSIWYG Storefront Studio,
              instant Paystack checkout with subaccount splits, multi-channel
              email &amp; social campaigns, and built-in customer support — all in
              one workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={AppHref.signupRoute}>
                <Button variant="primary" size="lg" className="px-6">
                  Start free — no card required
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to={AppHref.loginRoute}>
                <Button variant="outline" size="lg" className="px-6 bg-white">
                  Sign in to workspace
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Workspace Preview Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mt-14 rounded-2xl border border-zinc-200/90 bg-zinc-50/80 p-3 shadow-2xl shadow-zinc-900/5 sm:p-5"
          >
            <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                </div>
                <span className="text-[11px] font-medium text-zinc-500">
                  app.oja.ng · Merchant Workspace
                </span>
                <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-200 bg-emerald-50">
                  Live
                </Badge>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-3">
                <div className="rounded-xl border border-zinc-200/80 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>30-day Revenue</span>
                    <BarChart3 className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="text-2xl font-bold tracking-tight">₦2,480,000</div>
                  <div className="text-[11px] text-emerald-600 font-medium">
                    +18.4% via Paystack splits
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200/80 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>Storefront Studio</span>
                    <Layers className="h-4 w-4 text-violet-600" />
                  </div>
                  <div className="text-sm font-semibold">
                    WYSIWYG Pages &amp; SEO
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium">
                      Home
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium">
                      Products
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium">
                      Lookbook
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200/80 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>Channel Broadcasts</span>
                    <Megaphone className="h-4 w-4 text-pink-600" />
                  </div>
                  <div className="text-sm font-semibold">
                    Email · WhatsApp · Social
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="rounded bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-medium">
                      Email HTML
                    </span>
                    <span className="rounded bg-blue-50 text-blue-700 px-2 py-0.5 text-[10px] font-medium">
                      Telegram API
                    </span>
                    <span className="rounded bg-pink-50 text-pink-700 px-2 py-0.5 text-[10px] font-medium">
                      PNG Cards
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline" className="mb-3">
            Platform Capabilities
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Everything you need to run modern storefronts
          </h2>
          <p className="mt-3 text-zinc-600">
            Built from the ground up for multi-storefront brands, fast
            checkout, and zero-friction customer communication.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card
                key={feat.title}
                className="border-zinc-200/80 transition-shadow hover:shadow-md"
              >
                <CardHeader className="space-y-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${feat.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">{feat.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-zinc-600">
                    {feat.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section
        id="workflow"
        className="border-y border-zinc-100 bg-zinc-50/70 py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">
              From catalog to first sale in minutes
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: Store,
                title: "Create your storefront",
                desc: "Set your brand slug, Paystack subaccount, SEO metadata, and custom pages in the Storefront Studio.",
              },
              {
                step: "02",
                icon: Package,
                title: "Publish products & variants",
                desc: "Add simple or multi-option variant products with SKUs, pricing, and bulk assign them across stores.",
              },
              {
                step: "03",
                icon: Megaphone,
                title: "Broadcast & support shoppers",
                desc: "Design branded email & social campaigns in Channels and resolve customer inquiries in Support.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-zinc-200 bg-white p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold tracking-widest text-zinc-400">
                      STEP {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-zinc-700" />
                  </div>
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline" className="mb-3">
            Simple Pricing
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Start free, upgrade as you scale
          </h2>
          <p className="mt-3 text-zinc-600">
            Transparent plans with lower Paystack platform fees as your volume
            grows.
          </p>

          <div className="mt-6 inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={`rounded-full px-4 py-1.5 transition-colors ${
                !yearly
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={`rounded-full px-4 py-1.5 transition-colors ${
                yearly
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              Yearly (Save 20%)
            </button>
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <Card
              key={plan.code}
              className={`flex flex-col justify-between ${
                plan.highlighted
                  ? "border-zinc-950 ring-1 ring-zinc-950 shadow-lg"
                  : "border-zinc-200"
              }`}
            >
              <div>
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    {plan.highlighted && (
                      <Badge variant="default">Most Popular</Badge>
                    )}
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-3">
                    <span className="text-3xl font-extrabold tracking-tight">
                      {yearly ? plan.yearlyPrice : plan.monthlyPrice}
                    </span>
                    <span className="ml-2 text-xs text-zinc-500">
                      {yearly ? plan.yearlySub : plan.monthlySub}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5">
                  {plan.features.map((f) => (
                    <div key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="text-zinc-700">{f}</span>
                    </div>
                  ))}
                </CardContent>
              </div>

              <div className="p-6 pt-2">
                <Link to={AppHref.signupRoute} className="block">
                  <Button
                    variant={plan.highlighted ? "primary" : "outline"}
                    className="w-full"
                  >
                    {plan.cta}
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="rounded-2xl bg-zinc-950 px-6 py-14 text-center text-white sm:px-12">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to launch your storefront on ọjà?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-300 sm:text-base">
            Create your workspace in under a minute — design your store, connect
            your channels, and start accepting orders today.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to={AppHref.signupRoute}>
              <Button
                variant="outline"
                size="lg"
                className="border-white bg-white text-zinc-950 hover:bg-zinc-100"
              >
                Create free account <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link to={AppHref.loginRoute}>
              <Button
                variant="ghost"
                size="lg"
                className="text-white hover:bg-white/10 hover:text-white"
              >
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-zinc-50/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-medium text-zinc-700">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-zinc-950 text-xs font-bold text-white">
              ọ
            </span>
            <span>ọjà Commerce OS</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-zinc-950">
              Features
            </a>
            <a href="#pricing" className="hover:text-zinc-950">
              Pricing
            </a>
            <Link to={AppHref.loginRoute} className="hover:text-zinc-950">
              Sign in
            </Link>
            <Link to={AppHref.signupRoute} className="hover:text-zinc-950">
              Sign up
            </Link>
          </div>
          <div>© {new Date().getFullYear()} ọjà. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
