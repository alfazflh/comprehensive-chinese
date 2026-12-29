'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { useLanguage } from '@/components/LanguageProvider'
import MandarinAudioButton from '@/components/MandarinAudioButton'
import { DEVELOPING_CHINESE_VOCABULARY, getLocalizedMeaning, type VocabularyItem } from '@/lib/mandarin-vocabulary'

export default function FlashcardLibrary({ isSignedIn }: { isSignedIn: boolean }) {
  const { language, t } = useLanguage()
  const [lesson, setLesson] = useState<number | 'all'>('all')
  const [properOnly, setProperOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<VocabularyItem | null>(null)
  const vocabulary = DEVELOPING_CHINESE_VOCABULARY

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return vocabulary.filter((item) => {
      if (lesson !== 'all' && item.lesson !== lesson) return false
      if (properOnly && !item.properNoun) return false
      if (!query) return true
      return `${item.hanzi} ${item.pinyin} ${item.meaning} ${item.meaning_id ?? ''}`.toLocaleLowerCase().includes(query)
    })
  }, [lesson, properOnly, search, vocabulary])

  return (
    <main className="min-h-screen bg-[#f6f5ef] text-slate-800">
      <header className="sticky top-0 z-30 border-b border-emerald-950/10 bg-[#f6f5ef]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 sm:gap-3" aria-label={t('home.ariaHome')}>
            <span className="grid size-9 place-items-center rounded-xl bg-[#b44b35] font-serif text-2xl font-black text-white sm:size-10">语</span>
            <span>
              <span className="block font-serif text-sm font-bold text-emerald-950 sm:text-lg">Kartu Mandarin</span>
              <span className="hidden text-xs text-slate-500 sm:block">{t('home.brandTagline')}</span>
            </span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitcher />
            <Link
              href={isSignedIn ? '/dashboard' : '/login'}
              aria-label={isSignedIn ? t('home.dashboard') : t('home.login')}
              className="min-h-11 whitespace-nowrap rounded-full bg-emerald-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 sm:px-4 sm:py-2.5 sm:text-sm"
            >
              <span className="sm:hidden">{isSignedIn ? t('home.dashboardShort') : t('home.loginShort')}</span>
              <span className="hidden sm:inline">{isSignedIn ? t('home.dashboard') : t('home.login')}</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#b44b35]">{t('home.heroEyebrow')}</p>
            <h1 className="max-w-3xl font-serif text-4xl font-black leading-tight text-emerald-950 sm:text-5xl">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
              {t('home.heroBody')}
            </p>
            {language === 'id' && (
              <p className="mt-3 text-sm text-slate-500">{t('home.meaningSource')}</p>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block flex-1 lg:max-w-xl">
              <span className="sr-only">{t('home.searchLabel')}</span>
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('home.searchPlaceholder')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/10"
              />
            </label>
            <button
              type="button"
              onClick={() => setProperOnly((current) => !current)}
              aria-pressed={properOnly}
              className={`rounded-full border px-4 py-2.5 text-sm font-semibold transition ${properOnly ? 'border-[#b44b35] bg-[#b44b35] text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-[#b44b35]'}`}
            >
              {t('home.properNames')} {properOnly ? '✓' : ''}
            </button>
          </div>

          <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setLesson('all')}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${lesson === 'all' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {t('home.allChapters')}
            </button>
            {Array.from({ length: 20 }, (_, index) => index + 1).map((chapter) => (
              <button
                type="button"
                key={chapter}
                onClick={() => setLesson(chapter)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${lesson === chapter ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {t('home.chapter', { chapter })}
              </button>
            ))}
          </div>

          <div className="mb-4 mt-4 flex items-center justify-between text-sm text-slate-500">
            <span>{t('home.cardCount', { count: filtered.length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US') })}</span>
            <span>{t('home.bookCount')}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 px-5 py-16 text-center">
              <p className="font-semibold text-slate-700">{t('home.emptyTitle')}</p>
              <p className="mt-1 text-sm text-slate-500">{t('home.emptyBody')}</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelected(item)}
                  className="group min-h-48 rounded-2xl border border-emerald-950/10 bg-[#fbfcf9] p-5 text-left transition hover:-translate-y-0.5 hover:border-emerald-800/30 hover:bg-emerald-50/50 hover:shadow-md"
                >
                  {item.imageUrl && (
                    <div className="mb-4 aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.hanzi}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-serif text-4xl font-semibold text-emerald-950">{item.hanzi}</span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-900">
                      {item.lesson ? t('home.chapter', { chapter: item.lesson }) : t('home.vocabulary')}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium tracking-wide text-[#b44b35]">{item.pinyin}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{getLocalizedMeaning(item, language)}</p>
                  <p className="mt-5 text-xs font-semibold text-emerald-900 opacity-0 transition group-hover:opacity-100">{t('home.details')} →</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="flashcard-title"
            className="relative w-full max-w-lg rounded-3xl bg-[#fbfcf9] p-7 shadow-2xl sm:p-9"
          >
            <button type="button" onClick={() => setSelected(null)} aria-label={t('home.close')} className="absolute right-5 top-5 rounded-full p-2 text-slate-500 hover:bg-slate-100">✕</button>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">
              {selected.lesson ? t('home.chapter', { chapter: selected.lesson }) : t('home.vocabulary')}{selected.properNoun ? ` · ${t('home.properNoun')}` : ''}
            </p>
            {selected.imageUrl && (
              <div className="mt-5 aspect-[16/10] overflow-hidden rounded-2xl bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selected.imageUrl}
                  alt={selected.hanzi}
                  decoding="async"
                  className="size-full object-cover"
                />
              </div>
            )}
            <h2 id="flashcard-title" className="mt-5 font-serif text-7xl font-semibold text-emerald-950">{selected.hanzi}</h2>
            <p className="mt-3 text-xl font-medium text-[#b44b35]">{selected.pinyin}</p>
            <p className="mt-2 text-lg text-slate-700">{getLocalizedMeaning(selected, language)}</p>
            {selected.partOfSpeech && <p className="mt-5 text-sm text-slate-500">{t('home.partOfSpeech')} {selected.partOfSpeech}</p>}
            {selected.example && <p className="mt-5 rounded-2xl bg-emerald-50 p-4 font-serif text-lg text-emerald-950">{selected.example}</p>}
            <MandarinAudioButton text={selected.hanzi} className="mt-6 rounded-full bg-emerald-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800" />
          </section>
        </div>
      )}
      <footer className="border-t border-emerald-950/10 px-4 py-6 text-center text-xs text-slate-500">
        {t('home.footer')}
      </footer>
    </main>
  )
}
