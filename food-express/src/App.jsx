import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";

// Customer pages
import Home from "./components/pages/customer/home";
import RestaurantMenu from "./components/pages/customer/restaurantMenu";
import Checkout from "./components/pages/customer/checkout";
import OrderTracking from "./components/pages/customer/orderTracking";
import OrderHistory from "./components/pages/customer/orderHistory";
import Login from "./components/pages/customer/login";
import Register from "./components/pages/customer/register";

// Restaurant owner pages
import OwnerDashboard from "./components/pages/restaurant/ownerDashboard";
import ManageMenu from "./components/pages/restaurant/manageMenu";
import RestaurantOrders from "./components/pages/restaurant/restaurantOrders";

// Rider pages
import RiderDashboard from "./components/pages/rider/riderDashboard";
import AssignedDeliveries from "./components/pages/rider/assignedDeliveries";

// Admin pages
import AdminDashboard from "./components/pages/admin/adminDashboard";
import AdminOnboarding from "./components/pages/admin/adminOnBoarding";
import AdminOrders from "./components/pages/admin/adminOrders";

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        {/* Customer Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/menu" element={<RestaurantMenu />} />
        <Route path="/menu/:restaurantId" element={<RestaurantMenu />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/tracking" element={<OrderTracking />} />
        <Route path="/tracking/:orderId" element={<OrderTracking />} />
        <Route path="/history" element={<OrderHistory />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Restaurant Owner Routes */}
        <Route path="/owner" element={<OwnerDashboard />} />
        <Route path="/owner/menu" element={<ManageMenu />} />
        <Route path="/owner/orders" element={<RestaurantOrders />} />

        {/* Rider Routes */}
        <Route path="/rider" element={<RiderDashboard />} />
        <Route path="/rider/deliveries" element={<AssignedDeliveries />} />

        {/* Admin Routes */}
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/onboarding" element={<AdminOnboarding />} />
        <Route path="/admin/orders" element={<AdminOrders />} />

        {/* Fallback for unknown paths */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}