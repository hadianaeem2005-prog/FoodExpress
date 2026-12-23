import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import { AuthProvider } from "./context/AuthContext";
import { getHomeRouteForRole, useAuth } from "./context/authStore";
import { CartProvider } from "./context/CartContext";

// Customer pages
import Home from "./components/pages/customer/home";
import RestaurantMenu from "./components/pages/customer/restaurantMenu";
import Checkout from "./components/pages/customer/checkout";
import OrderTracking from "./components/pages/customer/orderTracking";
import OrderHistory from "./components/pages/customer/orderHistory";
import Reviews from "./components/pages/customer/reviews";
import Login from "./components/pages/customer/login";
import Register from "./components/pages/customer/register";
import VerifyEmail from "./components/pages/customer/verifyEmail";
import ForgotPassword from "./components/pages/customer/forgotPassword";

// Restaurant owner pages
import OwnerDashboard from "./components/pages/restaurant/ownerDashboard";
import ManageMenu from "./components/pages/restaurant/manageMenu";
import RestaurantOrders from "./components/pages/restaurant/restaurantOrders";

// Rider pages
import RiderDashboard from "./components/pages/rider/riderDashBoard";
import AssignedDeliveries from "./components/pages/rider/assignedDeliveries";

// Admin pages
import AdminDashboard from "./components/pages/admin/adminDashboard";
import AdminOnboarding from "./components/pages/admin/adminOnBoarding";
import AdminOrders from "./components/pages/admin/adminOrders";

function AuthLoadingScreen() {
  return (
    <div
      style={{
        minHeight: "80vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-muted)",
        fontSize: "14px",
      }}
    >
      Checking session...
    </div>
  );
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (user) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  return children;
}

function FallbackRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}

function RoleThemeShell({ children }) {
  const { user } = useAuth();
  const activeRole = user?.role || "customer";

  useEffect(() => {
    document.documentElement.setAttribute("data-role", activeRole);
  }, [activeRole]);

  return (
    <div className="fe-role-shell" data-role={activeRole}>
      {children}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <RoleThemeShell>
            <Navbar />
            <Routes>
            {/* Public Auth Routes */}
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <Login />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <Register />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/verify-email"
              element={
                <PublicOnlyRoute>
                  <VerifyEmail />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPassword />
                </PublicOnlyRoute>
              }
            />

            {/* Customer Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <Home />
                </ProtectedRoute>
              }
            />
            <Route
              path="/menu"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <RestaurantMenu />
                </ProtectedRoute>
              }
            />
            <Route
              path="/menu/:restaurantId"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <RestaurantMenu />
                </ProtectedRoute>
              }
            />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <Checkout />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tracking"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <OrderTracking />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tracking/:orderId"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <OrderTracking />
                </ProtectedRoute>
              }
            />
            <Route
              path="/history"
              element={
                <ProtectedRoute allowedRoles={["customer"]}>
                  <OrderHistory />
                </ProtectedRoute>
              }
            />

            {/* Shared Reviews Route (all authenticated roles) */}
            <Route
              path="/reviews"
              element={
                <ProtectedRoute>
                  <Reviews />
                </ProtectedRoute>
              }
            />

            {/* Restaurant Owner Routes */}
            <Route
              path="/owner"
              element={
                <ProtectedRoute allowedRoles={["restaurant"]}>
                  <OwnerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/menu"
              element={
                <ProtectedRoute allowedRoles={["restaurant"]}>
                  <ManageMenu />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/orders"
              element={
                <ProtectedRoute allowedRoles={["restaurant"]}>
                  <RestaurantOrders />
                </ProtectedRoute>
              }
            />

            {/* Rider Routes */}
            <Route
              path="/rider"
              element={
                <ProtectedRoute allowedRoles={["rider"]}>
                  <RiderDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rider/deliveries"
              element={
                <ProtectedRoute allowedRoles={["rider"]}>
                  <AssignedDeliveries />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/onboarding"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminOnboarding />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminOrders />
                </ProtectedRoute>
              }
            />

            {/* Fallback for unknown paths */}
            <Route path="*" element={<FallbackRedirect />} />
          </Routes>
          </RoleThemeShell>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
