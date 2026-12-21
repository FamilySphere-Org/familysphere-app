import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ar, type DictKey } from './ar';
import { en } from './en';

export type Locale = 'ar' | 'en';
type Vars = Record<string, string | number>;

interface I18nValue {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  setLocale: (locale: Locale) => void;
  t: (key: DictKey, vars?: Vars) => string;
}

const I18nContext = createContext<I18nValue | null>(null);
const STORAGE_KEY = 'rifd.locale';

export function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'ar' || stored === 'en') return stored;
  } catch {
    // ignore storage errors
  }
  // المنتج عربي أولًا: العربية هي الافتراضية، والإنجليزية اختيار صريح من المستخدم.
  return 'ar';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => detectLocale());
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dir,
      setLocale: (next) => {
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // ignore storage errors
        }
        setLocaleState(next);
      },
      t: (key, vars) => {
        let text: string = (locale === 'ar' ? ar : en)[key] ?? key;
        if (vars) {
          for (const [name, replacement] of Object.entries(vars)) {
            text = text.split(`{${name}}`).join(String(replacement));
          }
        }
        return text;
      },
    }),
    [locale, dir],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export type { DictKey };
