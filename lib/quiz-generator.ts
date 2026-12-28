import { HSK_GRAMMAR_QUESTIONS, type HskGrammarQuestion } from '@/lib/hsk-grammar'
import { HSK_VOCABULARY, type VocabularyItem } from '@/lib/mandarin-vocabulary'

export type QuizMode =
  | 'mixed'
  | 'multiple-choice'
  | 'listening'
  | 'sentence-builder'

type VocabularyQuestion = {
  id: string
  word: VocabularyItem
  answer: string
  pinyin: string
  meaning: string
}

export type MultipleChoiceQuestion = VocabularyQuestion & {
  type: 'multiple-choice'
  direction: 'hanzi-meaning' | 'meaning-hanzi' | 'hanzi-pinyin'
  prompt: string
  options: string[]
}

export type ListeningQuestion = VocabularyQuestion & {
  type: 'listening'
  audioText: string
  answerKind: 'meaning' | 'hanzi'
  options: string[]
}

export type SentenceBuilderQuestion = {
  id: string
  type: 'sentence-builder'
  sentence: string
  pinyin: string
  promptPinyin: string
  meaning: string
  answer: string
  tiles: string[]
  explanation: string
}

export type QuizQuestion =
  | MultipleChoiceQuestion
  | ListeningQuestion
  | SentenceBuilderQuestion

const QUESTION_TYPES = ['multiple-choice', 'listening'] as const
const GRAMMAR_ANSWER_PINYIN: Record<string, string> = {
  是: 'shì',
  叫: 'jiào',
  吗: 'ma',
  在: 'zài',
  学习: 'xuéxí',
  旅游: 'lǚyóu',
  希望: 'xīwàng',
  老师: 'lǎoshī',
  几: 'jǐ',
  不: 'bù',
  也: 'yě',
  看: 'kàn',
  高: 'gāo',
  怎么: 'zěnme',
  再: 'zài',
  记得: 'jìde',
  了: 'le',
  一直: 'yìzhí',
  还: 'hái',
  起床: 'qǐchuáng',
  就: 'jiù',
  做: 'zuò',
  但是: 'dànshì',
  已经: 'yǐjīng',
  都: 'dōu',
  到: 'dào',
  因为: 'yīnwèi',
  而且: 'érqiě',
  放: 'fàng',
  经过: 'jīngguò',
  对: 'duì',
  由: 'yóu',
  由于: 'yóuyú',
  以后: 'yǐhòu',
  不如: 'bùrú',
  仍然: 'réngrán',
  确实: 'quèshí',
  才: 'cái',
  否则: 'fǒuzé',
  既: 'jì',
  结果: 'jiéguǒ',
  可是: 'kěshì',
  因此: 'yīncǐ',
}

function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

function sample<T>(items: readonly T[], count: number): T[] {
  return shuffle(items).slice(0, count)
}

function getOptions(
  words: readonly VocabularyItem[],
  answer: string,
  field: 'hanzi' | 'meaning' | 'pinyin',
) {
  const seen = new Set([answer])
  const distractors: string[] = []
  for (const word of shuffle(words)) {
    const value = word[field]
    if (value && !seen.has(value)) {
      seen.add(value)
      distractors.push(value)
      if (distractors.length === 3) break
    }
  }

  if (distractors.length < 3) {
    throw new Error(`Tidak cukup pengecoh unik untuk pilihan ${field}.`)
  }
  return shuffle([answer, ...distractors])
}

function createVocabularyQuestion(
  word: VocabularyItem,
  words: readonly VocabularyItem[],
  type: typeof QUESTION_TYPES[number],
): QuizQuestion {
  if (type === 'multiple-choice') {
    const direction = sample(['hanzi-meaning', 'meaning-hanzi', 'hanzi-pinyin'] as const, 1)[0]
    const answerField = direction === 'hanzi-meaning'
      ? 'meaning'
      : direction === 'meaning-hanzi'
        ? 'hanzi'
        : 'pinyin'
    return {
      id: `${type}:${word.id}:${direction}`,
      type,
      word,
      direction,
      prompt: direction === 'meaning-hanzi' ? word.meaning : word.hanzi,
      answer: word[answerField],
      options: getOptions(words, word[answerField], answerField),
      pinyin: word.pinyin,
      meaning: word.meaning,
    }
  }

  const answerKind = sample(['meaning', 'hanzi'] as const, 1)[0]
  const answerField = answerKind
  return {
    id: `${type}:${word.id}:${answerKind}`,
    type,
    word,
    audioText: word.example || word.hanzi,
    answerKind,
    answer: word[answerField],
    options: getOptions(words, word[answerField], answerField),
    pinyin: word.pinyin,
    meaning: word.meaning,
  }
}

