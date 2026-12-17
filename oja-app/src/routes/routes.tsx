import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AppHref } from "./constants";
import {
  errorRoutes,
  protectedRoutes,
  publicRoutes,
  standaloneProtectedRoutes,
} from "./config";
import { lazy } from "react";

const StorefrontPreviewPage = lazy(
  () => import("@/pages/dashboard/storefronts/StorefrontPreviewPage"),
);
const LandingPage = lazy(() => import("@/pages/LandingPage"));
const DashboardHome = lazy(() => import("@/pages/dashboard/Home"));
import { PermissionRoute } from "@/components/guards/PermissionRoute";
import { ProtectedRoute } from "@/components/guards/ProtectedRoute";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicRoute } from "@/components/guards/PublicRoute";
import { useAuth } from "@/hooks/useAuth";
import { getRouteLabel } from "@/lib/getRouteLabel";
import { Suspense } from "react";
import { AppLoader } from "@/components/loaders/AppLoader";
import { AppMeta } from "@/components/meta/AppMeta";
import { usePageMeta } from "@/hooks/usePageMeta";

function RootGate() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <AppLoader text="Authenticating..." />
      </div>
    );
  }

  return isAuthenticated ? <DashboardLayout /> : <LandingPage />;
}

export default function AppRoutes() {
  const meta = usePageMeta();
  const location = useLocation();

  const label = getRouteLabel(location.pathname);

  return (
    <>
      {meta && <AppMeta {...meta} />}

      <Suspense fallback={<AppLoader path={label} />}>
        <Routes>
          {/* Root route: public landing page when signed out, dashboard home when signed in */}
          <Route path={AppHref.dashboardHomeRoute} element={<RootGate />}>
            <Route index element={<DashboardHome />} />
          </Route>

          {/* Public routes */}
          <Route element={<PublicRoute />}>
            {publicRoutes.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={route.element}
              />
            ))}
          </Route>

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              {protectedRoutes
                .filter((route) => route.path !== AppHref.dashboardHomeRoute)
                .map((route) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={
                    route.permissions ? (
                      <PermissionRoute permissions={route.permissions}>
                        {route.element}
                      </PermissionRoute>
                    ) : (
                      route.element
                    )
                  }
                />
              ))}
            </Route>

            {/* Standalone full-screen routes rendered OUTSIDE DashboardLayout */}
            {standaloneProtectedRoutes.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={
                  route.permissions ? (
                    <PermissionRoute permissions={route.permissions}>
                      {route.element}
                    </PermissionRoute>
                  ) : (
                    route.element
                  )
                }
              />
            ))}

            {/* Standalone full-screen storefront preview — renders OUTSIDE the
                dashboard layout so it is never clipped by the main nav */}
            <Route
              path="/storefronts/:storeId/preview"
              element={
                <PermissionRoute permissions={["storefronts:update"]}>
                  <StorefrontPreviewPage />
                </PermissionRoute>
              }
            />
          </Route>

          {/* Error routes */}
          {errorRoutes.map((route) => (
            <Route key={route.path} path={route.path} element={route.element} />
          ))}

          {/* Catch all */}
          <Route
            path="*"
            element={
              <Navigate
                to={AppHref.notFoundRoute}
                replace
                state={{ from: location.pathname }}
              />
            }
          />
        </Routes>
      </Suspense>
    </>
  );
}
