'use client'

import { useRef, useState } from 'react'
import { useLanguage } from '@/components/LanguageProvider'
import type { Language, TranslationKey } from '@/lib/i18n'
import { supabaseBrowser } from '@/lib/supabase/client'
import { HSK_GRAMMAR_QUESTIONS } from '@/lib/hsk-grammar'
import {
  generateQuiz,
  type QuizMode,
  type QuizQuestion,
} from '@/lib/quiz-generator'
import { HSK_VOCABULARY } from '@/lib/mandarin-vocabulary'
import { takeFreshQuestions } from '@/lib/quiz-rotation'

type SavedProgress = {
  score: number
  xp: number
  completed_at: string
  hsk_level: number
  lesson_topic: string
  drill_type: string
}
type Feedback = { correct: boolean; expected: string; submitted: string }
type SessionSummary = SavedProgress & { correct: number; answered: number }

const SESSION_LENGTH = 10
const MODE_OPTIONS: { value: QuizMode; titleKey: TranslationKey; descriptionKey: TranslationKey }[] = [
  { value: 'mixed', titleKey: 'drill.mode.mixed', descriptionKey: 'drill.mode.mixedDescription' },
  { value: 'multiple-choice', titleKey: 'drill.mode.choice', descriptionKey: 'drill.mode.choiceDescription' },
  { value: 'listening', titleKey: 'drill.mode.listening', descriptionKey: 'drill.mode.listeningDescription' },
  { value: 'sentence-builder', titleKey: 'drill.mode.sentence', descriptionKey: 'drill.mode.sentenceDescription' },
]
const AVAILABLE_LEVELS: Set<number> = new Set(
  HSK_VOCABULARY.flatMap((item) => item.hskLevel === null ? [] : [item.hskLevel]),
)
const HSK_MEANING_ID = new Map(
  HSK_VOCABULARY.map((item) => [item.meaning, item.meaning_id ?? item.meaning]),
)

function localizeMeaning(meaning: string, language: Language) {
  return language === 'id' ? HSK_MEANING_ID.get(meaning) ?? meaning : meaning
}

function normalizeAnswer(value: string) {
  return value
    .normalize('NFC')
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, '')
}

