'use client'

import { useEffect, useRef, useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase/client'
import {
  generateQuiz,
  type QuizMode,
  type QuizQuestion,
} from '@/lib/quiz-generator'
import { HSK_VOCABULARY } from '@/lib/mandarin-vocabulary'

type SavedProgress = {
  score: number
  xp: number
  completed_at: string
  hsk_level: number
  lesson_topic: string
  drill_type: string
}
type Feedback = { correct: boolean; expected: string; submitted: string }
type RecognitionResult = ArrayLike<{ transcript: string }> & { isFinal: boolean }
type RecognitionEvent = { results: ArrayLike<RecognitionResult> }
type Recognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionConstructor = new () => Recognition
type SessionSummary = SavedProgress & { correct: number; answered: number }

const SESSION_LENGTH = 10
const MODE_OPTIONS: { value: QuizMode; title: string; description: string }[] = [
  { value: 'mixed', title: 'Campuran', description: 'Ganti-ganti tipe soal dalam satu sesi.' },
  { value: 'multiple-choice', title: 'Pilihan ganda', description: 'Arti, Hanzi, atau Pinyin.' },
  { value: 'listening', title: 'Listening', description: 'Dengarkan audio, lalu pilih jawaban.' },
  { value: 'speaking', title: 'Speaking', description: 'Ucapkan Hanzi dan lihat kecocokan suara.' },
  { value: 'sentence-builder', title: 'Susun kalimat', description: 'Rangkai potongan kalimat Mandarin.' },
]
const AVAILABLE_LEVELS: Set<number> = new Set(
  HSK_VOCABULARY.flatMap((item) => item.hskLevel === null ? [] : [item.hskLevel]),
)

function normalizeAnswer(value: string) {
  return value
    .normalize('NFC')
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, '')
}

function similarity(spoken: string, expected: string) {
  const left = Array.from(normalizeAnswer(spoken))
  const right = Array.from(normalizeAnswer(expected))
  if (right.length === 0) return 0

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row]
    for (let column = 1; column <= right.length; column += 1) {
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1),
      )
    }
    previous = current
  }
  return Math.round((1 - previous[right.length] / Math.max(left.length, right.length)) * 100)
}

