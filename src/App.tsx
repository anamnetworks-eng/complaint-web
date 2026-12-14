/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RequireRole } from './components/RequireRole';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { HomePage } from './pages/public/HomePage';
import { InternetServicesPage } from './pages/public/InternetServicesPage';
import { CctvServicesPage } from './pages/public/CctvServicesPage';
import { ShopPage } from './pages/public/ShopPage';
import { ProductDetailsPage } from './pages/public/ProductDetailsPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { CustomerPortal } from './pages/customer/CustomerPortal';
import { TechnicianPortal } from './pages/technician/TechnicianPortal';
import { AdminPortal } from './pages/admin/AdminPortal';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Public Website */}
              <Route path="/" element={<HomePage />} />
              <Route path="/internet" element={<InternetServicesPage />} />
              <Route path="/cctv" element={<CctvServicesPage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/shop/:productId" element={<ProductDetailsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />

              {/* Authentication */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Role-Protected Portals */}
              <Route
                path="/customer/*"
                element={
                  <RequireRole allowedRoles={['customer']}>
                    <CustomerPortal />
                  </RequireRole>
                }
              />
              <Route
                path="/technician/*"
                element={
                  <RequireRole allowedRoles={['technician']}>
                    <TechnicianPortal />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <RequireRole allowedRoles={['admin']}>
                    <AdminPortal />
                  </RequireRole>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
