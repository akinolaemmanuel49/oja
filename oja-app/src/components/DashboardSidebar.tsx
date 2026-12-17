import {
  Activity,
  Home,
  Users,
  Package,
  Store,
  Group,
  ReceiptText,
  Contact,
  CreditCard,
  LifeBuoy,
  Megaphone,
  TicketPercent,
  Sparkles,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { AppHref } from "@/routes/constants";
import { useAuth } from "@/hooks/useAuth";
import { fetchSubscription } from "@/api/billing/fetchSubscription";

type SidebarProps = {
  isOpen: boolean;
  onClose: () => void;
};

type NavItem = {
  icon: typeof Home;
  label: string;
  href: string;
  ariaLabel: string;
  permission?: string;
};

type NavGroup = {
  heading: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Overview",
    items: [
      {
        icon: Home,
        label: "Dashboard",
        href: AppHref.dashboardHomeRoute,
        ariaLabel: "Dashboard",
      },
    ],
  },
  {
    heading: "Commerce",
    items: [
      {
        icon: Store,
        label: "Storefronts",
        href: AppHref.storefrontsRoute,
        permission: "storefronts:read",
        ariaLabel: "Storefronts",
      },
      {
        icon: Package,
        label: "Products",
        href: AppHref.productsRoute,
        permission: "products:read",
        ariaLabel: "Products",
      },
      {
        icon: ReceiptText,
        label: "Orders",
        href: AppHref.ordersRoute,
        permission: "orders:read",
        ariaLabel: "Orders",
      },
      {
        icon: Contact,
        label: "Customers",
        href: AppHref.customersRoute,
        permission: "customers:read",
        ariaLabel: "Customers",
      },
      {
        icon: LifeBuoy,
        label: "Support",
        href: AppHref.supportRoute,
        permission: "orders:read",
        ariaLabel: "Support",
      },
    ],
  },
  {
    heading: "Growth",
    items: [
      {
        icon: Activity,
        label: "Analytics",
        href: AppHref.analyticsRoute,
        permission: "analytics:read",
        ariaLabel: "Analytics",
      },
      {
        icon: Megaphone,
        label: "Channels",
        href: AppHref.channelsRoute,
        permission: "marketing:read",
        ariaLabel: "Channels",
      },
      {
        icon: TicketPercent,
        label: "Promotions",
        href: AppHref.promotionsRoute,
        permission: "promotions:read",
        ariaLabel: "Promotions",
      },
    ],
  },
  {
    heading: "Organization",
    items: [
      {
        icon: Users,
        label: "Users",
        href: AppHref.usersRoute,
        permission: "users:read",
        ariaLabel: "Users",
      },
      {
        icon: Group,
        label: "Groups",
        href: AppHref.groupsRoute,
        permission: "groups:read",
        ariaLabel: "Groups",
      },
      {
        icon: CreditCard,
        label: "Billing & Plans",
        href: AppHref.billingRoute,
        permission: "billing:read",
        ariaLabel: "Billing and Plans",
      },
    ],
  },
];

export const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
  const location = useLocation();
  const { userWithPermissions } = useAuth();
  const canReadBilling =
    userWithPermissions?.permissions.includes("billing:read") ||
    userWithPermissions?.permissions.includes("billing:*") ||
    userWithPermissions?.permissions.includes("*");

  const { data: subscription } = useQuery({
    queryKey: ["billing-subscription"],
    queryFn: fetchSubscription,
    enabled: Boolean(userWithPermissions?.user && canReadBilling),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const isActive = (href: string) => {
    if (href === AppHref.dashboardHomeRoute) {
      return location.pathname === AppHref.dashboardHomeRoute;
    }
    return location.pathname.startsWith(href);
  };

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);

    const navLink = (
      <Link
        aria-label={item.ariaLabel}
        title={!isOpen ? item.label : undefined}
        to={item.href}
        onClick={onClose}
        className={`
          group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors
          ${
            active
              ? "text-foreground"
              : "text-muted-foreground hover:bg-gray-100/80 hover:text-foreground"
          }
        `}
      >
        {active && (
          <motion.div
            layoutId="sidebar-active-pill"
            className="absolute inset-0 rounded-lg border border-border/80 bg-background shadow-xs"
            transition={{ type: "spring", damping: 28, stiffness: 360 }}
          />
        )}
        <Icon
          className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
            active
              ? "text-primary"
              : "text-muted-foreground group-hover:text-foreground"
          }`}
        />
        <span
          className={`relative z-10 truncate transition-opacity duration-200 ${
            isOpen ? "opacity-100" : "opacity-0 lg:hidden"
          }`}
        >
          {item.label}
        </span>
      </Link>
    );

    if (item.permission) {
      return (
        <PermissionGuard key={item.href} permission={item.permission}>
          {navLink}
        </PermissionGuard>
      );
    }

    return <div key={item.href}>{navLink}</div>;
  };

  const sidebarContent = (expanded: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <nav className="space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const hasVisible = group.items.some(
            (item) =>
              !item.permission ||
              userWithPermissions?.permissions.includes(item.permission) ||
              userWithPermissions?.permissions.includes("*"),
          );
          if (!hasVisible) return null;

          return (
            <div key={group.heading} className="space-y-1">
              {expanded && (
                <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  {group.heading}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map(renderNavItem)}
              </div>
            </div>
          );
        })}
      </nav>

      {canReadBilling && expanded && (
        <div className="border-t border-border/80 p-3">
          <Link
            to={AppHref.billingRoute}
            onClick={onClose}
            className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 text-xs transition-colors hover:border-gray-300 hover:bg-muted/70"
          >
            <div className="min-w-0">
              <div className="font-semibold text-foreground truncate">
                {subscription?.plan_name ?? "Starter"} Plan
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {subscription?.plan_code === "free"
                  ? "Upgrade for higher quotas"
                  : "Manage subscription"}
              </div>
            </div>
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar - collapsible */}
      <aside
        className={`
          hidden lg:block fixed left-0 top-14 bottom-0 z-20
          border-r border-border/80 bg-[#FBFBFD] transition-all duration-200
          ${isOpen ? "w-64" : "w-16"}
        `}
      >
        {sidebarContent(isOpen)}
      </aside>

      {/* Mobile sidebar */}
      <aside
        className={`
          lg:hidden fixed left-0 top-14 bottom-0 z-30 w-64
          border-r border-border bg-[#FBFBFD] transition-transform duration-200
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {sidebarContent(true)}
      </aside>
    </>
  );
};
