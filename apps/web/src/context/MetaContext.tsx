import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import type { MetaResponse } from '../lib/types';

interface MetaValue {
  meta: MetaResponse | null;
  loading: boolean;
  offline: boolean;
  refresh: () => Promise<void>;
}

const MetaContext = createContext<MetaValue | null>(null);

export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await api.meta();
      setMeta(next);
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (navigator.onLine) void refresh();
    }, 120_000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const value = useMemo(() => ({ meta, loading, offline, refresh }), [meta, loading, offline, refresh]);
  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function useMeta(): MetaValue {
  const ctx = useContext(MetaContext);
  if (!ctx) throw new Error('useMeta must be used inside MetaProvider');
  return ctx;
}
