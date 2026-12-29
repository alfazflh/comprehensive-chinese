'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { translate, type Language } from '@/lib/i18n'

type TranslationKey = Parameters<typeof translate>[1]
type LanguageContextValue = {
  language: Language
  toggleLanguage: () => void
  t: (key: TranslationKey, values?: Record<string, string | number>) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)
const LANGUAGE_STORAGE_KEY = 'comprehensive-chinese-language'
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getLanguageSnapshot(): Language {
  return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'en' ? 'en' : 'id'
}

function getServerLanguageSnapshot(): Language {
  return 'id'
}

function saveLanguage(language: Language) {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  listeners.forEach((listener) => listener())
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribe, getLanguageSnapshot, getServerLanguageSnapshot)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const toggleLanguage = useCallback(() => {
    saveLanguage(language === 'id' ? 'en' : 'id')
  }, [language])
  const t = useCallback(
    (key: TranslationKey, values?: Record<string, string | number>) => translate(language, key, values),
    [language],
  )
  const value = useMemo(() => ({ language, toggleLanguage, t }), [language, t, toggleLanguage])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used within LanguageProvider.')
  return context
}
