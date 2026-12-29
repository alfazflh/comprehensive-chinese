'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import LogoutButton from '@/components/LogoutButton'
import MandarinAudioButton from '@/components/MandarinAudioButton'
import HskDrillSession from '@/components/HskDrillSession'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { useLanguage } from '@/components/LanguageProvider'
import type { TranslationKey } from '@/lib/i18n'
import { supabaseBrowser } from '@/lib/supabase/client'
import {
  COMMON_CHINESE_CHARACTERS,
  getLocalizedMeaning,
  HSK_VOCABULARY,
  type VocabularyItem,
} from '@/lib/mandarin-vocabulary'
import { HSK_GRAMMAR_QUESTIONS, type HskGrammarQuestion } from '@/lib/hsk-grammar'
import { takeFreshQuestions } from '@/lib/quiz-rotation'

type PracticeMode = 'choice' | 'matching' | 'listening' | 'writing' | 'grammar'
type WritingMode = 'word' | 'hanzi'
type ProgressRecord = {
  score: number
  xp: number
  completed_at: string
  hsk_level: number
  lesson_topic: string
  drill_type: string
}
type SessionResult = {
  score: number
  xp: number
  completed_at: string
  hsk_level: number
  lesson_topic: string
  drill_type: string
}
type Feedback = { correct: boolean; expected: string }
type Tile = { key: string; value: string }
const MODE_DETAILS: { id: PracticeMode; titleKey: TranslationKey; descriptionKey: TranslationKey; icon: string }[] = [
  { id: 'choice', titleKey: 'dashboard.mode.choice', descriptionKey: 'dashboard.mode.choiceDescription', icon: '字' },
  { id: 'matching', titleKey: 'dashboard.mode.matching', descriptionKey: 'dashboard.mode.matchingDescription', icon: '对' },
  { id: 'listening', titleKey: 'dashboard.mode.listening', descriptionKey: 'dashboard.mode.listeningDescription', icon: '听' },
  { id: 'writing', titleKey: 'dashboard.mode.writing', descriptionKey: 'dashboard.mode.writingDescription', icon: '写' },
  { id: 'grammar', titleKey: 'dashboard.mode.grammar', descriptionKey: 'dashboard.mode.grammarDescription', icon: '句' },
]
const BANK_PAGE_SIZE = 60

const MODE_TITLE_KEYS: Record<string, TranslationKey> = {
  choice: 'dashboard.mode.choice',
  matching: 'dashboard.mode.matching',
  listening: 'dashboard.mode.listening',
  speaking: 'dashboard.mode.speakingLegacy',
  writing: 'dashboard.mode.writing',
  grammar: 'dashboard.mode.grammar',
  mixed: 'drill.mode.mixed',
  'multiple-choice': 'drill.mode.choice',
  'sentence-builder': 'drill.mode.sentence',
}

function shuffle<T,>(items: T[]): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function calculateStreak(records: ProgressRecord[]) {
  const days = new Set(records.map((record) => dayKey(new Date(record.completed_at))))
  const today = new Date()
  const checkDate = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!days.has(dayKey(checkDate))) checkDate.setDate(checkDate.getDate() - 1)

  let streak = 0
  while (days.has(dayKey(checkDate))) {
    streak += 1
    checkDate.setDate(checkDate.getDate() - 1)
  }
  return streak
}

