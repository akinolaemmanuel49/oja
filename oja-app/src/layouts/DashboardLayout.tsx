import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  BarChart3,
  Home,
  Store,
  Package,
  ReceiptText,
  Contact,
  Users,
  Group,
  CreditCard,
  LifeBuoy,
  Megaphone,
  TicketPercent,
  Plus,
} from "lucide-react";
import { CommandPalette, type CommandPaletteItem } from "@oja/ui";
import { Navbar } from "@/components/DashboardNavbar";
import { Sidebar } from "@/components/DashboardSidebar";
import { useAuth } from "@/hooks/useAuth";
import { AppHref } from "@/routes/constants";

export const DashboardLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { userWithPermissions } = useAuth();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const commandItems = useMemo<CommandPaletteItem[]>(() => {
    const perms = userWithPermissions?.permissions ?? [];
    const has = (p?: string) =>
      !p || perms.includes(p) || perms.includes("*");

    const all: Array<CommandPaletteItem & { permission?: string }> = [
      {
        id: "nav-home",
        label: "Dashboard Overview",
        group: "Navigation",
        icon: <Home className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.dashboardHomeRoute),
      },
      {
        id: "nav-storefronts",
        label: "Storefronts",
        description: "Manage storefronts, SEO, payments, and designs",
        group: "Navigation",
        permission: "storefronts:read",
        icon: <Store className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.storefrontsRoute),
      },
      {
        id: "nav-products",
        label: "Products",
        description: "Catalog, inventory, and variants",
        group: "Navigation",
        permission: "products:read",
        icon: <Package className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.productsRoute),
      },
      {
        id: "nav-orders",
        label: "Orders",
        description: "Track and fulfill customer orders",
        group: "Navigation",
        permission: "orders:read",
        icon: <ReceiptText className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.ordersRoute),
      },
      {
        id: "nav-customers",
        label: "Customers",
        group: "Navigation",
        permission: "customers:read",
        icon: <Contact className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.customersRoute),
      },
      {
        id: "nav-analytics",
        label: "Analytics",
        description: "Sales, products, and shopper behavior",
        group: "Navigation",
        permission: "analytics:read",
        icon: <BarChart3 className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.analyticsRoute),
      },
      {
        id: "nav-channels",
        label: "Channels",
        description: "Email broadcasts, social share kits, and audience",
        group: "Navigation",
        permission: "marketing:read",
        icon: <Megaphone className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.channelsRoute),
      },
      {
        id: "nav-support",
        label: "Support Inbox",
        description: "Customer support tickets and replies",
        group: "Navigation",
        permission: "orders:read",
        icon: <LifeBuoy className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.supportRoute),
      },
      {
        id: "nav-promotions",
        label: "Promotions",
        description: "Coupons, referral codes, and discounts",
        group: "Navigation",
        permission: "promotions:read",
        icon: <TicketPercent className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.promotionsRoute),
      },
      {
        id: "nav-users",
        label: "Team Users",
        group: "Organization",
        permission: "users:read",
        icon: <Users className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.usersRoute),
      },
      {
        id: "nav-groups",
        label: "Permission Groups",
        group: "Organization",
        permission: "groups:read",
        icon: <Group className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.groupsRoute),
      },
      {
        id: "nav-billing",
        label: "Billing & Subscription",
        description: "Plans, usage quotas, and Paystack billing",
        group: "Organization",
        permission: "billing:read",
        icon: <CreditCard className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.billingRoute),
      },
      {
        id: "action-create-storefront",
        label: "Create New Storefront",
        group: "Quick Actions",
        permission: "storefronts:create",
        icon: <Plus className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.createStorefrontRoute),
      },
      {
        id: "action-create-product",
        label: "Create New Product",
        group: "Quick Actions",
        permission: "products:create",
        icon: <Plus className="h-3.5 w-3.5" />,
        onSelect: () => navigate(AppHref.createProductRoute),
      },
    ];

    return all.filter((item) => has(item.permission));
  }, [userWithPermissions, navigate]);

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-foreground">
      <Navbar
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        isOpen={isSidebarOpen}
        onOpenCommandPalette={() => setIsCommandOpen(true)}
      />

      <div className="flex pt-14">
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => {
            if (window.innerWidth < 1024) setIsSidebarOpen(false);
          }}
        />

        <main
          className={`
            flex-1 min-w-0 p-5 sm:p-6 lg:p-8 transition-all duration-200
            ${isSidebarOpen ? "lg:ml-64" : "lg:ml-16"}
          `}
        >
          <div className="mx-auto max-w-7xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-gray-950/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <CommandPalette
        open={isCommandOpen}
        onOpenChange={setIsCommandOpen}
        items={commandItems}
        placeholder="Jump to a page or run a quick action..."
      />
    </div>
  );
};
