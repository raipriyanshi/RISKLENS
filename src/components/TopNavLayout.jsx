import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  FileBarChart2,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  User,
  Video,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/analyze/image', label: 'Image Analysis', icon: ImageIcon },
  { to: '/analyze/video', label: 'Video Analysis', icon: Video },
  { to: '/analyze/url', label: 'URL Checker', icon: Link2 },
  { to: '/history', label: 'Analysis History', icon: History },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/profile', label: 'User Profile', icon: User },
];

export default function TopNavLayout() {
  const { currentUser, logout } = useAuth();
  const { theme, toggleTheme, backendOnline } = useApp();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-upper">
          <NavLink to="/dashboard" className="brand-link">
            <BrandLogo showSubtitle />
          </NavLink>

          <div className="topbar-actions">
            <span
              className="mode-pill"
              title={
                backendOnline
                  ? 'Connected to FastAPI backend server'
                  : 'Running deterministic client-side rule engine (FastAPI offline)'
              }
            >
              <span className={`mode-dot ${backendOnline ? 'online' : ''}`} />
              {backendOnline ? 'FastAPI Connected' : 'Client Rule Engine'}
            </span>

            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <NavLink to="/profile" className="chip" style={{ textDecoration: 'none' }}>
              <User size={13} />
              <span>{currentUser?.fullName || 'Analyst'}</span>
            </NavLink>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
              title="Sign out of RISKLENS"
            >
              <LogOut size={14} />
              <span>Logout</span>
            </button>

            <button
              type="button"
              className="btn-icon mobile-menu-btn"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Top Navigation Tabs */}
        <nav className="topbar-tabs-wrap" aria-label="Primary navigation">
          <div className="topbar-tabs">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `top-tab ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav className="mobile-drawer" aria-label="Mobile navigation">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `top-tab ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} />
                <span>{label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              className="top-tab top-tab-logout"
              style={{ width: '100%', marginTop: 4 }}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </nav>
        )}
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>RISKLENS — Rule-Based Multimodal Phishing Detection System (No AI/ML Classification)</span>
          <span>Deterministic Rule Engine v1.0 · Absence of triggers does not certify content as genuine</span>
        </div>
      </footer>
    </div>
  );
}