export default function HskDrillSession({
  userId,
  initialLevel,
  onClose,
  onProgressSaved,
}: {
  userId: string
  initialLevel: number
  onClose: () => void
  onProgressSaved: (record: SavedProgress) => void
}) {
  const { language, t } = useLanguage()
  const [level, setLevel] = useState(initialLevel)
  const [mode, setMode] = useState<QuizMode>('mixed')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [active, setActive] = useState(false)
  const [hearts, setHearts] = useState(3)
  const [streak, setStreak] = useState(0)
  const [xp, setXp] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pickedTiles, setPickedTiles] = useState<number[]>([])
  const [audioNotice, setAudioNotice] = useState(false)
  const [generatorError, setGeneratorError] = useState('')
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const saveInFlight = useRef(false)

  const question = questions[questionIndex]
  const progress = questions.length
    ? Math.round(((questionIndex + (feedback ? 1 : 0)) / questions.length) * 100)
    : 0
  const submitAnswer = (submitted: string) => {
    if (feedback || !question) return
    const correctAnswer = normalizeAnswer(submitted) === normalizeAnswer(question.answer)
    setFeedback({ correct: correctAnswer, expected: question.answer, submitted })
    setAnswered((current) => current + 1)

    if (correctAnswer) {
      setCorrect((current) => current + 1)
      setXp((current) => current + 10 + (streak > 0 ? 5 : 0))
      setStreak((current) => current + 1)
    } else {
      setHearts((current) => Math.max(0, current - 1))
      setStreak(0)
    }
  }

  const startSession = () => {
    setGeneratorError('')
    try {
      const sentenceCount = mode === 'sentence-builder'
        ? SESSION_LENGTH
        : mode === 'mixed'
          ? Math.max(1, Math.floor(SESSION_LENGTH / 4))
          : 0
      const wordCount = SESSION_LENGTH - sentenceCount
      const words = wordCount
        ? takeFreshQuestions(
            userId,
            level,
            'vocabulary',
            HSK_VOCABULARY.filter((item) => item.hskLevel === level),
            wordCount,
          )
        : undefined
      const sentences = sentenceCount
        ? takeFreshQuestions(
            userId,
            level,
            'grammar',
            HSK_GRAMMAR_QUESTIONS.filter((item) => item.hskLevel === level),
            sentenceCount,
          )
        : undefined
      const generated = generateQuiz(level, mode, SESSION_LENGTH, words, sentences)
      setQuestions(generated)
      setQuestionIndex(0)
      setHearts(3)
      setStreak(0)
      setXp(0)
      setCorrect(0)
      setAnswered(0)
      setFeedback(null)
      setPickedTiles([])
      setSummary(null)
      setSaved(false)
      setSaveError('')
      setActive(true)
    } catch (error) {
      setGeneratorError(error instanceof Error ? error.message : t('drill.generatorError'))
    }
  }

  const saveSummary = async (result: SessionSummary) => {
    if (saveInFlight.current) return
    saveInFlight.current = true
    setSaving(true)
    setSaveError('')
    try {
      const { error } = await supabaseBrowser().from('user_progress').insert({
        user_id: userId,
        hsk_level: result.hsk_level,
        lesson_topic: result.lesson_topic,
        drill_type: result.drill_type,
        score: result.score,
        xp: result.xp,
        completed_at: result.completed_at,
      })
      if (error) {
        setSaveError(error.message)
        return
      }
      onProgressSaved(result)
      setSaved(true)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : t('drill.saveErrorFallback'))
    } finally {
      saveInFlight.current = false
      setSaving(false)
    }
  }

  const finishSession = () => {
    if (!questions.length || summary) return
    const result: SessionSummary = {
      score: answered ? Math.round((correct / answered) * 100) : 0,
      xp,
      completed_at: new Date().toISOString(),
      hsk_level: level,
      lesson_topic: t('dashboard.savedTopic', {
        level,
        mode: t(MODE_OPTIONS.find((option) => option.value === mode)?.titleKey ?? 'drill.mode.mixed'),
      }),
      drill_type: mode,
      correct,
      answered,
    }
    setSummary(result)
    setActive(false)
    void saveSummary(result)
  }

  const advance = () => {
    if (hearts <= 0 || questionIndex >= questions.length - 1) {
      finishSession()
      return
    }
    setQuestionIndex((current) => current + 1)
    setFeedback(null)
    setPickedTiles([])
    setAudioNotice(false)
  }

  const playSpeech = (text: string, rate: 1 | 0.7) => {
    setAudioNotice(false)
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setAudioNotice(true)
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'zh-CN'
    utterance.rate = rate
    utterance.voice = window.speechSynthesis.getVoices()
      .find((voice) => voice.lang.toLowerCase() === 'zh-cn') ?? null
    window.speechSynthesis.speak(utterance)
  }

  const optionsUseMeaning = question?.type === 'multiple-choice'
    ? question.direction === 'hanzi-meaning'
    : question?.type === 'listening' && question.answerKind === 'meaning'
  const answerOptions = question?.type === 'multiple-choice' || question?.type === 'listening'
    ? question.options.map((value) => ({
        value,
        label: optionsUseMeaning ? localizeMeaning(value, language) : value,
      }))
    : []
  const feedbackAnswer = feedback && optionsUseMeaning
    ? localizeMeaning(feedback.expected, language)
    : feedback?.expected
  const selectedTileText = question?.type === 'sentence-builder'
    ? pickedTiles.map((index) => question.tiles[index]).join('')
    : ''

  return (
    <section className="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b44b35]">{t('drill.generator')}</p>
          <h2 className="mt-1 font-serif text-2xl font-bold text-emerald-950">{t('drill.title')}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          {t('drill.close')}
        </button>
      </div>

      {!active && !summary && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <label className="text-sm font-semibold text-slate-700">
            {t('dashboard.level')}
            <select
              value={level}
              onChange={(event) => setLevel(Number(event.target.value))}
              className="mt-2 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-emerald-950 outline-none focus:border-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              {Array.from({ length: 9 }, (_, index) => index + 1).map((itemLevel) => (
                <option key={itemLevel} value={itemLevel} disabled={!AVAILABLE_LEVELS.has(itemLevel)}>
                  HSK {itemLevel} · {t(AVAILABLE_LEVELS.has(itemLevel) ? 'drill.levelAvailable' : 'drill.levelMissing')}
                </option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-700">{t('drill.chooseMode')}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MODE_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  aria-pressed={mode === option.value}
                  onClick={() => setMode(option.value)}
                  className={`min-h-16 cursor-pointer rounded-xl border px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-emerald-700/60 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none ${mode === option.value ? 'border-emerald-800 bg-emerald-50' : 'border-slate-200 bg-white'}`}
                >
                  <span className="block text-sm font-bold text-emerald-950">{t(option.titleKey)}</span>
                  <span className="mt-0.5 block text-xs leading-4 text-slate-600">{t(option.descriptionKey)}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="lg:col-span-2">
            <p className="text-xs leading-5 text-slate-500">
              {t('drill.levelStats', {
                level,
                vocabulary: HSK_VOCABULARY.filter((item) => item.hskLevel === level).length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US'),
                grammar: HSK_GRAMMAR_QUESTIONS.filter((item) => item.hskLevel === level).length.toLocaleString(language === 'id' ? 'id-ID' : 'en-US'),
              })}{' '}
              {t('drill.rotationNote')}
            </p>
            {generatorError && <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{generatorError}</p>}
            <button
              type="button"
              onClick={startSession}
              disabled={!AVAILABLE_LEVELS.has(level)}
              className="mt-4 min-h-12 rounded-xl bg-emerald-950 px-6 py-3 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('drill.start')}
            </button>
          </div>
        </div>
      )}

      {active && question && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActive(false)
                  setFeedback(null)
                  setAudioNotice(false)
                }}
                className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              >
                ← {t('drill.back')}
              </button>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b44b35]">
                  HSK {level} · {t(MODE_OPTIONS.find((option) => option.value === question.type)?.titleKey ?? 'drill.mode.sentence')}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {t('drill.questionOf', { index: questionIndex + 1, count: questions.length })}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
              <span aria-label={t('drill.heartsRemaining', { count: hearts })} className="text-rose-700">{'♥'.repeat(hearts)}<span className="text-slate-200">{'♥'.repeat(3 - hearts)}</span></span>
              <span className="text-emerald-900">Kombo {streak}</span>
              <span className="text-amber-800">{xp} XP</span>
            </div>
          </div>
          <div
            className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label={t('drill.progress')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full rounded-full bg-emerald-700 transition-all motion-reduce:transition-none" style={{ width: `${progress}%` }} />
          </div>

          <div className="py-8 text-center">
            {question.type === 'multiple-choice' && (
              <>
                <p className="text-sm text-slate-500">
                  {question.direction === 'meaning-hanzi'
                    ? t('drill.promptHanzi')
                    : question.direction === 'hanzi-pinyin'
                      ? t('drill.promptPinyin')
                      : t('drill.promptMeaning')}
                </p>
                <h3 className="mt-3 font-serif text-4xl font-semibold text-emerald-950 sm:text-5xl">
                  {question.direction === 'meaning-hanzi' ? localizeMeaning(question.prompt, language) : question.prompt}
                </h3>
                <p className="mt-2 text-lg text-[#b44b35]">{question.pinyin}</p>
              </>
            )}

            {question.type === 'listening' && (
              <>
                <p className="text-sm text-slate-500">{t('drill.listenPrompt')}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => playSpeech(question.audioText, 1)} className="min-h-11 rounded-xl bg-emerald-950 px-4 py-2 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">{t('drill.playNormal')}</button>
                  <button type="button" onClick={() => playSpeech(question.audioText, 0.7)} className="min-h-11 rounded-xl border border-emerald-900/20 px-4 py-2 font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">{t('drill.playSlow')}</button>
                </div>
                <p className="mt-3 text-lg text-[#b44b35]">{question.pinyin}</p>
                {audioNotice && <p role="status" className="mt-2 text-sm text-rose-800">{t('drill.audioError')}</p>}
              </>
            )}

            {question.type === 'sentence-builder' && (
              <>
                <p className="text-sm text-slate-500">{t('drill.sentencePrompt')}</p>
                <p className="mt-3 text-lg text-[#b44b35]">{question.promptPinyin}</p>
                <p className="mt-1 text-sm text-slate-600">{localizeMeaning(question.meaning, language)}</p>
                <div className="mt-5 flex min-h-14 flex-wrap justify-center gap-2 rounded-xl border border-dashed border-emerald-900/25 p-3">
                  {pickedTiles.length === 0 && <span className="self-center text-sm text-slate-500">{t('drill.chooseCharacters')}</span>}
                  {pickedTiles.map((tileIndex) => (
                    <button key={tileIndex} type="button" disabled={Boolean(feedback)} onClick={() => setPickedTiles((current) => current.filter((value) => value !== tileIndex))} className="min-h-11 rounded-lg bg-emerald-100 px-3 font-serif text-xl text-emerald-950 hover:bg-emerald-200 disabled:cursor-not-allowed">
                      {question.tiles[tileIndex]}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {question.tiles.map((tile, index) => !pickedTiles.includes(index) && (
                    <button key={index} type="button" disabled={Boolean(feedback)} onClick={() => setPickedTiles((current) => [...current, index])} className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 font-serif text-xl text-emerald-950 transition hover:-translate-y-0.5 hover:border-emerald-700 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none disabled:cursor-not-allowed">
                      {tile}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {answerOptions.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {answerOptions.map((option) => {
                const isCorrectOption = option.value === question.answer
                const isSelectedWrong = feedback?.submitted === option.value && !feedback.correct
                return (
                  <button
                    type="button"
                    key={option.value}
                    disabled={Boolean(feedback)}
                    onClick={() => submitAnswer(option.value)}
                    className={`min-h-12 cursor-pointer rounded-xl border px-4 py-3 text-left font-semibold transition hover:-translate-y-0.5 hover:border-emerald-700 hover:bg-emerald-50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none disabled:cursor-not-allowed ${feedback ? isCorrectOption ? 'border-emerald-500 bg-emerald-50 text-emerald-950' : isSelectedWrong ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-100 bg-slate-50 text-slate-400' : 'border-slate-200 bg-white'}`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          )}

          {question.type === 'sentence-builder' && !feedback && (
            <div className="mt-5 text-center">
              <button type="button" onClick={() => submitAnswer(selectedTileText)} disabled={!pickedTiles.length} className="min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{t('drill.checkSentence')}</button>
            </div>
          )}

          {feedback && (
            <div role="status" className={`mt-5 rounded-2xl p-4 ${feedback.correct ? 'bg-emerald-50 text-emerald-950' : 'bg-rose-50 text-rose-950'}`}>
              <p className="font-bold">{feedback.correct ? t('drill.answerCorrect', { xp: 10 + (streak > 1 ? 5 : 0) }) : t('drill.notCorrect')}</p>
              <p className="mt-1 text-sm">
                {feedback.correct
                  ? `${question.pinyin} · ${localizeMeaning(question.meaning, language)}`
                  : t('drill.correctAnswer', { answer: feedbackAnswer ?? feedback.expected })}
              </p>
              {question.type === 'sentence-builder' && <p className="mt-2 text-sm">{question.explanation}</p>}
              <button type="button" onClick={advance} className="mt-4 min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
                {hearts <= 0 || questionIndex >= questions.length - 1 ? t('dashboard.viewResults') : t('dashboard.next')}
              </button>
            </div>
          )}
        </div>
      )}

      {summary && (
        <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-center">
          <p className="text-sm font-semibold text-emerald-800">{t('drill.summary', { level: summary.hsk_level })}</p>
          <h3 className="mt-2 font-serif text-3xl font-bold text-emerald-950">{t('drill.accuracy', { score: summary.score })}</h3>
          <p className="mt-1 text-sm text-slate-700">
            {t('drill.summaryCount', { correct: summary.correct, answered: summary.answered, xp: summary.xp })}
          </p>
          {saving && <p role="status" className="mt-3 text-sm text-slate-600">{t('drill.saving')}</p>}
          {saved && <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">{t('drill.saved')}</p>}
          {saveError && (
            <div role="alert" className="mt-3 text-sm text-rose-900">
              <p>{t('drill.saveFailed', { error: saveError })}</p>
              <button type="button" onClick={() => void saveSummary(summary)} disabled={saving} className="mt-2 min-h-11 rounded-xl border border-rose-300 px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50">{t('drill.retrySave')}</button>
            </div>
          )}
          <button type="button" onClick={startSession} className="mt-5 min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800">{t('drill.repeat')}</button>
        </div>
      )}
    </section>
  )
}
