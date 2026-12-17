import { lazy } from "react";

import { AppHref } from "./constants";

const Login = lazy(() => import("@/pages/auth/Login"));
const Signup = lazy(() => import("@/pages/auth/Signup"));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword"));

const DashboardHome = lazy(() => import("@/pages/dashboard/Home"));

const UserList = lazy(() => import("@/pages/dashboard/users/UserList"));
const CreateUser = lazy(() => import("@/pages/dashboard/users/CreateUser"));
const EditUser = lazy(() => import("@/pages/dashboard/users/EditUser"));
const UserDetail = lazy(() => import("@/pages/dashboard/users/UserDetail"));
const ManageUserPermissions = lazy(
  () => import("@/pages/dashboard/users/ManageUserPermissions"),
);

const GroupList = lazy(() => import("@/pages/dashboard/groups/GroupList"));
const GroupDetail = lazy(() => import("@/pages/dashboard/groups/GroupDetail"));
const CreateGroup = lazy(() => import("@/pages/dashboard/groups/CreateGroup"));
const EditGroup = lazy(() => import("@/pages/dashboard/groups/EditGroup"));
const ManageGroupMembership = lazy(
  () => import("@/pages/dashboard/groups/ManageGroupMembership"),
);
const ManageGroupPermissions = lazy(
  () => import("@/pages/dashboard/groups/ManageGroupPermissions"),
);

const StorefrontList = lazy(
  () => import("@/pages/dashboard/storefronts/StorefrontList"),
);
const CreateStorefront = lazy(
  () => import("@/pages/dashboard/storefronts/CreateStorefront"),
);
const EditStorefront = lazy(
  () => import("@/pages/dashboard/storefronts/EditStorefront"),
);
const StorefrontProducts = lazy(
  () => import("@/pages/dashboard/storefronts/StorefrontProducts"),
);
const StorefrontDesigner = lazy(
  () => import("@/pages/dashboard/storefronts/StorefrontDesigner"),
);
const StorefrontOrders = lazy(
  () => import("@/pages/dashboard/storefronts/StorefrontOrders"),
);
const StorefrontOrderDetail = lazy(
  () => import("@/pages/dashboard/storefronts/StorefrontOrderDetail"),
);
const OrdersPage = lazy(() => import("@/pages/dashboard/orders/OrdersPage"));
const CustomersPage = lazy(
  () => import("@/pages/dashboard/customers/CustomersPage"),
);
const AnalyticsPage = lazy(
  () => import("@/pages/dashboard/analytics/AnalyticsPage"),
);
const ChannelsPage = lazy(
  () => import("@/pages/dashboard/marketing/ChannelsPage"),
);
const PromotionsPage = lazy(
  () => import("@/pages/dashboard/promotions/PromotionsPage"),
);
const SupportPage = lazy(
  () => import("@/pages/dashboard/support/SupportPage"),
);
const BillingPage = lazy(
  () => import("@/pages/dashboard/billing/BillingPage"),
);

const ProductList = lazy(
  () => import("@/pages/dashboard/products/ProductList"),
);
const CreateProduct = lazy(
  () => import("@/pages/dashboard/products/CreateProduct"),
);
const EditProduct = lazy(
  () => import("@/pages/dashboard/products/EditProduct"),
);
const ProductDetail = lazy(
  () => import("@/pages/dashboard/products/ProductDetail"),
);

const ErrorPage = lazy(() => import("@/components/ErrorPage"));

type RouteMeta = {
  title: string;
  description?: string;
  noIndex?: boolean; // optional
  canonical?: string;
};

type RouteConfig = {
  path: string;
  element: React.ReactNode;
  permissions?: string[]; // Optional: Only for protected routes
  meta?: RouteMeta;
};

export const publicRoutes: RouteConfig[] = [
  { path: AppHref.loginRoute, element: <Login /> },
  { path: AppHref.signupRoute, element: <Signup /> },
  { path: AppHref.forgotPasswordRoute, element: <ForgotPassword /> },
];

