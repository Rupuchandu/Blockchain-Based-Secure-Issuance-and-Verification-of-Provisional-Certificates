import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { IconMenu, IconShield } from '../components/common/Icons';
import { useAuth, ROLE_HOME_ROUTES } from '../context/AuthContext';

export function PublicLayout() {
  const { user, isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navLinkClass = ({ isActive }) =>
    `text-[15px] font-semibold transition-colors duration-200 ${
      isActive ? 'text-[#0D3B3D]' : 'text-[#5F7A78] hover:text-[#0D3B3D]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#EEF5F2] text-[#0D2B2C]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#D6E5E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[76px] flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-[#0D3B3D] text-[#7FD8C4] flex items-center justify-center shadow-sm">
              <IconShield className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-display text-lg font-bold text-[#0D2B2C] tracking-[-0.02em]">ProCertify</span>
              <span className="hidden sm:inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#DCF5EE] text-[#0B7A60] border border-[#7FD8C4]/50">
                BCovrin / Indy
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <a
              href="/#features"
              className="text-[15px] font-semibold text-[#5F7A78] hover:text-[#0D3B3D] transition-colors"
            >
              Features
            </a>
            <NavLink to="/how-it-works" className={navLinkClass}>
              How It Works
            </NavLink>
            {isAuthenticated ? (
              <Link
                to={ROLE_HOME_ROUTES[user.role] || '/'}
                className="pc-btn pc-btn-coral px-5 py-2.5 text-sm inline-flex items-center"
              >
                Open Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="pc-btn pc-btn-coral px-5 py-2.5 text-sm inline-flex items-center"
              >
                Login
              </Link>
            )}
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-xl text-[#0D2B2C] hover:bg-[#EEF5F2]"
            aria-label="Toggle navigation menu"
          >
            <IconMenu />
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-white border-t border-[#D6E5E0] px-4 py-4 space-y-3">
            <Link to="/" onClick={() => setMobileOpen(false)} className="block text-sm font-semibold text-[#0D2B2C]">
              Home
            </Link>
            <Link
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-semibold text-[#0D2B2C]"
            >
              About
            </Link>
            <a
              href="/#features"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-semibold text-[#0D2B2C]"
            >
              Features
            </a>
            <Link
              to="/how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-semibold text-[#0D2B2C]"
            >
              How It Works
            </Link>
            <Link
              to={isAuthenticated ? ROLE_HOME_ROUTES[user.role] : '/login'}
              onClick={() => setMobileOpen(false)}
              className="pc-btn pc-btn-coral block text-center px-4 py-2.5 text-sm"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Login'}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        <div key={location.pathname} className="animate-page-enter">
          <Outlet />
        </div>
      </main>

      <footer className="bg-[#0D3B3D] text-[#CFE9E2] border-t border-[#145457]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 text-white mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#7FD8C4] text-[#0D2B2C] flex items-center justify-center">
                <IconShield className="w-5 h-5" />
              </div>
              <span className="font-display font-bold text-lg">ProCertify</span>
            </div>
            <p className="text-sm text-[#7FA9A3] max-w-md leading-relaxed">
              Academic Provisional Certificate Issuance and Verification Platform powered by the BCovrin Test Network,
              Hyperledger Indy, Decentralized Identifiers (DIDs), and Verifiable Credentials (VCs).
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-white mb-3">Platform</h4>
            <ul className="space-y-2 text-sm text-[#CFE9E2]">
              <li>
                <Link to="/" className="hover:text-[#7FD8C4] transition">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#7FD8C4] transition">
                  About
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-[#7FD8C4] transition">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#7FD8C4] transition">
                  Passwordless Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-white mb-3">Trust & Privacy</h4>
            <ul className="space-y-2 text-sm text-[#CFE9E2]">
              <li>Zero-PII Ledger Architecture</li>
              <li>VC-Based Passwordless Auth</li>
              <li>BCovrin Test Network & Hyperledger Indy</li>
              <li>
                <Link to="/verify/deep-link" className="hover:text-[#7FD8C4] transition">
                  Deep Link Verification Entry
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#145457] py-4 px-4 sm:px-6 lg:px-8 text-xs text-[#7FA9A3] flex flex-col sm:flex-row items-center justify-between max-w-7xl mx-auto gap-2">
          <span>© {new Date().getFullYear()} ProCertify Academic Credential Platform.</span>
          <span>Powered by Hyperledger Indy & BCovrin Test Network.</span>
        </div>
      </footer>
    </div>
  );
}
