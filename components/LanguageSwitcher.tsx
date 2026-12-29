'use client'

import { useLanguage } from '@/components/LanguageProvider'

export default function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { language, toggleLanguage, t } = useLanguage()

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={t(language === 'id' ? 'language.switchToEnglish' : 'language.switchToIndonesian')}
      title={t(language === 'id' ? 'language.switchToEnglish' : 'language.switchToIndonesian')}
      className={`min-h-11 min-w-14 cursor-pointer rounded-xl border border-emerald-900/20 px-3 py-2 text-sm font-bold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${className}`}
    >
      {language.toUpperCase()}
    </button>
  )
}