export default function HskPractice({
  userId,
  email,
  initialProgress,
  progressError,
}: {
  userId: string
  email: string
  initialProgress: ProgressRecord[]
  progressError: string | null
}) {
  const { language, t } = useLanguage()
  const [records, setRecords] = useState(initialProgress)
  const [level, setLevel] = useState<1 | 2 | 3 | 4 | 5>(1)
  const [hskSearch, setHskSearch] = useState('')
  const [bankPage, setBankPage] = useState(0)
  const [mode, setMode] = useState<PracticeMode>('choice')
  const [showDynamicDrill, setShowDynamicDrill] = useState(false)
  const [writingMode, setWritingMode] = useState<WritingMode>('word')
  const [questions, setQuestions] = useState<VocabularyItem[]>([])
  const [grammarQuestions, setGrammarQuestions] = useState<HskGrammarQuestion[]>([])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [hearts, setHearts] = useState(3)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [wordTiles, setWordTiles] = useState<Tile[]>([])
  const [pickedTileKeys, setPickedTileKeys] = useState<string[]>([])
  const [isPracticing, setIsPracticing] = useState(false)
  const [result, setResult] = useState<SessionResult | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [questionBankError, setQuestionBankError] = useState('')

  const currentWord = questions[questionIndex]
  const currentGrammarQuestion = grammarQuestions[questionIndex]
  const levelWords = useMemo(
    () => HSK_VOCABULARY.filter((item) => item.hskLevel === level),
    [level],
  )
  const bankWords = HSK_VOCABULARY.filter((item) => {
    if (item.hskLevel !== level) return false
    const query = hskSearch.trim().toLocaleLowerCase()
    if (!query) return true
    return `${item.hanzi} ${item.pinyin} ${item.meaning} ${item.meaning_id ?? ''} ${item.partOfSpeech}`.toLocaleLowerCase().includes(query)
  })
  const bankGrammarQuestions = HSK_GRAMMAR_QUESTIONS.filter((item) => {
    if (item.hskLevel !== level) return false
    const query = hskSearch.trim().toLocaleLowerCase()
    if (!query) return true
    return `${item.sentence} ${item.pinyin} ${item.meaning} ${item.options.join(' ')} ${item.answer}`.toLocaleLowerCase().includes(query)
  })
  const visibleBankWords = bankWords.slice(bankPage * BANK_PAGE_SIZE, (bankPage + 1) * BANK_PAGE_SIZE)
  const bankPageCount = Math.ceil(bankWords.length / BANK_PAGE_SIZE)
  const options = useMemo(() => {
    if (!currentWord || mode === 'grammar') return []
    const optionValue = (item: VocabularyItem) => mode === 'matching' ? item.pinyin : getLocalizedMeaning(item, language)
    const seenValues = new Set([optionValue(currentWord)])
    const otherOptions: VocabularyItem[] = []
    for (const item of shuffle(levelWords)) {
      const value = optionValue(item)
      if (item.id === currentWord.id || !value || seenValues.has(value)) continue
      seenValues.add(value)
      otherOptions.push(item)
      if (otherOptions.length === 3) break
    }
    return shuffle([...otherOptions, currentWord])
  }, [currentWord, language, levelWords, mode])
  const answerOptions = mode === 'grammar' && currentGrammarQuestion
    ? currentGrammarQuestion.options.map((label) => ({
        id: label,
        label,
        value: label,
        isCorrect: label === currentGrammarQuestion.answer,
      }))
    : options.map((option) => ({
        id: option.id,
        label: mode === 'matching' ? option.pinyin : getLocalizedMeaning(option, language),
        value: mode === 'matching' ? option.pinyin : option.meaning,
        isCorrect: mode === 'matching'
          ? option.pinyin === currentWord?.pinyin
          : option.meaning === currentWord?.meaning,
      }))
  const streak = calculateStreak(records)
  const totalXp = records.reduce((total, record) => total + record.xp, 0)
  const averageScore = records.length
    ? Math.round(records.reduce((total, record) => total + record.score, 0) / records.length)
    : 0
  const correctAnswers = score
  const questionCount = mode === 'grammar' ? grammarQuestions.length : questions.length
  const progressPercent = questionCount ? Math.round((questionIndex / questionCount) * 100) : 0
  const modeTitle = (value: string) => {
    const key = MODE_TITLE_KEYS[value]
    return key ? t(key) : value
  }

  const unusedTiles = useMemo(
    () => wordTiles.filter((tile) => !pickedTileKeys.includes(tile.key)),
    [pickedTileKeys, wordTiles],
  )

  const persistResult = async (session: SessionResult) => {
    setSaving(true)
    setSaveError('')
    const supabase = supabaseBrowser()
    const { error } = await supabase.from('user_progress').insert({
      user_id: userId,
      hsk_level: session.hsk_level,
      lesson_topic: session.lesson_topic,
      drill_type: session.drill_type,
      score: session.score,
      xp: session.xp,
      completed_at: session.completed_at,
    })
    setSaving(false)

    if (error) {
      setSaveError(`${error.message} Pastikan supabase/schema.sql sudah dijalankan.`)
      return
    }

    setRecords((current) => [session, ...current])
    setSaved(true)
  }

  const finishSession = () => {
    if (questionCount === 0 || result) return
    const session: SessionResult = {
      score: Math.round((correctAnswers / questionCount) * 100),
      xp: correctAnswers * 10,
      completed_at: new Date().toISOString(),
      hsk_level: level,
      lesson_topic: t('dashboard.savedTopic', { level, mode: modeTitle(mode) }),
      drill_type: mode,
    }
    setResult(session)
    setIsPracticing(false)
    void persistResult(session)
  }

  const startPractice = (selectedMode: PracticeMode) => {
    setQuestionBankError('')
    let newQuestions: VocabularyItem[]
    let newGrammarQuestions: HskGrammarQuestion[]
    try {
      newQuestions = selectedMode === 'grammar'
        ? []
        : takeFreshQuestions(userId, level, 'vocabulary', levelWords, 5)
      newGrammarQuestions = selectedMode === 'grammar'
        ? takeFreshQuestions(userId, level, 'grammar', HSK_GRAMMAR_QUESTIONS.filter((item) => item.hskLevel === level), 5)
            .map((item) => ({ ...item, options: shuffle(item.options) }))
        : []
    } catch (error) {
      setQuestionBankError(error instanceof Error ? error.message : t('dashboard.questionsUnavailable'))
      return
    }
    setMode(selectedMode)
    setQuestions(newQuestions)
    setGrammarQuestions(newGrammarQuestions)
    setQuestionIndex(0)
    setScore(0)
    setHearts(3)
    setAnswer('')
    setFeedback(null)
    setPickedTileKeys([])
    setWordTiles([])
    setResult(null)
    setSaved(false)
    setSaveError('')
    setWritingMode('word')
    if (selectedMode === 'writing' && newQuestions[0]) {
      setWordTiles(shuffle(Array.from(newQuestions[0].hanzi).map((value, index) => ({ key: String(index), value }))))
    }
    setIsPracticing(true)
  }

  const evaluateAnswer = (submitted: string, expected: string) => {
    if (feedback || (!currentWord && !currentGrammarQuestion)) return
    const correct = submitted.trim().toLocaleLowerCase() === expected.trim().toLocaleLowerCase()
    setAnswer(submitted)
    setFeedback({ correct, expected })
    if (correct) setScore((current) => current + 1)
    else setHearts((current) => Math.max(0, current - 1))
  }

  const submitCurrentAnswer = () => {
    if (!currentWord) return
    if (mode === 'writing' && writingMode === 'word') {
      const submitted = wordTiles
        .filter((tile) => pickedTileKeys.includes(tile.key))
        .map((tile) => tile.value)
        .join('')
      evaluateAnswer(submitted, currentWord.hanzi)
      return
    }
    const expected = mode === 'writing' ? currentWord.hanzi : currentWord.meaning
    evaluateAnswer(answer, expected)
  }

  const advance = () => {
    if (hearts <= 0 || questionIndex >= questionCount - 1) {
      finishSession()
      return
    }

    const nextIndex = questionIndex + 1
    setQuestionIndex(nextIndex)
    setAnswer('')
    setFeedback(null)
    setPickedTileKeys([])
    if (mode === 'writing' && writingMode === 'word') {
      const nextWord = questions[nextIndex]
      setWordTiles(shuffle(Array.from(nextWord.hanzi).map((value, index) => ({ key: String(index), value }))))
    }
  }

  const retrySave = () => {
    if (result && !saving) void persistResult(result)
  }

  return (
    <main className="min-h-screen bg-[#f6f5ef] text-slate-800">
      <header className="border-b border-emerald-950/10 bg-white/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">{t('dashboard.eyebrow')}</p>
            <h1 className="mt-1 font-serif text-2xl font-bold text-emerald-950">
              {t('dashboard.greeting', { suffix: email ? `, ${email.split('@')[0]}` : '' })}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-full border border-emerald-900/20 px-4 py-2.5 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-50">
              ← {t('dashboard.backHome')}
            </Link>
            <LanguageSwitcher />
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {progressError && (
          <p role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t('dashboard.progressLoadError', { error: progressError })}
          </p>
        )}
        {language === 'id' && (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t('dashboard.meaningSource')}
          </p>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: t('dashboard.totalXp'), value: totalXp.toLocaleString(language === 'id' ? 'id-ID' : 'en-US'), icon: '⚡', color: 'bg-amber-50 text-amber-800' },
            { label: t('dashboard.streak'), value: t('dashboard.days', { count: streak }), icon: '🔥', color: 'bg-orange-50 text-orange-800' },
            { label: t('dashboard.completedSessions'), value: String(records.length), icon: '✓', color: 'bg-emerald-50 text-emerald-800' },
            { label: t('dashboard.averageScore'), value: `${averageScore}%`, icon: '◎', color: 'bg-indigo-50 text-indigo-800' },
          ].map((stat) => (
            <article key={stat.label} className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
              <span className={`grid size-10 place-items-center rounded-xl text-lg ${stat.color}`}>{stat.icon}</span>
              <p className="mt-4 text-sm text-slate-500">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold text-emerald-950">{stat.value}</p>
            </article>
          ))}
        </section>

        {!isPracticing && !result && !showDynamicDrill && (
          <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
            <div>
              <h2 className="font-serif text-xl font-bold text-emerald-950">{t('dashboard.dynamicTitle')}</h2>
              <p className="mt-1 text-sm text-slate-600">{t('dashboard.dynamicBody')}</p>
            </div>
            <button type="button" onClick={() => setShowDynamicDrill(true)} className="min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
              {t('dashboard.configureSession')}
            </button>
          </section>
        )}

        {showDynamicDrill && !isPracticing && !result && (
          <HskDrillSession
            userId={userId}
            initialLevel={level}
            onClose={() => setShowDynamicDrill(false)}
            onProgressSaved={(session) => setRecords((current) => [session, ...current])}
          />
        )}

        {!isPracticing && !result && !showDynamicDrill && (
          <section className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
            <div className="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">{t('dashboard.planEyebrow')}</p>
                  <h2 className="mt-2 font-serif text-3xl font-bold text-emerald-950">{t('dashboard.planTitle')}</h2>
                  <p className="mt-2 text-sm text-slate-600">{t('dashboard.planNote')}</p>
                </div>
                <label className="text-sm font-semibold text-slate-600">
                  {t('dashboard.level')}
                  <select
                    value={level}
                    onChange={(event) => {
                      const selectedLevel = Number(event.target.value)
                      if (selectedLevel >= 1 && selectedLevel <= 5) {
                        setLevel(selectedLevel as 1 | 2 | 3 | 4 | 5)
                        setBankPage(0)
                      }
                    }}
                    className="ml-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-emerald-950 outline-none focus:border-emerald-700"
                  >
                    {[1, 2, 3, 4, 5].map((itemLevel) => (
                      <option key={itemLevel} value={itemLevel}>
                        {t('dashboard.levelOption', {
                          level: itemLevel,
                          count: HSK_VOCABULARY.filter((item) => item.hskLevel === itemLevel).length + HSK_GRAMMAR_QUESTIONS.filter((item) => item.hskLevel === itemLevel).length,
                        })}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {MODE_DETAILS.map((practiceMode) => (
                  <button
                    type="button"
                    key={practiceMode.id}
                    onClick={() => startPractice(practiceMode.id)}
                    className={`cursor-pointer rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-1 hover:border-emerald-700/50 hover:bg-emerald-50/50 hover:shadow-md active:translate-y-0 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none ${mode === practiceMode.id ? 'border-emerald-800 bg-emerald-50/60' : 'border-slate-200 bg-white'}`}
                  >
                    <span className="grid size-10 place-items-center rounded-xl bg-emerald-900 font-serif text-xl text-white">{practiceMode.icon}</span>
                    <span className="mt-3 block font-bold text-emerald-950">{t(practiceMode.titleKey)}</span>
                    <span className="mt-1 block text-sm leading-5 text-slate-500">{t(practiceMode.descriptionKey)}</span>
                  </button>
                ))}
              </div>
              {questionBankError && (
                <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
                  {questionBankError}
                </p>
              )}
            </div>

            <aside className="rounded-3xl bg-emerald-950 p-6 text-white shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">{t('dashboard.routeEyebrow')}</p>
              <h2 className="mt-3 font-serif text-2xl font-bold">{t('dashboard.routeTitle')}</h2>
              <div className="mt-6 space-y-4">
                {[1, 2, 3, 4, 5].map((itemLevel) => (
                  <div key={itemLevel} className="flex items-center gap-3">
                    <span className={`grid size-9 place-items-center rounded-full text-sm font-bold ${itemLevel <= level ? 'bg-[#e2a63b] text-emerald-950' : 'bg-white/10 text-white/60'}`}>{itemLevel}</span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold">HSK {itemLevel}</p>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                        <div className={`h-full rounded-full bg-[#e2a63b] ${itemLevel < level ? 'w-full' : itemLevel === level ? 'w-1/4' : 'w-0'}`} />
                      </div>
                    </div>
                    {itemLevel < level && <span className="text-emerald-200">✓</span>}
                  </div>
                ))}
              </div>
              <p className="mt-6 border-t border-white/15 pt-5 text-xs leading-5 text-emerald-100/80">
                {t('dashboard.routeDescription')}
              </p>
            </aside>
          </section>
        )}

        {isPracticing && (currentWord || currentGrammarQuestion) && (
          <section className="mx-auto mt-8 max-w-3xl rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b44b35]">HSK {level} · {modeTitle(mode)}</p>
                <p className="mt-1 text-sm text-slate-500">{t('dashboard.questionOf', { index: questionIndex + 1, count: questionCount })}</p>
              </div>
              <div className="flex items-center gap-4">
                <div aria-label={t('dashboard.heartsRemaining', { count: hearts })} className="text-lg tracking-widest text-[#c44d30]">
                  {'♥'.repeat(hearts)}<span className="text-slate-200">{'♥'.repeat(3 - hearts)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPracticing(false)}
                  className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                >
                  ← Kembali
                </button>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-700 transition-all" style={{ width: `${Math.max(progressPercent, 8)}%` }} />
            </div>

            <div className="py-9 text-center">
              {mode === 'listening' ? (
                <>
                  <p className="text-sm text-slate-500">{t('dashboard.listeningPrompt')}</p>
                  <MandarinAudioButton text={currentWord.hanzi} className="mx-auto mt-5 rounded-2xl bg-emerald-900 px-7 py-4 text-base font-semibold text-white hover:bg-emerald-800" />
                  <p className="mt-3 text-lg text-[#b44b35]">{currentWord.pinyin}</p>
                </>
              ) : mode === 'writing' ? (
                <>
                  <p className="text-sm text-slate-500">{t(writingMode === 'word' ? 'dashboard.writePrompt' : 'dashboard.writeHanziPrompt')}</p>
                  {writingMode === 'word' ? (
                    <>
                      <p className="mt-3 text-lg text-emerald-950">{getLocalizedMeaning(currentWord, language)} · {currentWord.pinyin}</p>
                      <div className="mt-5 flex min-h-14 flex-wrap justify-center gap-2 rounded-xl border border-dashed border-emerald-900/20 p-3">
                        {wordTiles.filter((tile) => pickedTileKeys.includes(tile.key)).map((tile) => (
                          <button key={tile.key} type="button" onClick={() => setPickedTileKeys((keys) => keys.filter((key) => key !== tile.key))} className="rounded-lg bg-emerald-100 px-3 py-2 font-serif text-lg text-emerald-950">{tile.value}</button>
                        ))}
                        {pickedTileKeys.length === 0 && <span className="self-center text-xs text-slate-400">{t('dashboard.chooseTiles')}</span>}
                      </div>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        {unusedTiles.map((tile) => (
                          <button key={tile.key} type="button" disabled={Boolean(feedback)} onClick={() => setPickedTileKeys((keys) => [...keys, tile.key])} className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-serif text-lg transition hover:border-emerald-700 hover:bg-emerald-50 disabled:opacity-40">{tile.value}</button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="mt-3 font-serif text-2xl text-emerald-950">{currentWord.pinyin}</p>
                      <p className="mt-1 text-slate-600">{getLocalizedMeaning(currentWord, language)}</p>
                      <input value={answer} onChange={(event) => setAnswer(event.target.value)} disabled={Boolean(feedback)} placeholder={t('dashboard.typeHanzi')} className="mt-5 w-full rounded-xl border border-slate-200 px-4 py-3 text-center font-serif text-2xl outline-none focus:border-emerald-700" />
                      <p className="mt-2 text-xs text-slate-500">{t('dashboard.strokeNote')}</p>
                    </>
                  )}
                  <div className="mt-5 flex justify-center gap-2">
                    <button type="button" onClick={() => { setWritingMode('word'); setAnswer(''); setPickedTileKeys([]) }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${writingMode === 'word' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{t('dashboard.arrangeHanzi')}</button>
                    <button type="button" onClick={() => { setWritingMode('hanzi'); setAnswer(''); setPickedTileKeys([]) }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${writingMode === 'hanzi' ? 'bg-emerald-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{t('dashboard.hanziQuiz')}</button>
                  </div>
                </>
              ) : mode === 'grammar' && currentGrammarQuestion ? (
                <>
                  <p className="text-sm font-semibold text-slate-500">{t('dashboard.grammarPrompt')}</p>
                  <h2 className="mt-4 font-serif text-3xl font-semibold leading-relaxed text-emerald-950 sm:text-4xl">{currentGrammarQuestion.sentence}</h2>
                  <p className="mt-3 text-lg text-[#b44b35]">{currentGrammarQuestion.pinyin}</p>
                  <p className="mt-3 text-sm text-slate-600">{currentGrammarQuestion.meaning}</p>
                </>
              ) : (
                <>
                  <p className="text-sm text-slate-500">
                    {t(mode === 'matching' ? 'dashboard.choosePinyin' : 'dashboard.chooseMeaning')}
                  </p>
                  <h2 className="mt-3 font-serif text-6xl font-semibold text-emerald-950">{currentWord.hanzi}</h2>
                  {mode !== 'matching' && <p className="mt-2 text-lg text-[#b44b35]">{currentWord.pinyin}</p>}
                  {mode === 'choice' && <p className="mt-2 text-xs text-slate-400">{t('dashboard.findIndonesianMeaning')}</p>}
                </>
              )}
            </div>

            {(mode === 'choice' || mode === 'matching' || mode === 'listening' || mode === 'grammar') && (
              <div className="grid gap-3 sm:grid-cols-2">
                {answerOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      const expected = mode === 'grammar'
                        ? currentGrammarQuestion?.answer
                        : mode === 'matching'
                          ? currentWord?.pinyin
                          : currentWord?.meaning
                      if (expected !== undefined) evaluateAnswer(option.value, expected)
                    }}
                    className={`w-full cursor-pointer rounded-xl border px-4 py-4 text-left text-sm font-semibold transition duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none disabled:cursor-not-allowed ${feedback ? option.isCorrect ? 'border-emerald-500 bg-emerald-50 text-emerald-950' : answer === option.value ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-100 bg-slate-50 text-slate-400' : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-emerald-700 hover:bg-emerald-50 hover:shadow-sm'}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

            {mode === 'writing' && !feedback && (
              <div className="mt-5 text-center">
                <button type="button" onClick={submitCurrentAnswer} disabled={writingMode === 'word' ? pickedTileKeys.length === 0 : !answer.trim()} className="rounded-full bg-emerald-900 px-6 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40">
                  Periksa jawaban
                </button>
              </div>
            )}

            {feedback && (
              <div className={`mt-6 rounded-2xl p-4 ${feedback.correct ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`} role="status">
                <p className="font-bold">{feedback.correct ? t('dashboard.correct') : t('dashboard.notCorrect')}</p>
                <p className="mt-1 text-sm">
                  {feedback.correct
                    ? t('dashboard.feedbackCorrect')
                    : t('dashboard.wrongAnswer', {
                        answer: mode === 'choice' || mode === 'listening'
                          ? getLocalizedMeaning({ meaning: feedback.expected }, language)
                          : feedback.expected,
                      })}
                </p>
                {mode === 'matching' && currentWord && (
                  <p className="mt-2 text-sm">{t('dashboard.meaning')} {getLocalizedMeaning(currentWord, language)}</p>
                )}
                {mode === 'grammar' && currentGrammarQuestion && (
                  <div className="mt-4 border-t border-emerald-900/10 pt-4">
                    <p className="font-serif text-xl font-semibold">{currentGrammarQuestion.sentence.replace('___', currentGrammarQuestion.answer)}</p>
                    <p className="mt-1 text-sm">{currentGrammarQuestion.explanation}</p>
                    <MandarinAudioButton text={currentGrammarQuestion.sentence.replace('___', currentGrammarQuestion.answer)} className="mt-3 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100" />
                  </div>
                )}
                <button type="button" onClick={advance} className="mt-4 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
                  {hearts <= 0 || questionIndex >= questionCount - 1 ? t('dashboard.viewResults') : t('dashboard.next')}
                </button>
              </div>
            )}
          </section>
        )}

        {result && (
          <section className="mx-auto mt-8 max-w-2xl rounded-3xl border border-emerald-950/10 bg-white p-7 text-center shadow-sm sm:p-10">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-amber-100 text-3xl">🏆</span>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">{t('dashboard.sessionComplete', { level: result.hsk_level })}</p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-emerald-950">{result.score}% · {result.xp} XP</h2>
            <p className="mt-2 text-slate-600">
              {t('dashboard.resultTopic', {
                topic: t('dashboard.savedTopic', { level: result.hsk_level, mode: modeTitle(result.drill_type) }),
              })}
            </p>
            {saving && <p role="status" className="mt-4 text-sm text-slate-500">{t('dashboard.saving')}</p>}
            {saved && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900">{t('dashboard.saved')}</p>}
            {saveError && (
              <div role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-left text-sm text-red-800">
                <p>{t('dashboard.saveFailed', { error: saveError })}</p>
                <button type="button" onClick={retrySave} disabled={saving} className="mt-3 rounded-full border border-red-300 px-4 py-2 font-semibold disabled:opacity-50">{t('dashboard.retrySave')}</button>
              </div>
            )}
            <button type="button" onClick={() => setResult(null)} className="mt-6 rounded-full bg-emerald-900 px-6 py-3 font-semibold text-white hover:bg-emerald-800">{t('dashboard.chooseAnother')}</button>
          </section>
        )}

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">{t('dashboard.charactersEyebrow')}</p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-emerald-950">{t('dashboard.charactersTitle')}</h2>
            </div>
            <span className="text-sm text-slate-500">{t('dashboard.characterCount', { count: COMMON_CHINESE_CHARACTERS.length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US') })}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {COMMON_CHINESE_CHARACTERS.map((character) => (
              <article key={character.rank} className="rounded-2xl border border-emerald-950/10 bg-white p-4 text-center shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-700/40 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none">
                <span className="block text-xs font-bold text-slate-400">#{character.rank}</span>
                <p className="mt-2 font-serif text-4xl text-emerald-950">{character.hanzi}</p>
                <p className="mt-2 text-xs font-medium text-[#b44b35]">{character.pinyin}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-4 text-slate-500">{getLocalizedMeaning(character, language)}</p>
                <MandarinAudioButton text={character.hanzi} className="mt-3 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900" />
              </article>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">{t('dashboard.bankEyebrow')}</p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-emerald-950">{t('dashboard.bankTitle', { level })}</h2>
            </div>
            <span className="text-sm text-slate-500">
              {t('dashboard.vocabularyCount', { count: bankWords.length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US') })}
              {' · '}
              {t('dashboard.grammarCount', { count: bankGrammarQuestions.length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US') })}
            </span>
          </div>
          <label className="relative mt-4 block max-w-md">
            <span className="sr-only">{t('dashboard.bankSearch')}</span>
            <input
              type="search"
              value={hskSearch}
              onChange={(event) => {
                setHskSearch(event.target.value)
                setBankPage(0)
              }}
              placeholder={t('dashboard.bankSearch')}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-700"
            />
          </label>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visibleBankWords.map((item, index) => (
              <article key={item.id} className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-700/40 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                      {t('dashboard.wordQuestion', { number: bankPage * BANK_PAGE_SIZE + index + 1 })}
                    </p>
                    <h3 className="font-serif text-3xl font-semibold text-emerald-950">{item.hanzi}</h3>
                    <p className="mt-1 font-medium text-[#b44b35]">{item.pinyin}</p>
                  </div>
                  <MandarinAudioButton text={item.hanzi} className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">{getLocalizedMeaning(item, language)}</p>
                <p className="mt-1 text-xs text-slate-500">{t('dashboard.partOfSpeech')} {item.partOfSpeech || t('dashboard.notProvided')}</p>
                {item.example && <p className="mt-3 rounded-xl bg-slate-50 p-3 font-serif text-sm text-slate-700">{item.example}</p>}
              </article>
            ))}
          </div>
          {bankPageCount > 1 && (
            <nav aria-label={t('dashboard.bankPagination', { level })} className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setBankPage((current) => Math.max(0, current - 1))}
                disabled={bankPage === 0}
                className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('dashboard.previous')}
              </button>
              <span className="text-sm text-slate-600">
              {t('dashboard.showingRange', {
                from: (bankPage * BANK_PAGE_SIZE + 1).toLocaleString(language === 'id' ? 'id-ID' : 'en-US'),
                to: Math.min((bankPage + 1) * BANK_PAGE_SIZE, bankWords.length).toLocaleString(language === 'id' ? 'id-ID' : 'en-US'),
                total: bankWords.length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US'),
              })}
              </span>
              <button
                type="button"
                onClick={() => setBankPage((current) => Math.min(bankPageCount - 1, current + 1))}
                disabled={bankPage >= bankPageCount - 1}
                className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('dashboard.nextPage')}
              </button>
            </nav>
          )}
          {bankWords.length === 0 && (
            <p className="mt-4 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">{t('dashboard.noVocabulary')}</p>
          )}
          {bankGrammarQuestions.length > 0 && (
            <div className="mt-8">
              <h3 className="font-serif text-xl font-bold text-emerald-950">{t('dashboard.grammarTitle', { level })}</h3>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {bankGrammarQuestions.map((question, index) => (
                  <article key={question.id} className="rounded-2xl border border-emerald-950/10 bg-white p-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{t('dashboard.grammarNumber', { number: index + 1 })}</p>
                    <h4 className="mt-2 font-serif text-xl font-semibold text-emerald-950">{question.sentence}</h4>
                    <p className="mt-2 text-sm text-[#b44b35]">{question.pinyin}</p>
                    <p className="mt-1 text-sm text-slate-600">{question.meaning}</p>
                    <p className="mt-3 text-sm text-slate-700">{t('dashboard.options')} {question.options.join(' · ')}</p>
                    <details className="mt-3 text-sm text-emerald-900">
                      <summary className="font-semibold">{t('dashboard.showAnswerExplanation')}</summary>
                      <p className="mt-2 font-semibold">{t('dashboard.answer')} {question.answer}</p>
                      <p className="mt-1">{question.explanation}</p>
                    </details>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">{t('dashboard.historyEyebrow')}</p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-emerald-950">{t('dashboard.recentPractice')}</h2>
            </div>
            <span className="text-sm text-slate-500">{t('dashboard.sessionsCount', { count: records.length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US') })}</span>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-emerald-950/10 bg-white">
            {records.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{t('dashboard.noSessions')}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {records.slice(0, 8).map((record, index) => (
                  <li key={`${record.completed_at}-${index}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-semibold text-emerald-950">
                        {t('dashboard.savedTopic', { level: record.hsk_level, mode: modeTitle(record.drill_type) })}
                      </p>
                       <p className="mt-1 text-xs text-emerald-700">{modeTitle(record.drill_type)}</p>
                      <p className="mt-1 text-xs text-slate-500">{new Date(record.completed_at).toLocaleString(language === 'id' ? 'id-ID' : 'en-US')}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-emerald-900">{record.score}%</p>
                      <p className="text-xs text-amber-700">+{record.xp} XP</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
