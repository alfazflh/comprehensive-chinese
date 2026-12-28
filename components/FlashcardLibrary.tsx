'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import MandarinAudioButton from '@/components/MandarinAudioButton'
import { importVocabularyHtml } from '@/lib/import-vocabulary-html'
import { isVocabularyItem, SAMPLE_VOCABULARY, type VocabularyItem } from '@/lib/mandarin-vocabulary'

const STORAGE_KEY = 'mandarin-flashcards-html-v1'
const vocabularyListeners = new Set<() => void>()

function subscribeToStoredVocabulary(listener: () => void) {
  vocabularyListeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    vocabularyListeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

function getStoredVocabulary() {
  return window.localStorage.getItem(STORAGE_KEY)
}

function getServerVocabulary() {
  return null
}

function notifyVocabularyChanged() {
  vocabularyListeners.forEach((listener) => listener())
}

export default function FlashcardLibrary({ isSignedIn }: { isSignedIn: boolean }) {
  const storedVocabulary = useSyncExternalStore(
    subscribeToStoredVocabulary,
    getStoredVocabulary,
    getServerVocabulary,
  )
  const [lesson, setLesson] = useState<number | 'all'>('all')
  const [properOnly, setProperOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<VocabularyItem | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const storedDeck = useMemo(() => {
    if (!storedVocabulary) return { items: null, error: '' }
    try {
      const parsed: unknown = JSON.parse(storedVocabulary)
      if (!Array.isArray(parsed) || !parsed.every(isVocabularyItem)) {
        return { items: null, error: 'Data kosakata tersimpan tidak valid. Impor ulang berkas HTML Anda.' }
      }
      return { items: parsed.length > 0 ? parsed : null, error: '' }
    } catch (caught) {
      return {
        items: null,
        error: caught instanceof Error ? `Gagal membaca data tersimpan: ${caught.message}` : 'Gagal membaca data tersimpan.',
      }
    }
  }, [storedVocabulary])
  const vocabulary = storedDeck.items ?? SAMPLE_VOCABULARY
  const isImported = Boolean(storedDeck.items)

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return vocabulary.filter((item) => {
      if (lesson !== 'all' && item.lesson !== lesson) return false
      if (properOnly && !item.properNoun) return false
      if (!query) return true
      return `${item.hanzi} ${item.pinyin} ${item.meaning}`.toLocaleLowerCase().includes(query)
    })
  }, [lesson, properOnly, search, vocabulary])

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setNotice('')

    if (file.size > 20 * 1024 * 1024) {
      setError('Berkas terlalu besar. Batas ukuran adalah 20 MB.')
      event.target.value = ''
      return
    }

    try {
      const imported = importVocabularyHtml(await file.text())
      if (imported.length === 0) {
        setError('Tidak menemukan kartu yang cocok. Gunakan berkas HTML flashcard dengan atribut kartu yang didukung.')
        return
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(imported))
      notifyVocabularyChanged()
      setLesson('all')
      setProperOnly(false)
      setSearch('')
      setNotice(`${imported.length} kartu berhasil diimpor dan disimpan di browser ini.`)
    } catch (caught) {
      setError(caught instanceof Error ? `Gagal mengimpor: ${caught.message}` : 'Gagal mengimpor berkas.')
    } finally {
      event.target.value = ''
    }
  }

  const restoreSample = () => {
    window.localStorage.removeItem(STORAGE_KEY)
    notifyVocabularyChanged()
    setNotice('Contoh kosakata ditampilkan kembali.')
    setError('')
  }

  return (
    <main className="min-h-screen bg-[#f6f5ef] text-slate-800">
      <header className="sticky top-0 z-30 border-b border-emerald-950/10 bg-[#f6f5ef]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3" aria-label="Beranda Kartu Mandarin">
            <span className="grid size-10 place-items-center rounded-xl bg-[#b44b35] font-serif text-2xl font-black text-white">语</span>
            <span>
              <span className="block font-serif text-lg font-bold text-emerald-950">Kartu Mandarin</span>
              <span className="hidden text-xs text-slate-500 sm:block">Belajar sedikit, setiap hari</span>
            </span>
          </Link>
          <Link
            href={isSignedIn ? '/dashboard' : '/login'}
            className="rounded-full bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
          >
            {isSignedIn ? 'Masuk ke latihan HSK 3.0 →' : 'Masuk / Latihan HSK 3.0 →'}
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#b44b35]">词汇 · Kosakata Mandarin</p>
            <h1 className="max-w-3xl font-serif text-4xl font-black leading-tight text-emerald-950 sm:text-5xl">
              Kenali kata. Pahami makna. Mulai berbicara.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
              Jelajahi kartu kosakata dengan pencarian, filter bab, dan audio pengucapan. Impor berkas HTML Anda untuk memuat seluruh dek secara lokal di browser.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm lg:min-w-72">
            <p className="text-sm font-semibold text-emerald-950">Pakai koleksi Anda</p>
            <label className="mt-3 block cursor-pointer rounded-xl border border-dashed border-emerald-900/30 bg-emerald-50/60 p-4 text-center text-sm font-medium text-emerald-900 transition hover:bg-emerald-50">
              <span>{isImported ? 'Impor berkas HTML lain' : 'Pilih berkas flashcard HTML'}</span>
              <input type="file" accept=".html,.htm,text/html" onChange={handleImport} className="sr-only" />
            </label>
            <p className="mt-2 text-xs leading-5 text-slate-500">Berkas diproses di browser dan tidak diunggah ke server.</p>
            {isImported && (
              <button type="button" onClick={restoreSample} className="mt-3 text-xs font-semibold text-[#a53e2b] underline underline-offset-2">
                Kembali ke contoh
              </button>
            )}
          </div>
        </div>
        {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-100 px-4 py-3 text-sm text-emerald-900">{notice}</p>}
        {(error || storedDeck.error) && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error || storedDeck.error}</p>}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block flex-1 lg:max-w-xl">
              <span className="sr-only">Cari Hanzi, Pinyin, atau arti</span>
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari Hanzi, Pinyin, atau arti..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/10"
              />
            </label>
            <button
              type="button"
              onClick={() => setProperOnly((current) => !current)}
              aria-pressed={properOnly}
              className={`rounded-full border px-4 py-2.5 text-sm font-semibold transition ${properOnly ? 'border-[#b44b35] bg-[#b44b35] text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-[#b44b35]'}`}
            >
              专名 · Nama khusus {properOnly ? '✓' : ''}
            </button>
          </div>

          <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setLesson('all')}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${lesson === 'all' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              Semua bab
            </button>
            {Array.from({ length: 20 }, (_, index) => index + 1).map((chapter) => (
              <button
                type="button"
                key={chapter}
                onClick={() => setLesson(chapter)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${lesson === chapter ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                Bab {chapter}
              </button>
            ))}
          </div>

          <div className="mb-4 mt-4 flex items-center justify-between text-sm text-slate-500">
            <span>{filtered.length} kartu</span>
            <span>{isImported ? 'Dek impor Anda' : 'Contoh kosakata · level pemula'}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 px-5 py-16 text-center">
              <p className="font-semibold text-slate-700">Tidak ada kartu yang cocok.</p>
              <p className="mt-1 text-sm text-slate-500">Ubah pencarian atau filter bab.</p>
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
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-serif text-4xl font-semibold text-emerald-950">{item.hanzi}</span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-900">
                      {item.lesson ? `Bab ${item.lesson}` : 'Kosakata'}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium tracking-wide text-[#b44b35]">{item.pinyin}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.meaning}</p>
                  <p className="mt-5 text-xs font-semibold text-emerald-900 opacity-0 transition group-hover:opacity-100">Lihat detail →</p>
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
            <button type="button" onClick={() => setSelected(null)} aria-label="Tutup" className="absolute right-5 top-5 rounded-full p-2 text-slate-500 hover:bg-slate-100">✕</button>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">
              {selected.lesson ? `Bab ${selected.lesson}` : 'Kartu kosakata'}{selected.properNoun ? ' · Nama khusus' : ''}
            </p>
            <h2 id="flashcard-title" className="mt-5 font-serif text-7xl font-semibold text-emerald-950">{selected.hanzi}</h2>
            <p className="mt-3 text-xl font-medium text-[#b44b35]">{selected.pinyin}</p>
            <p className="mt-2 text-lg text-slate-700">{selected.meaning}</p>
            {selected.partOfSpeech && <p className="mt-5 text-sm text-slate-500">Kelas kata: {selected.partOfSpeech}</p>}
            {selected.example && <p className="mt-5 rounded-2xl bg-emerald-50 p-4 font-serif text-lg text-emerald-950">{selected.example}</p>}
            <MandarinAudioButton text={selected.hanzi} className="mt-6 rounded-full bg-emerald-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800" />
          </section>
        </div>
      )}
      <footer className="border-t border-emerald-950/10 px-4 py-6 text-center text-xs text-slate-500">
        Kartu contoh disediakan untuk demo. Dek yang Anda impor tersimpan hanya di browser perangkat ini.
      </footer>
    </main>
  )
}
