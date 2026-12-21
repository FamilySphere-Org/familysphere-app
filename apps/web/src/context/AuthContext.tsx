import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { setLocalScope, transferGuestWorkspace } from '../lib/localDb';
import { refreshSyncStatus, syncNow, type SyncStatus } from '../lib/sync';
import type { User } from '../lib/types';

interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, locale: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: User | null) => void;
  sync: () => Promise<SyncStatus>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then(({ user: current }) => {
        if (!active) return;
        setLocalScope(current?.id ?? null);
        setUser(current);
      })
      .catch(() => {
        if (!active) return;
        setLocalScope(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      void refreshSyncStatus(null);
      return;
    }
    void syncNow(user.id);
    const interval = window.setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') void syncNow(user.id);
    }, 45_000);
    const onOnline = () => void syncNow(user.id);
    const onLocalChange = () => {
      window.setTimeout(() => void syncNow(user.id), 3000);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('rifd:local-change', onLocalChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('rifd:local-change', onLocalChange);
    };
  }, [user, loading]);

  const login = useCallback(async (email: string, password: string) => {
    const { user: next } = await api.login(email, password);
    try {
      await transferGuestWorkspace(next.id);
    } catch {
      // نقل بيانات الزائر اختياري
    }
    setLocalScope(next.id);
    setUser(next);
    return next;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, locale: string) => {
    const { user: next } = await api.register(name, email, password, locale);
    try {
      await transferGuestWorkspace(next.id);
    } catch {
      // نقل بيانات الزائر اختياري
    }
    setLocalScope(next.id);
    setUser(next);
    return next;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // الجلسة قد تكون منتهية بالفعل
    }
    setUser(null);
    setLocalScope(null);
    await refreshSyncStatus(null);
  }, []);

  const refresh = useCallback(async () => {
    const { user: current } = await api.me();
    setUser(current);
  }, []);

  const sync = useCallback(() => syncNow(user?.id ?? null), [user]);

  const value = useMemo<AuthValue>(
    () => ({ user, loading, login, register, logout, refresh, setUser, sync }),
    [user, loading, login, register, logout, refresh, sync],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
