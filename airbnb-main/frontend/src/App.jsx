import React from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";

// Components
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

// Pages
import HomePage from "./pages/HomePage";
import ExplorePage from "./pages/ExplorePage";
import HomeDetailsPage from "./pages/HomeDetailsPage";
import ReservePage from "./pages/ReservePage";
import FavouritesPage from "./pages/FavouritesPage";
import BookingsPage from "./pages/BookingsPage";
import HostDashboardPage from "./pages/HostDashboardPage";
import AddEditHomePage from "./pages/AddEditHomePage";
import HomeAddedPage from "./pages/HomeAddedPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import StripeCheckoutPage from "./pages/StripeCheckoutPage";
import NotFoundPage from "./pages/NotFoundPage";

function AppContent() {
  const location = useLocation();
  const isDashboardRoute =
    location.pathname.startsWith("/admin") ||
    location.pathname === "/host/host-home-list" ||
    location.pathname === "/host/revenue" ||
    location.pathname.startsWith("/host/dashboard") ||
    location.pathname.startsWith("/stripe-checkout");

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: isDashboardRoute ? "100vh" : "auto",
        minHeight: "100vh",
        maxHeight: isDashboardRoute ? "100vh" : "none",
        overflow: isDashboardRoute ? "hidden" : "visible",
        backgroundColor: "#FFFFFF"
      }}
    >
      {/* Sticky StayNest Nav Header & Mobile Navigation - hidden on full-screen dashboard consoles */}
      {!isDashboardRoute && <Navbar />}

      {/* Main Router Content */}
      <div
        style={{
          flex: "1 1 auto",
          display: "flex",
          flexDirection: "column",
          height: isDashboardRoute ? "100vh" : "auto",
          maxHeight: isDashboardRoute ? "100vh" : "none",
          overflow: isDashboardRoute ? "hidden" : "visible"
        }}
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/home-list" element={<ExplorePage />} />
          <Route path="/home/:homeId" element={<HomeDetailsPage />} />
          <Route path="/homes/:homeId" element={<HomeDetailsPage />} />
          <Route path="/reserve/:homeId" element={<ReservePage />} />
          <Route path="/stripe-checkout" element={<StripeCheckoutPage />} />
          <Route path="/favourite-list" element={<FavouritesPage />} />
          <Route path="/favourites" element={<FavouritesPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/trips" element={<BookingsPage />} />

          {/* Host Portal Routes */}
          <Route path="/host/host-home-list" element={<HostDashboardPage />} />
          <Route path="/host/revenue" element={<HostDashboardPage initialTab="revenue" />} />
          <Route path="/host/addHome" element={<AddEditHomePage />} />
          <Route path="/host/edit-home/:homeId" element={<AddEditHomePage />} />
          <Route path="/host/homeAdded" element={<HomeAddedPage />} />

          {/* Authentication Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* Super Admin Console */}
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/revenue" element={<AdminDashboardPage initialTab="revenue" />} />
          <Route path="/admin" element={<AdminDashboardPage />} />

          {/* 404 Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>

      {/* Global StayNest Footer - hidden on full-screen dashboard consoles */}
      {!isDashboardRoute && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
