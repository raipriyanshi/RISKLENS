import React, { createContext, useContext, useEffect, useState } from 'react';

const USERS_KEY = 'risklens_users_v1';
const SESSION_KEY = 'risklens_session_v1';
const RESET_KEY = 'risklens_reset_token_v1';

const SEEDED_USERS = [
  {
    id: 'usr-analyst-1',
    fullName: 'Aarav Mehta',
    email: 'analyst@risklens.sec',
    password: 'RiskLens@2026',
    role: 'Analyst',
    department: 'Security Operations',
    createdAt: '2026-11-10T09:00:00.000Z',
    notifications: {
      suspiciousAlerts: true,
      weeklyDigest: true,
      incompleteWarnings: true,
    },
  },
  {
    id: 'usr-admin-1',
    fullName: 'Priya Nair',
    email: 'admin@risklens.sec',
    password: 'Admin@2026',
    role: 'Administrator',
    department: 'Threat Intelligence & Rules',
    createdAt: '2026-11-01T08:00:00.000Z',
    notifications: {
      suspiciousAlerts: true,
      weeklyDigest: false,
      incompleteWarnings: true,
    },
  },
];

const AuthContext = createContext(null);

export function validatePasswordStrength(password) {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const valid = Object.values(checks).every(Boolean);
  return { valid, checks };
}

export function AuthProvider({ children }) {
  const [users, setUsers] = useState(() => {
    try {
      const saved = localStorage.getItem(USERS_KEY);
      return saved ? JSON.parse(saved) : SEEDED_USERS;
    } catch {
      return SEEDED_USERS;
    }
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const fromLocal = localStorage.getItem(SESSION_KEY);
      const fromSession = sessionStorage.getItem(SESSION_KEY);
      const raw = fromLocal || fromSession;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }, [users]);

  const persistSession = (user, remember) => {
    const safeUser = { ...user };
    delete safeUser.password;
    setCurrentUser(safeUser);
    if (remember) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
      localStorage.removeItem(SESSION_KEY);
    }
  };

  const login = (email, password, remember = true) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const matched = users.find((u) => u.email.toLowerCase() === cleanEmail && u.password === password);
    if (!matched) {
      return { ok: false, error: 'Invalid email address or password.' };
    }
    persistSession(matched, remember);
    return { ok: true, user: matched };
  };

  const register = ({ fullName, email, password }) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'An account with this email address already exists.' };
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      fullName: fullName.trim(),
      email: cleanEmail,
      password,
      role: 'Analyst',
      department: 'Security Operations',
      createdAt: new Date().toISOString(),
      notifications: {
        suspiciousAlerts: true,
        weeklyDigest: true,
        incompleteWarnings: true,
      },
    };
    setUsers((prev) => [...prev, newUser]);
    persistSession(newUser, true);
    return { ok: true, user: newUser };
  };

  const requestPasswordReset = (email) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const found = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!found) {
      return { ok: false, error: 'No registered account found for that email address.' };
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    sessionStorage.setItem(RESET_KEY, JSON.stringify({ email: cleanEmail, code, expiresAt: Date.now() + 15 * 60 * 1000 }));
    return { ok: true, code, email: cleanEmail };
  };

  const resetPassword = ({ email, code, newPassword }) => {
    const raw = sessionStorage.getItem(RESET_KEY);
    if (!raw) {
      return { ok: false, error: 'Reset session expired. Please request a new reset code.' };
    }
    const parsed = JSON.parse(raw);
    if (parsed.email !== email.trim().toLowerCase() || parsed.code !== code.trim()) {
      return { ok: false, error: 'Verification code does not match.' };
    }
    if (Date.now() > parsed.expiresAt) {
      return { ok: false, error: 'Reset code has expired.' };
    }
    setUsers((prev) => prev.map((u) => (u.email.toLowerCase() === parsed.email ? { ...u, password: newPassword } : u)));
    sessionStorage.removeItem(RESET_KEY);
    return { ok: true };
  };

  const updateProfile = ({ fullName, department, notifications }) => {
    if (!currentUser) return { ok: false, error: 'Not signed in.' };
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              fullName: fullName ?? u.fullName,
              department: department ?? u.department,
              notifications: notifications ?? u.notifications,
            }
          : u
      )
    );
    const updated = {
      ...currentUser,
      fullName: fullName ?? currentUser.fullName,
      department: department ?? currentUser.department,
      notifications: notifications ?? currentUser.notifications,
    };
    const remember = Boolean(localStorage.getItem(SESSION_KEY));
    persistSession(updated, remember);
    return { ok: true };
  };

  const changePassword = (currentPassword, newPassword) => {
    if (!currentUser) return { ok: false, error: 'Not signed in.' };
    const matched = users.find((u) => u.id === currentUser.id);
    if (!matched || matched.password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, password: newPassword } : u)));
    return { ok: true };
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        login,
        register,
        requestPasswordReset,
        resetPassword,
        updateProfile,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