export const protectedRoutes: RouteConfig[] = [
  {
    path: AppHref.dashboardHomeRoute,
    element: <DashboardHome />,
    meta: {
      title: "ọjà - Dashboard",
      description: "Overview of the ọjà marketplace",
      // canonical: `${window.location.origin}${AppHref.dashboardHomeRoute}`,
    },
  },
  // User Management
  {
    path: AppHref.usersRoute,
    element: <UserList />,
    permissions: ["users:read"],
    meta: {
      title: "ọjà - Users",
      description: "Manage user accounts",
      canonical: `${window.location.origin}${AppHref.usersRoute}`,
    },
  },
  {
    path: AppHref.createUserRoute,
    element: <CreateUser />,
    permissions: ["users:create"],
    meta: {
      title: "ọjà - Create User",
      description: "Create a user account",
      canonical: `${window.location.origin}${AppHref.createUserRoute}`,
    },
  },
  {
    path: "/users/:userId/edit",
    element: <EditUser />,
    permissions: ["users:update"],
    meta: {
      title: "ọjà - Update User",
      noIndex: true,
    },
  },
  {
    path: "/users/:userId",
    element: <UserDetail />,
    permissions: ["users:read"],
    meta: {
      title: "ọjà - User Detail",
      noIndex: true,
    },
  },
  {
    path: "/users/:userId/permissions",
    element: <ManageUserPermissions />,
    permissions: ["permissions:grant", "permissions:revoke"],
    meta: {
      title: "ọjà - Manage User Permissions",
      noIndex: true,
    },
  },
  // Group Management
  {
    path: AppHref.groupsRoute,
    element: <GroupList />,
    permissions: ["groups:read"],
    meta: {
      title: "ọjà - Groups",
      description: "Manage groups",
      canonical: `${window.location.origin}${AppHref.groupsRoute}`,
    },
  },
  {
    path: "/groups/:groupId",
    element: <GroupDetail />,
    permissions: ["groups:read"],
    meta: {
      title: "ọjà - Group Detail",
      noIndex: true,
    },
  },
  {
    path: "/groups/:groupId/membership",
    element: <ManageGroupMembership />,
    permissions: ["groups:update"],
    meta: {
      title: "ọjà - Manage Group Membership",
      noIndex: true,
    },
  },
  {
    path: "/groups/:groupId/permissions",
    element: <ManageGroupPermissions />,
    permissions: ["permissions:grant", "permissions:revoke"],
    meta: {
      title: "ọjà - Manage Group Permissions",
      noIndex: true,
    },
  },
  {
    path: AppHref.createGroupRoute,
    element: <CreateGroup />,
    permissions: ["groups:create"],
    meta: {
      title: "ọjà - Create Group",
      description: "Create a new group",
      canonical: `${window.location.origin}${AppHref.createGroupRoute}`,
    },
  },
  {
    path: "/groups/:groupId/edit",
    element: <EditGroup />,
    permissions: ["groups:update"],
    meta: {
      title: "ọjà - Edit Group",
      noIndex: true,
    },
  },
  // Storefronts
  {
    path: AppHref.storefrontsRoute,
    element: <StorefrontList />,
    permissions: ["storefronts:read"],
    meta: {
      title: "ọjà - Storefronts",
      description: "Manage storefronts",
      canonical: `${window.location.origin}${AppHref.storefrontsRoute}`,
    },
  },
  {
    path: AppHref.createStorefrontRoute,
    element: <CreateStorefront />,
    permissions: ["storefronts:create"],
    meta: {
      title: "ọjà - Create Storefront",
      description: "Create a new storefront",
      canonical: `${window.location.origin}${AppHref.createStorefrontRoute}`,
    },
  },
  {
    path: "/storefronts/:storeId/edit",
    element: <EditStorefront />,
    permissions: ["storefronts:update"],
    meta: {
      title: "ọjà - Edit Storefront",
      noIndex: true,
    },
  },
  {
    path: "/storefronts/:storeId/products",
    element: <StorefrontProducts />,
    permissions: ["storefronts:update"],
    meta: {
      title: "ọjà - Storefront Products",
      noIndex: true,
    },
  },
  {
    path: "/storefronts/:storeId/orders",
    element: <StorefrontOrders />,
    permissions: ["orders:read"],
    meta: {
      title: "ọjà - Storefront Orders",
      description: "Manage storefront orders",
      noIndex: true,
    },
  },
  {
    path: "/storefronts/:storeId/orders/:orderId",
    element: <StorefrontOrderDetail />,
    permissions: ["orders:read"],
    meta: {
      title: "ọjà - Order Detail",
      noIndex: true,
    },
  },
  // Orders
  {
    path: AppHref.ordersRoute,
    element: <OrdersPage />,
    permissions: ["orders:read"],
    meta: {
      title: "ọjà - Orders",
      description: "Manage orders across storefronts",
      canonical: `${window.location.origin}${AppHref.ordersRoute}`,
    },
  },
  // Analytics & marketing
  {
    path: AppHref.analyticsRoute,
    element: <AnalyticsPage />,
    permissions: ["analytics:read"],
    meta: {
      title: "ọjà - Analytics",
      description: "Sales, products, and shopper behavior",
      canonical: `${window.location.origin}${AppHref.analyticsRoute}`,
    },
  },
  {
    path: AppHref.channelsRoute,
    element: <ChannelsPage />,
    permissions: ["marketing:read"],
    meta: {
      title: "ọjà - Channels",
      description: "Email broadcasts, social share kits, and connected channels",
      canonical: `${window.location.origin}${AppHref.channelsRoute}`,
    },
  },
  {
    path: AppHref.mailingListRoute,
    element: <ChannelsPage />,
    permissions: ["marketing:read"],
    meta: {
      title: "ọjà - Channels",
      description: "Email broadcasts, social share kits, and audience",
      canonical: `${window.location.origin}${AppHref.mailingListRoute}`,
    },
  },
  {
    path: AppHref.promotionsRoute,
    element: <PromotionsPage />,
    permissions: ["promotions:read"],
    meta: {
      title: "ọjà - Promotions",
      description: "Manage coupons and referral codes",
      canonical: `${window.location.origin}${AppHref.promotionsRoute}`,
    },
  },
  {
    path: AppHref.supportRoute,
    element: <SupportPage />,
    permissions: ["orders:read"],
    meta: {
      title: "ọjà - Support",
      description: "Customer support inbox across storefronts",
      canonical: `${window.location.origin}${AppHref.supportRoute}`,
    },
  },
  // Customers
  {
    path: AppHref.customersRoute,
    element: <CustomersPage />,
    permissions: ["customers:read"],
    meta: {
      title: "ọjà - Customers",
      description: "Manage customers across storefronts",
      canonical: `${window.location.origin}${AppHref.customersRoute}`,
    },
  },
  {
    path: "/storefronts/:storeId/customers",
    element: <CustomersPage />,
    permissions: ["customers:read"],
    meta: {
      title: "ọjà - Storefront Customers",
      description: "Manage customers for a storefront",
      noIndex: true,
    },
  },
  // Products
  {
    path: AppHref.productsRoute,
    element: <ProductList />,
    permissions: ["products:read"],
    meta: {
      title: "ọjà - Products",
      description: "Manage products",
      canonical: `${window.location.origin}${AppHref.productsRoute}`,
    },
  },
  {
    path: AppHref.createProductRoute,
    element: <CreateProduct />,
    permissions: ["products:create"],
    meta: {
      title: "ọjà - Create Product",
      description: "Create a new product",
      canonical: `${window.location.origin}${AppHref.createProductRoute}`,
    },
  },
  {
    path: "/products/:productId/edit",
    element: <EditProduct />,
    permissions: ["products:update"],
    meta: {
      title: "ọjà - Edit Product",
      noIndex: true,
    },
  },
  {
    path: "/products/:productId",
    element: <ProductDetail />,
    permissions: ["products:read"],
    meta: {
      title: "ọjà - Product Detail",
      description: "View product details",
    },
  },
  // Billing
  {
    path: AppHref.billingRoute,
    element: <BillingPage />,
    permissions: ["billing:read"],
    meta: {
      title: "ọjà - Billing & Plans",
      description: "Manage subscription tier and usage",
      canonical: `${window.location.origin}${AppHref.billingRoute}`,
    },
  },
];

export const standaloneProtectedRoutes: RouteConfig[] = [
  {
    path: "/storefronts/:storeId/designer",
    element: <StorefrontDesigner />,
    permissions: ["storefronts:update"],
    meta: {
      title: "ọjà - Storefront Studio",
      noIndex: true,
    },
  },
];

export const errorRoutes: RouteConfig[] = [
  {
    path: AppHref.unauthorizedRoute,
    element: <ErrorPage />,
    meta: { title: "ọjà - Unauthorized", description: "Unauthorized access" },
  },
  {
    path: AppHref.forbiddenRoute,
    element: <ErrorPage />,
    meta: { title: "ọjà - Forbidden", description: "Forbidden access" },
  },
  {
    path: AppHref.notFoundRoute,
    element: <ErrorPage />,
    meta: { title: "ọjà - Not Found", description: "Page not found" },
  },
  {
    path: AppHref.serverErrorRoute,
    element: <ErrorPage />,
    meta: { title: "ọjà - Server Error", description: "Server error" },
  },
];
