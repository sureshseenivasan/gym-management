import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AdminUser, AuthStatus } from '../types/gym';
import { apiFetch, setAuthToken, setUnauthorizedHandler } from '../utils/api';

interface AuthContextValue {
  admin: AdminUser | null;
  status: AuthStatus | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  setupAdmin: (payload: {
    username: string;
    email: string;
    fullName: string;
    gymName: string;
    password: string;
    recoveryKey: string;
  }) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  setAdminDirect: (admin: AdminUser, token?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setAuthToken(null);
    setAdmin(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setAdmin(null);
    });
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const s = await apiFetch<AuthStatus>('/api/auth/status');
      setStatus(s);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiFetch<{ token: string; admin: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthToken(res.token);
    setAdmin(res.admin);
    setStatus((prev) => (prev ? { ...prev, gymName: res.admin.gymName } : prev));
  }, []);

  const setupAdmin = useCallback(
    async (payload: {
      username: string;
      email: string;
      fullName: string;
      gymName: string;
      password: string;
      recoveryKey: string;
    }) => {
      const res = await apiFetch<{ token: string; admin: AdminUser }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setAdmin(res.admin);
      setStatus((prev) => (prev ? { ...prev, needsSetup: false, gymName: res.admin.gymName } : prev));
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    const res = await apiFetch<{ admin: AdminUser }>('/api/auth/me');
    setAdmin(res.admin);
    setStatus((prev) => (prev ? { ...prev, gymName: res.admin.gymName } : prev));
  }, []);

  const setAdminDirect = useCallback((nextAdmin: AdminUser, nextToken?: string) => {
    if (nextToken) {
      setAuthToken(nextToken);
    }
    setAdmin(nextAdmin);
    setStatus((prev) => (prev ? { ...prev, gymName: nextAdmin.gymName } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        admin,
        status,
        loading,
        login,
        setupAdmin,
        logout,
        refreshProfile,
        refreshStatus: loadStatus,
        setAdminDirect,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
