import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Search,
  History,
  BarChart3,
  BookOpen,
  Settings,
  Info,
  MessageSquare,
  Menu,
  X,
} from 'lucide-react';
import { Logo } from './Logo';

const NAV_LINKS = [
  { to: '/', label: 'Analyze', icon: Search, end: true },
  { to: '/history', label: 'History', icon: History },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/rules', label: 'Rules', icon: BookOpen },
  { to: '/admin', label: 'Admin', icon: Settings },
  { to: '/about', label: 'How It Works', icon: Info },
  { to: '/contact', label: 'Feedback', icon: MessageSquare },
];

export function Navbar({ backendOnline }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="top-navbar">
      <div className="top-navbar-inner">
        <NavLink to="/" className="brand-link" aria-label="RiskLens Home">
          <Logo size={28} />
        </NavLink>

        <nav className="nav-tabs" aria-label="Primary navigation">
          {NAV_LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
            >
              <Icon size={15} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className={`badge ${backendOnline ? 'badge-success' : 'badge-warning'}`}
            title={
              backendOnline
                ? 'FastAPI backend connected'
                : 'FastAPI backend not detected at configured URL'
            }
          >
            {backendOnline ? 'API Connected' : 'API Offline'}
          </span>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      <nav className={`mobile-nav-drawer ${mobileOpen ? 'open' : ''}`} aria-label="Mobile navigation">
        {NAV_LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