function labelForMode(mode: QuizMode) {
  return MODE_OPTIONS.find((option) => option.value === mode)?.title ?? mode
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
  const [level, setLevel] = useState(initialLevel)
  const [mode, setMode] = useState<QuizMode>('mixed')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [active, setActive] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [hearts, setHearts] = useState(3)
  const [streak, setStreak] = useState(0)
  const [xp, setXp] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pickedTiles, setPickedTiles] = useState<number[]>([])
  const [spokenText, setSpokenText] = useState('')
  const [speechMatch, setSpeechMatch] = useState(0)
  const [speechNotice, setSpeechNotice] = useState('')
  const [audioNotice, setAudioNotice] = useState('')
  const [generatorError, setGeneratorError] = useState('')
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const recognitionRef = useRef<Recognition | null>(null)
  const saveInFlight = useRef(false)

  const question = questions[questionIndex]
  const progress = questions.length
    ? Math.round(((questionIndex + (feedback ? 1 : 0)) / questions.length) * 100)
    : 0
  useEffect(() => () => recognitionRef.current?.stop(), [])

  const submitAnswer = (submitted: string, pronunciationScore?: number) => {
    if (feedback || !question) return
    const correctAnswer = pronunciationScore === undefined
      ? normalizeAnswer(submitted) === normalizeAnswer(question.answer)
      : pronunciationScore >= 75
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
      const generated = generateQuiz(level, mode, SESSION_LENGTH)
      setQuestions(generated)
      setQuestionIndex(0)
      setHearts(3)
      setStreak(0)
      setXp(0)
      setCorrect(0)
      setAnswered(0)
      setFeedback(null)
      setPickedTiles([])
      setSpokenText('')
      setSpeechMatch(0)
      setSpeechNotice('')
      setSummary(null)
      setSaved(false)
      setSaveError('')
      setActive(true)
    } catch (error) {
      setGeneratorError(error instanceof Error ? error.message : 'Soal belum bisa dibuat.')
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
      setSaveError(error instanceof Error ? error.message : 'Progres tidak dapat disimpan.')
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
      lesson_topic: `HSK ${level} · ${labelForMode(mode)}`,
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
    recognitionRef.current?.stop()
    setQuestionIndex((current) => current + 1)
    setFeedback(null)
    setPickedTiles([])
    setSpokenText('')
    setSpeechMatch(0)
    setSpeechNotice('')
    setAudioNotice('')
  }

  const playSpeech = (text: string, rate: 1 | 0.7) => {
    setAudioNotice('')
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setAudioNotice('Audio Mandarin belum didukung browser ini. Coba Chrome atau Edge.')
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

  const startSpeaking = () => {
    const speechWindow = window as Window & {
      SpeechRecognition?: RecognitionConstructor
      webkitSpeechRecognition?: RecognitionConstructor
    }
    const RecognitionApi = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!RecognitionApi || question?.type !== 'speaking') {
      setSpeechNotice('Browser ini belum mendukung pengenalan suara Mandarin. Coba Chrome atau Edge.')
      return
    }

    recognitionRef.current?.stop()
    const recognition = new RecognitionApi()
    recognition.lang = 'zh-CN'
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1]
      const transcript = result?.[0]?.transcript ?? ''
      setSpokenText(transcript)
      const score = similarity(transcript, question.answer)
      setSpeechMatch(score)
      if (result?.isFinal) submitAnswer(transcript, score)
    }
    recognition.onerror = (event) => {
      setIsRecording(false)
      setSpeechNotice(`Pengenalan suara gagal (${event.error}). Periksa izin mikrofon, lalu coba lagi.`)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      setIsRecording(false)
      setSpeechNotice((current) =>
        current === 'Mendengarkan, ucapkan kalimat Mandarin.' ? 'Rekaman selesai.' : current,
      )
    }
    recognitionRef.current = recognition
    setIsRecording(true)
    setSpeechNotice('Mendengarkan, ucapkan kalimat Mandarin.')
    recognition.start()
  }

  const stopSpeaking = () => recognitionRef.current?.stop()

  const answerOptions = question?.type === 'multiple-choice' || question?.type === 'listening'
    ? question.options
    : []
  const selectedTileText = question?.type === 'sentence-builder'
    ? pickedTiles.map((index) => question.tiles[index]).join('')
    : ''

  return (
    <section className="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b44b35]">Generator HSK 3.0</p>
          <h2 className="mt-1 font-serif text-2xl font-bold text-emerald-950">Latihan adaptif, 10 soal per sesi</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          Tutup
        </button>
      </div>

      {!active && !summary && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <label className="text-sm font-semibold text-slate-700">
            Level HSK
            <select
              value={level}
              onChange={(event) => setLevel(Number(event.target.value))}
              className="mt-2 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-emerald-950 outline-none focus:border-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              {Array.from({ length: 9 }, (_, index) => index + 1).map((itemLevel) => (
                <option key={itemLevel} value={itemLevel} disabled={!AVAILABLE_LEVELS.has(itemLevel)}>
                  HSK {itemLevel} · {AVAILABLE_LEVELS.has(itemLevel) ? 'data tersedia' : 'belum tersedia'}
                </option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-700">Pilih mode</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MODE_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  aria-pressed={mode === option.value}
                  onClick={() => setMode(option.value)}
                  className={`min-h-16 cursor-pointer rounded-xl border px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-emerald-700/60 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none ${mode === option.value ? 'border-emerald-800 bg-emerald-50' : 'border-slate-200 bg-white'}`}
                >
                  <span className="block text-sm font-bold text-emerald-950">{option.title}</span>
                  <span className="mt-0.5 block text-xs leading-4 text-slate-600">{option.description}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="lg:col-span-2">
            <p className="text-xs leading-5 text-slate-500">
              Bank HSK berisi {HSK_VOCABULARY.length.toLocaleString('id-ID')} kosakata untuk Level 1–5. Soal disusun ulang setiap sesi; kalimat memakai contoh grammar terkurasi.
            </p>
            {generatorError && <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{generatorError}</p>}
            <button
              type="button"
              onClick={startSession}
              disabled={!AVAILABLE_LEVELS.has(level)}
              className="mt-4 min-h-12 rounded-xl bg-emerald-950 px-6 py-3 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mulai 10 soal
            </button>
          </div>
        </div>
      )}

      {active && question && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b44b35]">
                HSK {level} · {question.type === 'sentence-builder' ? 'Susun kalimat' : labelForMode(question.type)}
              </p>
              <p className="mt-1 text-sm text-slate-600">Soal {questionIndex + 1} dari {questions.length}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
              <span aria-label={`${hearts} nyawa tersisa`} className="text-rose-700">{'♥'.repeat(hearts)}<span className="text-slate-200">{'♥'.repeat(3 - hearts)}</span></span>
              <span className="text-emerald-900">Kombo {streak}</span>
              <span className="text-amber-800">{xp} XP</span>
            </div>
          </div>
          <div
            className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Progress sesi latihan"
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
                    ? 'Pilih Hanzi yang sesuai dengan arti'
                    : question.direction === 'hanzi-pinyin'
                      ? 'Pilih Pinyin dengan tanda nada yang tepat'
                      : 'Pilih arti yang sesuai'}
                </p>
                <h3 className="mt-3 font-serif text-4xl font-semibold text-emerald-950 sm:text-5xl">{question.prompt}</h3>
                <p className="mt-2 text-lg text-[#b44b35]">{question.pinyin}</p>
              </>
            )}

            {question.type === 'listening' && (
              <>
                <p className="text-sm text-slate-500">Dengarkan kata Mandarin, lalu pilih jawabannya</p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => playSpeech(question.audioText, 1)} className="min-h-11 rounded-xl bg-emerald-950 px-4 py-2 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">Dengarkan normal</button>
                  <button type="button" onClick={() => playSpeech(question.audioText, 0.7)} className="min-h-11 rounded-xl border border-emerald-900/20 px-4 py-2 font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">Dengarkan pelan</button>
                </div>
                <p className="mt-3 text-lg text-[#b44b35]">{question.pinyin}</p>
                {audioNotice && <p role="status" className="mt-2 text-sm text-rose-800">{audioNotice}</p>}
              </>
            )}

            {question.type === 'speaking' && (
              <>
                <p className="text-sm text-slate-500">Ucapkan target dalam bahasa Mandarin</p>
                <h3 className="mt-3 font-serif text-5xl font-semibold text-emerald-950">{question.answer}</h3>
                <p className="mt-2 text-lg text-[#b44b35]">{question.pinyin}</p>
                <p className="mt-1 text-sm text-slate-600">{question.meaning}</p>
                <button type="button" onClick={() => playSpeech(question.answer, 1)} className="mt-4 min-h-11 rounded-xl border border-emerald-900/20 px-4 py-2 font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">Putar contoh audio</button>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {isRecording ? (
                    <button type="button" onClick={stopSpeaking} className="min-h-11 rounded-xl bg-rose-700 px-5 py-2 font-semibold text-white hover:bg-rose-800">Berhenti merekam</button>
                  ) : (
                    <button type="button" onClick={startSpeaking} disabled={Boolean(feedback)} className="min-h-11 rounded-xl bg-emerald-950 px-5 py-2 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">Mulai bicara</button>
                  )}
                </div>
                {spokenText && <p className="mt-3 text-sm text-slate-700">Terdengar: {spokenText}</p>}
                {spokenText && <p className="mt-1 text-sm font-semibold text-emerald-800">Kecocokan: {speechMatch}%</p>}
                {speechNotice && <p role="status" className="mt-2 text-sm text-slate-600">{speechNotice}</p>}
              </>
            )}

            {question.type === 'sentence-builder' && (
              <>
                <p className="text-sm text-slate-500">Susun potongan menjadi kalimat Mandarin yang benar</p>
                <p className="mt-3 text-lg text-[#b44b35]">{question.promptPinyin}</p>
                <p className="mt-1 text-sm text-slate-600">{question.meaning}</p>
                <div className="mt-5 flex min-h-14 flex-wrap justify-center gap-2 rounded-xl border border-dashed border-emerald-900/25 p-3">
                  {pickedTiles.length === 0 && <span className="self-center text-sm text-slate-500">Pilih karakter di bawah</span>}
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
                const isCorrectOption = option === question.answer
                const isSelectedWrong = feedback?.submitted === option && !feedback.correct
                return (
                  <button
                    type="button"
                    key={option}
                    disabled={Boolean(feedback)}
                    onClick={() => submitAnswer(option)}
                    className={`min-h-12 cursor-pointer rounded-xl border px-4 py-3 text-left font-semibold transition hover:-translate-y-0.5 hover:border-emerald-700 hover:bg-emerald-50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 motion-reduce:transform-none motion-reduce:transition-none disabled:cursor-not-allowed ${feedback ? isCorrectOption ? 'border-emerald-500 bg-emerald-50 text-emerald-950' : isSelectedWrong ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-100 bg-slate-50 text-slate-400' : 'border-slate-200 bg-white'}`}
                  >
                    {option}
                  </button>
                )
              })}
            </div>
          )}

          {question.type === 'sentence-builder' && !feedback && (
            <div className="mt-5 text-center">
              <button type="button" onClick={() => submitAnswer(selectedTileText)} disabled={!pickedTiles.length} className="min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">Periksa kalimat</button>
            </div>
          )}

          {feedback && (
            <div role="status" className={`mt-5 rounded-2xl p-4 ${feedback.correct ? 'bg-emerald-50 text-emerald-950' : 'bg-rose-50 text-rose-950'}`}>
              <p className="font-bold">{feedback.correct ? `Benar! +${10 + (streak > 1 ? 5 : 0)} XP` : 'Belum tepat'}</p>
              <p className="mt-1 text-sm">
                {feedback.correct
                  ? `${question.pinyin} · ${question.meaning}`
                  : `Jawaban yang benar: ${feedback.expected}`}
              </p>
              {question.type === 'sentence-builder' && <p className="mt-2 text-sm">{question.explanation}</p>}
              <button type="button" onClick={advance} className="mt-4 min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
                {hearts <= 0 || questionIndex >= questions.length - 1 ? 'Lihat ringkasan' : 'Lanjut'}
              </button>
            </div>
          )}
        </div>
      )}

      {summary && (
        <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-center">
          <p className="text-sm font-semibold text-emerald-800">Sesi selesai · HSK {summary.hsk_level}</p>
          <h3 className="mt-2 font-serif text-3xl font-bold text-emerald-950">{summary.score}% akurasi</h3>
          <p className="mt-1 text-sm text-slate-700">{summary.correct} benar dari {summary.answered} dijawab · {summary.xp} XP</p>
          {saving && <p role="status" className="mt-3 text-sm text-slate-600">Menyimpan progres…</p>}
          {saved && <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">Progres tersimpan ke akun Anda.</p>}
          {saveError && (
            <div role="alert" className="mt-3 text-sm text-rose-900">
              <p>Progres gagal disimpan: {saveError}</p>
              <button type="button" onClick={() => void saveSummary(summary)} disabled={saving} className="mt-2 min-h-11 rounded-xl border border-rose-300 px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50">Coba simpan lagi</button>
            </div>
          )}
          <button type="button" onClick={startSession} className="mt-5 min-h-11 rounded-xl bg-emerald-950 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800">Ulangi sesi</button>
        </div>
      )}
    </section>
  )
}
