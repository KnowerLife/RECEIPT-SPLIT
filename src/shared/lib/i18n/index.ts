import { createContext, useContext } from 'react';
import { ru } from './ru';
import { en } from './en';

export type Lang = 'ru' | 'en';

export const translations = { ru, en } as const;

export type TKey = keyof typeof translations.ru;

export interface I18n {
  lang: Lang;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
}

export const I18nContext = createContext<I18n>({
  lang: 'ru',
  t: (k) => translations.ru[k],
});

export function useI18n() {
  return useContext(I18nContext);
}

export function makeT(lang: Lang) {
  return (key: TKey, vars?: Record<string, string | number>) => {
    let s: string = translations[lang][key] ?? translations.ru[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}
