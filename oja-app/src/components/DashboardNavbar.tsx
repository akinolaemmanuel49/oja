import { Fragment, useMemo } from "react";
import {
  LogOut,
  Search,
  CreditCard,
  ChevronRight,
  User as UserIcon,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Avatar,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@oja/ui";
import { SidebarIcon } from "./SidebarIcon";
import { useLogout } from "@/hooks/useLogout";
import { useAuth } from "@/hooks/useAuth";
import { AppHref } from "@/routes/constants";

type NavbarProps = {
  onToggleSidebar: () => void;
  isOpen: boolean;
  onOpenCommandPalette?: () => void;
};

const SEGMENT_LABELS: Record<string, string> = {
  storefronts: "Storefronts",
  products: "Products",
  orders: "Orders",
  customers: "Customers",
  users: "Users",
  groups: "Groups",
  billing: "Billing & Plans",
  create: "Create",
  edit: "Edit",
  designer: "Designer",
  permissions: "Permissions",
  membership: "Membership",
};

export const Navbar = ({
  onToggleSidebar,
  isOpen,
  onOpenCommandPalette,
}: NavbarProps) => {
  const logoutMutation = useLogout();
  const { userWithPermissions } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length === 0) return [{ label: "Overview", path: "/" }];

    const crumbs: Array<{ label: string; path: string }> = [];
    let acc = "";
    for (const part of parts) {
      acc += `/${part}`;
      const isId =
        /^[0-9a-f-]{8,}$/i.test(part) || /^\d+$/.test(part);
      crumbs.push({
        label: isId
          ? "Details"
          : SEGMENT_LABELS[part] ?? part.charAt(0).toUpperCase() + part.slice(1),
        path: acc,
      });
    }
    return crumbs;
  }, [location.pathname]);

  const user = userWithPermissions?.user;
  const fullName =
    user?.full_name ||
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "Account";

  return (
    <header className="fixed top-0 left-0 right-0 z-30 h-14 border-b border-border/80 bg-white/90 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-4 px-4">
        {/* Left: Sidebar toggle + Brand + Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleSidebar}
            aria-label="Toggle Sidebar"
            className="h-8 w-8"
          >
            <SidebarIcon isOpen={isOpen} className="h-4 w-4" />
          </Button>

          <Link
            to={AppHref.dashboardHomeRoute}
            className="flex items-center gap-2 shrink-0"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-900 text-xs font-bold text-white shadow-xs">
              ọ
            </span>
            <span className="hidden sm:inline text-sm font-semibold tracking-tight text-foreground">
              ọjà
            </span>
          </Link>

          <nav
            aria-label="Breadcrumb"
            className="hidden md:flex items-center gap-1 text-xs text-muted-foreground truncate"
          >
            <ChevronRight className="h-3.5 w-3.5 text-border shrink-0" />
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <Fragment key={`${crumb.path}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight className="h-3.5 w-3.5 text-border shrink-0" />
                  )}
                  {isLast ? (
                    <span className="truncate font-medium text-foreground">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      to={crumb.path}
                      className="truncate hover:text-foreground transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </Fragment>
              );
            })}
          </nav>
        </div>

        {/* Center/Right: Command palette trigger + User menu */}
        <div className="flex items-center gap-2.5">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="hidden sm:flex h-8 w-56 items-center justify-between rounded-lg border border-border/90 bg-muted/40 px-2.5 text-xs text-muted-foreground transition-colors hover:border-gray-300 hover:bg-muted/70 hover:text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                <span>Jump to...</span>
              </span>
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ⌘K
              </kbd>
            </button>
          )}

          {onOpenCommandPalette && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onOpenCommandPalette}
              aria-label="Search commands"
              className="sm:hidden h-8 w-8"
            >
              <Search className="h-4 w-4" />
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Avatar size="sm" fallback={fullName} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-0.5">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {fullName}
                  </span>
                  {user?.email && (
                    <span className="truncate text-[11px] text-muted-foreground">
                      {user.email}
                    </span>
                  )}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => navigate(AppHref.dashboardHomeRoute)}
                className="text-xs"
              >
                <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Workspace Overview</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => navigate(AppHref.billingRoute)}
                className="text-xs"
              >
                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Billing & Plans</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={logoutMutation.isPending}
                onSelect={() => logoutMutation.mutate()}
                className="text-xs text-destructive focus:text-destructive"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>
                  {logoutMutation.isPending ? "Signing out..." : "Sign out"}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
};