function createSentenceQuestion(id: string): SentenceBuilderQuestion {
  const question = HSK_GRAMMAR_QUESTIONS.find((item) => item.id === id)
  if (!question) throw new Error(`Soal kalimat tidak ditemukan: ${id}`)
  const sentence = question.sentence.replace('___', question.answer)
  const answerPinyin = GRAMMAR_ANSWER_PINYIN[question.answer]
  if (!answerPinyin) throw new Error(`Pinyin jawaban belum tersedia: ${question.answer}`)
  return {
    id: `sentence-builder:${question.id}`,
    type: 'sentence-builder',
    sentence,
    pinyin: question.pinyin.replace('___', answerPinyin),
    promptPinyin: question.pinyin,
    meaning: question.meaning,
    answer: sentence,
    tiles: shuffle(Array.from(sentence)),
    explanation: question.explanation,
  }
}

export function generateQuiz(
  level: number,
  mode: QuizMode,
  count: number,
  selectedWords?: readonly VocabularyItem[],
  selectedSentences?: readonly HskGrammarQuestion[],
): QuizQuestion[] {
  if (!Number.isInteger(level) || level < 1 || level > 9) {
    throw new RangeError('Level HSK harus berupa bilangan bulat dari 1 sampai 9.')
  }
  if (!['mixed', ...QUESTION_TYPES, 'sentence-builder'].includes(mode)) {
    throw new TypeError(`Mode latihan tidak dikenal: ${mode}`)
  }
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('Jumlah soal harus berupa bilangan bulat positif.')
  }

  const words = HSK_VOCABULARY.filter((item) => item.hskLevel === level)
  if (words.length === 0) {
    throw new Error(`Data kosakata HSK ${level} belum tersedia.`)
  }
  const sentences = HSK_GRAMMAR_QUESTIONS.filter((item) => item.hskLevel === level)

  if (mode === 'sentence-builder') {
    const questions = selectedSentences ?? sample(sentences, count)
    if (count > sentences.length || questions.length !== count || questions.some((item) => item.hskLevel !== level)) {
      throw new RangeError(`HSK ${level} tidak memiliki ${count} soal susun kalimat unik.`)
    }
    return questions.map((question) => createSentenceQuestion(question.id))
  }

  if (mode === 'mixed') {
    const sentenceCount = Math.max(1, Math.floor(count / 4))
    const wordCount = count - sentenceCount
    const vocabularyQuestions = selectedWords ?? sample(words, wordCount)
    const grammarQuestions = selectedSentences ?? sample(sentences, sentenceCount)
    if (
      wordCount > words.length ||
      sentenceCount > sentences.length ||
      vocabularyQuestions.length !== wordCount ||
      vocabularyQuestions.some((item) => item.hskLevel !== level) ||
      grammarQuestions.length !== sentenceCount ||
      grammarQuestions.some((item) => item.hskLevel !== level)
    ) {
      throw new RangeError(`Data HSK ${level} tidak cukup untuk membuat ${count} soal unik.`)
    }
    const wordQuestions = vocabularyQuestions.map((word, index) =>
      createVocabularyQuestion(word, words, QUESTION_TYPES[index % QUESTION_TYPES.length]),
    )
    const sentenceQuestions = grammarQuestions.map((question) =>
      createSentenceQuestion(question.id),
    )
    return shuffle([...wordQuestions, ...sentenceQuestions])
  }

  const vocabularyQuestions = selectedWords ?? sample(words, count)
  if (
    count > words.length ||
    vocabularyQuestions.length !== count ||
    vocabularyQuestions.some((item) => item.hskLevel !== level)
  ) {
    throw new RangeError(`Data HSK ${level} tidak cukup untuk membuat ${count} soal unik.`)
  }

  return vocabularyQuestions.map((word) => createVocabularyQuestion(word, words, mode))
}
