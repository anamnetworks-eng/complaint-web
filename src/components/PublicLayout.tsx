import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { CartDrawer } from './CartDrawer';
import { OfflineIndicator } from './OfflineIndicator';

interface PublicLayoutProps {
  children: React.ReactNode;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const { firebaseUser, role } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const portalHref =
    role === 'admin' ? '/admin' : role === 'technician' ? '/technician' : '/customer';

  const navLinks = [
    { to: '/internet', label: 'Internet' },
    { to: '/cctv', label: 'CCTV' },
    { to: '/shop', label: 'Shop' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0">
            <BrandLogo tone="dark" />
          </Link>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#0891B2] ${
                    isActive ? 'text-[#0891B2] underline underline-offset-8' : 'text-slate-700'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={firebaseUser ? portalHref : '/login'}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132954] transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser ? 'Open Portal' : 'Portal Login'}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2">
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 text-sm font-medium text-slate-700 hover:text-[#0891B2]"
                >
                  {link.label}
                </NavLink>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <Link
                to={firebaseUser ? portalHref : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center rounded-lg bg-[#0B1B3A] px-4 py-2.5 text-sm font-semibold text-white"
              >
                {firebaseUser ? 'Open Portal' : 'Portal Login'}
              </Link>
              <PWAInstallButton variant="light" />
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#0B1B3A] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <BrandLogo tone="light" />
            <p className="text-sm text-slate-300 leading-relaxed">
              Fiber broadband internet, CCTV surveillance engineering, and commercial networking hardware across India.
            </p>
            <div className="pt-1">
              <PWAInstallButton variant="dark" />
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Services</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/internet" className="hover:text-cyan-300 transition-colors">Fiber Internet Plans</Link></li>
              <li><Link to="/cctv" className="hover:text-cyan-300 transition-colors">CCTV Site Survey &amp; Setup</Link></li>
              <li><Link to="/cctv" className="hover:text-cyan-300 transition-colors">Annual Maintenance (AMC)</Link></li>
              <li><Link to="/customer/tickets" className="hover:text-cyan-300 transition-colors">Report a Problem</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Hardware Store</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/shop" className="hover:text-cyan-300 transition-colors">IP &amp; HD CCTV Cameras</Link></li>
              <li><Link to="/shop" className="hover:text-cyan-300 transition-colors">NVRs, DVRs &amp; Surveillance HDDs</Link></li>
              <li><Link to="/shop" className="hover:text-cyan-300 transition-colors">Wi-Fi 6 Routers &amp; PoE Switches</Link></li>
              <li><Link to="/shop" className="hover:text-cyan-300 transition-colors">Cat6 Cables, Racks &amp; Power</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Headquarters</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              142, Network Plaza, Indiranagar 100 Feet Road, Bengaluru 560038
            </p>
            <p className="text-sm text-slate-300 mt-3 tabular-nums">Support: +91 80 4123 7890</p>
            <p className="text-sm text-slate-300 mt-1">Email: support@anamnetworks.com</p>
            <p className="text-xs text-slate-400 mt-3">https://www.anamnetworks.com</p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} Anam Networks. All rights reserved.</span>
            <span>All prices in INR (₹) · Timezone: Asia/Kolkata (IST)</span>
          </div>
        </div>
      </footer>

      <CartDrawer />
      <OfflineIndicator />
    </div>
  );
};
