import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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
  LogIn,
  UserPlus,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';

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
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const initials = (user?.fullName || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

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

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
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

          {!isAuthenticated ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <NavLink to="/login" className="btn btn-secondary btn-sm">
                <LogIn size={14} />
                <span>Log In</span>
              </NavLink>
              <NavLink to="/signup" className="btn btn-primary btn-sm">
                <UserPlus size={14} />
                <span>Sign Up</span>
              </NavLink>
            </div>
          ) : (
            <div className="profile-menu-wrap" ref={menuRef}>
              <button
                type="button"
                className="profile-trigger"
                onClick={() => setProfileOpen((o) => !o)}
              >
                <span className="avatar-circle">{initials || 'RL'}</span>
                <span style={{ maxWidth: 95, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.fullName}
                </span>
                <ChevronDown size={14} color="#64748B" />
              </button>
              {profileOpen && (
                <div className="profile-dropdown">
                  <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid var(--color-border)', marginBottom: 4 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{user.fullName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-secondary)', wordBreak: 'break-all' }}>
                      {user.email}
                    </div>
                    {user.isDemoSession && (
                      <span className="badge badge-warning" style={{ marginTop: 6 }}>
                        Demo Session
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      navigate('/login');
                    }}
                  >
                    <LogOut size={15} />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          )}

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
        {!isAuthenticated && (
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <NavLink to="/login" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => setMobileOpen(false)}>
              Log In
            </NavLink>
            <NavLink to="/signup" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => setMobileOpen(false)}>
              Sign Up
            </NavLink>
          </div>
        )}
      </nav>
    </header>
  );
}
