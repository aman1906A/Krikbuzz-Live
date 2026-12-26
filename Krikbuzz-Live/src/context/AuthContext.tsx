import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser, UserStats } from '../types';
import { api } from '../services/api';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  stats: UserStats | null;
  hasAdmin: boolean;
  isAuthModalOpen: boolean;
  authModalMode: 'login' | 'signup' | 'admin';
  openAuthModal: (mode?: 'login' | 'signup' | 'admin') => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  claimAdmin: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Hold JWT Bearer token strictly in React memory (never persisted to localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | 'admin'>('login');

  useEffect(() => {
    api
      .adminStatus()
      .then((res) => setHasAdmin(res.hasAdmin))
      .catch(() => {
        // Ignore transient failure
      });
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.me(token);
      setUser(res.user);
      setStats(res.stats);
    } catch {
      // Token invalid or expired
      setToken(null);
      setUser(null);
      setStats(null);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      void refreshProfile();
    }
  }, [token, refreshProfile]);

  const openAuthModal = useCallback((mode: 'login' | 'signup' | 'admin' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    setIsAuthModalOpen(false);
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.signup({ name, email, password });
    setToken(res.token);
    setUser(res.user);
    setIsAuthModalOpen(false);
  }, []);

  const claimAdmin = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.claimAdmin({ name, email, password });
    setToken(res.token);
    setUser(res.user);
    setHasAdmin(true);
    setIsAuthModalOpen(false);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setStats(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        stats,
        hasAdmin,
        isAuthModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        login,
        signup,
        claimAdmin,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
