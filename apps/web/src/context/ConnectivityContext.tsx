import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

interface ConnectivityValue {
  online: boolean;
}

const ConnectivityContext = createContext<ConnectivityValue | null>(null);

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState<boolean>(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return <ConnectivityContext.Provider value={{ online }}>{children}</ConnectivityContext.Provider>;
}

export function useConnectivity(): ConnectivityValue {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) throw new Error('useConnectivity must be used inside ConnectivityProvider');
  return ctx;
}

export function useOnlineEffect(effect: () => void): void {
  const { online } = useConnectivity();
  useEffect(() => {
    if (online) effect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);
}

export function useReconnect(callback: () => void): void {
  const handler = useCallback(() => callback(), [callback]);
  useOnlineEffect(handler);
}
