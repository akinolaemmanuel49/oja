import { ShoppingCart, User, Package, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@oja/ui";
import { useShop } from "@/hooks/useShop";

/**
 * Floating action buttons (bottom-right) for cart + account.
 * The account button opens a menu (orders + sign out) when signed in,
 * otherwise it opens the sign-in dialog.
 */
export function FloatingCartBar() {
  const {
    cart,
    customer,
    setCartOpen,
    setSignInOpen,
    setOrdersOpen,
    signOut,
  } = useShop();

  const count = (cart?.items ?? []).reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="fixed bottom-5 right-5 z-[1000] flex flex-col gap-3">
      {customer ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            className="w-12 h-12 rounded-full bg-gray-900 text-white shadow-lg flex items-center justify-center hover:bg-gray-800 transition-colors"
            aria-label="Account menu"
            title={customer.customer.email}
          >
            <User className="h-5 w-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-white">
            <DropdownMenuLabel className="max-w-60 truncate pr-8 text-gray-900">
              {customer.customer.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setOrdersOpen(true)}>
              <Package className="h-4 w-4" />
              My orders
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button
          onClick={() => setSignInOpen(true)}
          className="w-12 h-12 rounded-full bg-gray-900 text-white shadow-lg flex items-center justify-center hover:bg-gray-800 transition-colors"
          aria-label="Sign in"
          title="Sign in"
        >
          <User className="h-5 w-5" />
        </button>
      )}
      <button
        onClick={() => setCartOpen(true)}
        className="relative w-12 h-12 rounded-full bg-blue-600 text-white shadow-lg flex items-center justify-center hover:bg-blue-700 transition-colors"
        aria-label="Open cart"
      >
        <ShoppingCart className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-red-500 text-[11px] font-bold leading-none flex items-center justify-center ring-2 ring-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
    </div>
  );
}