import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { MESSAGES, MessageKey } from './messages';

/**
 * Interface language. Only UI text is translated; diary content (titles,
 * bodies, tags, custom moods) is never translated.
 */
export type Lang = 'zh-TW' | 'en';

export const LANGUAGES: { value: Lang; label: string }[] = [
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
];

const STORAGE_KEY = 'vellichor_ui_language';

function loadLang(): Lang {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'en' || raw === 'zh-TW') return raw;
  } catch {}
  return 'zh-TW';
}

// Module-level mirror so non-React helpers (api.ts, imageCompressor.ts) can translate too.
let currentLang: Lang = loadLang();

export function getLang(): Lang {
  return currentLang;
}

export function translate(key: MessageKey, vars?: Record<string, string | number>, lang: Lang = currentLang): string {
  // `<key>.one` (when defined) is used for a count of exactly 1, e.g. "1 entry".
  const singular = vars?.count === 1 ? (MESSAGES[lang] as Record<string, string>)[`${key}.one`] : undefined;
  const template = singular ?? MESSAGES[lang][key] ?? MESSAGES['zh-TW'][key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/** BCP 47 locale for Intl date/number formatting. */
export function localeOf(lang: Lang): string {
  return lang === 'en' ? 'en-US' : 'zh-TW';
}

interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  locale: string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(currentLang);

  const setLang = useCallback((next: Lang) => {
    currentLang = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      setLang,
      t: (key, vars) => translate(key, vars, lang),
      locale: localeOf(lang),
    }),
    [lang, setLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <LanguageProvider>');
  return ctx;
}

export type { MessageKey };
