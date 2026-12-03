import React, { createContext, useContext, useState } from 'react';
import { api } from '../services/api';

const USER_SESSION_KEY = 'risklens_user_session_v1';

const AuthContext = createContext(null);

function loadSession() {
  try {
    const localData = localStorage.getItem(USER_SESSION_KEY);
    if (localData) return JSON.parse(localData);
    const sessionData = sessionStorage.getItem(USER_SESSION_KEY);
    if (sessionData) return JSON.parse(sessionData);
  } catch {
    // ignore storage errors
  }
  return null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSession);

  function saveSession(userObj, remember = true) {
    setUser(userObj);
    try {
      localStorage.removeItem(USER_SESSION_KEY);
      sessionStorage.removeItem(USER_SESSION_KEY);
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem(USER_SESSION_KEY, JSON.stringify(userObj));
    } catch {
      // ignore storage errors
    }
  }

  async function login({ email, password, remember = true, backendOnline }) {
    if (backendOnline) {
      const res = await api.loginUser(email, password);
      const userObj = {
        fullName: res.full_name,
        email: res.email,
        role: res.role,
        token: res.access_token,
        isDemoSession: false,
      };
      saveSession(userObj, remember);
      return userObj;
    }

    // Fallback local demo session when backend is offline
    const cleanEmail = email.trim().toLowerCase();
    const derivedName = cleanEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const userObj = {
      fullName: derivedName || 'Demo User',
      email: cleanEmail,
      role: 'user',
      token: '',
      isDemoSession: true,
    };
    saveSession(userObj, remember);
    return userObj;
  }

  async function register({ fullName, email, password, remember = true, backendOnline }) {
    if (backendOnline) {
      const res = await api.registerUser(fullName, email, password);
      const userObj = {
        fullName: res.full_name,
        email: res.email,
        role: res.role,
        token: res.access_token,
        isDemoSession: false,
      };
      saveSession(userObj, remember);
      return userObj;
    }

    const userObj = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role: 'user',
      token: '',
      isDemoSession: true,
    };
    saveSession(userObj, remember);
    return userObj;
  }

  function loginDemoUser() {
    const userObj = {
      fullName: 'Demo User',
      email: 'demo@risklens.local',
      role: 'user',
      token: '',
      isDemoSession: true,
    };
    saveSession(userObj, true);
    return userObj;
  }

  function logout() {
    setUser(null);
    try {
      localStorage.removeItem(USER_SESSION_KEY);
      sessionStorage.removeItem(USER_SESSION_KEY);
    } catch {
      // ignore
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        login,
        register,
        loginDemoUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
