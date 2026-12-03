import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { HomeAnalyzePage } from './pages/HomeAnalyzePage';
import { ReportPage } from './pages/ReportPage';
import { HistoryPage } from './pages/HistoryPage';
import { DashboardPage } from './pages/DashboardPage';
import { RulesPage } from './pages/RulesPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AuthPage } from './pages/AuthPage';
import { api } from './services/api';

export function App() {
  const [backendOnline, setBackendOnline] = useState(false);
  const [publicLimits, setPublicLimits] = useState(null);

  async function refreshConfig() {
    try {
      await api.health();
      setBackendOnline(true);
      const limits = await api.getPublicConfig();
      setPublicLimits(limits);
    } catch {
      setBackendOnline(false);
    }
  }

  useEffect(() => {
    refreshConfig();
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar backendOnline={backendOnline} />
          <main className="main-container">
            <Routes>
              <Route
                path="/"
                element={<HomeAnalyzePage publicLimits={publicLimits} backendOnline={backendOnline} />}
              />
              <Route path="/login" element={<AuthPage initialMode="login" backendOnline={backendOnline} />} />
              <Route path="/signup" element={<AuthPage initialMode="signup" backendOnline={backendOnline} />} />
              <Route path="/report/:id" element={<ReportPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/rules" element={<RulesPage />} />
              <Route path="/admin" element={<AdminSettingsPage onConfigUpdated={refreshConfig} />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="footer">
            <div className="footer-inner">
              <span>RiskLens — Rule-Based Phishing Detection System</span>
              <span>Decision-support screening only · Not a guarantee or substitute for expert review</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
