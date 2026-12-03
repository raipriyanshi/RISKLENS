import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_BLACKLIST_DOMAINS,
  DEFAULT_RULES,
  DEFAULT_SUSPICIOUS_KEYWORDS,
  DEFAULT_SYSTEM_CONFIG,
  DEFAULT_TRUSTED_DOMAINS,
  SAMPLE_DEMO_ANALYSES,
} from '../data/defaultConfig';
import { checkBackendHealth } from '../services/apiClient';

const THEME_KEY = 'risklens_theme_v1';
const ANALYSES_KEY = 'risklens_analyses_v1';
const CONFIG_KEY = 'risklens_rule_config_v1';
const ACTIVITY_KEY = 'risklens_activity_v1';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'light');

  const [analyses, setAnalyses] = useState(() => {
    try {
      const saved = localStorage.getItem(ANALYSES_KEY);
      return saved ? JSON.parse(saved) : SAMPLE_DEMO_ANALYSES;
    } catch {
      return SAMPLE_DEMO_ANALYSES;
    }
  });

  const [ruleConfig, setRuleConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(CONFIG_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      rules: DEFAULT_RULES,
      trustedDomains: DEFAULT_TRUSTED_DOMAINS,
      blacklistDomains: DEFAULT_BLACKLIST_DOMAINS,
      suspiciousKeywords: DEFAULT_SUSPICIOUS_KEYWORDS,
      systemConfig: DEFAULT_SYSTEM_CONFIG,
    };
  });

  const [activityLog, setActivityLog] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVITY_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      {
        id: 'ACT-1',
        timestamp: new Date().toISOString(),
        actor: 'System',
        action: 'Rule engine initialized with 16 deterministic phishing rules.',
      },
    ];
  });

  const [backendOnline, setBackendOnline] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(ANALYSES_KEY, JSON.stringify(analyses));
  }, [analyses]);

  useEffect(() => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(ruleConfig));
  }, [ruleConfig]);

  useEffect(() => {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activityLog));
  }, [activityLog]);

  const refreshBackendHealth = async () => {
    const res = await checkBackendHealth(ruleConfig.systemConfig?.backendUrl);
    setBackendOnline(res.online);
    return res.online;
  };

  useEffect(() => {
    refreshBackendHealth();
  }, [ruleConfig.systemConfig?.backendUrl]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const logActivity = (actor, action) => {
    setActivityLog((prev) => [
      { id: `ACT-${Date.now()}`, timestamp: new Date().toISOString(), actor, action },
      ...prev.slice(0, 49),
    ]);
  };

  const addAnalysis = (record) => {
    setAnalyses((prev) => [record, ...prev]);
    logActivity(
      record.submittedBy || 'Analyst',
      `Completed ${record.inputType.toUpperCase()} analysis (${record.id}) -> ${record.classificationLabel}`
    );
  };

  const deleteAnalysis = (id, actor = 'Analyst') => {
    setAnalyses((prev) => prev.filter((item) => item.id !== id));
    logActivity(actor, `Deleted analysis record ${id}.`);
  };

  const updateRuleConfig = (updater, actor = 'Administrator', summary = 'Updated detection configuration') => {
    setRuleConfig((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    logActivity(actor, summary);
  };

  const resetDefaults = (actor = 'Administrator') => {
    setRuleConfig({
      rules: DEFAULT_RULES,
      trustedDomains: DEFAULT_TRUSTED_DOMAINS,
      blacklistDomains: DEFAULT_BLACKLIST_DOMAINS,
      suspiciousKeywords: DEFAULT_SUSPICIOUS_KEYWORDS,
      systemConfig: DEFAULT_SYSTEM_CONFIG,
    });
    logActivity(actor, 'Restored default detection rules, threat lists, and upload limits.');
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        analyses,
        addAnalysis,
        deleteAnalysis,
        ruleConfig,
        updateRuleConfig,
        resetDefaults,
        activityLog,
        logActivity,
        backendOnline,
        refreshBackendHealth,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
