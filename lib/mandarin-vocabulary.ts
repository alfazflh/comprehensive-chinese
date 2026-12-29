import type { Language } from '@/lib/i18n'

export type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export type VocabularyItem = {
  id: string
  hanzi: string
  pinyin: string
  meaning: string
  meaning_id?: string
  partOfSpeech: string
  example: string
  sentenceTokens: string[]
  lesson: number | null
  properNoun: boolean
  hskLevel: HskLevel | null
  imageUrl?: string | null
}

import developingChineseVocabulary from '@/lib/developing-chinese-vocabulary.json'
import hskVocabulary from '@/lib/hsk-vocabulary.json'
import commonChineseCharacters from '@/lib/common-chinese-characters.json'

export const DEVELOPING_CHINESE_VOCABULARY =
  developingChineseVocabulary as VocabularyItem[]

export const HSK_VOCABULARY = hskVocabulary as VocabularyItem[]

export type CommonChineseCharacter = {
  rank: number
  hanzi: string
  pinyin: string
  meaning: string
  meaning_id?: string
}

export function getLocalizedMeaning(
  item: { meaning: string; meaning_id?: string },
  language: Language,
) {
  return language === 'id' ? item.meaning_id || item.meaning : item.meaning
}

export const COMMON_CHINESE_CHARACTERS =
  commonChineseCharacters as CommonChineseCharacter[]

export const SAMPLE_VOCABULARY: VocabularyItem[] = [
  { id: 's1-wo', hanzi: '我', pinyin: 'wǒ', meaning: 'saya', partOfSpeech: '代词', example: '我是学生。', sentenceTokens: ['我', '是', '学生。'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's1-ni', hanzi: '你', pinyin: 'nǐ', meaning: 'kamu', partOfSpeech: '代词', example: '你好！', sentenceTokens: ['你', '好！'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's1-hao', hanzi: '好', pinyin: 'hǎo', meaning: 'baik; bagus', partOfSpeech: '形容词', example: '今天很好。', sentenceTokens: ['今天', '很', '好。'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's1-shi', hanzi: '是', pinyin: 'shì', meaning: 'adalah', partOfSpeech: '动词', example: '她是老师。', sentenceTokens: ['她', '是', '老师。'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's1-laoshi', hanzi: '老师', pinyin: 'lǎoshī', meaning: 'guru', partOfSpeech: '名词', example: '老师来了。', sentenceTokens: ['老师', '来了。'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's1-xuesheng', hanzi: '学生', pinyin: 'xuésheng', meaning: 'murid; pelajar', partOfSpeech: '名词', example: '我是学生。', sentenceTokens: ['我', '是', '学生。'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's1-zhongguo', hanzi: '中国', pinyin: 'Zhōngguó', meaning: 'Tiongkok', partOfSpeech: '专名', example: '我住在中国。', sentenceTokens: ['我', '住在', '中国。'], lesson: 1, properNoun: true, hskLevel: 1 },
  { id: 's1-jintian', hanzi: '今天', pinyin: 'jīntiān', meaning: 'hari ini', partOfSpeech: '名词', example: '今天我学习汉语。', sentenceTokens: ['今天', '我', '学习', '汉语。'], lesson: 1, properNoun: false, hskLevel: 1 },
  { id: 's2-xuexi', hanzi: '学习', pinyin: 'xuéxí', meaning: 'belajar', partOfSpeech: '动词', example: '我学习汉语。', sentenceTokens: ['我', '学习', '汉语。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-pengyou', hanzi: '朋友', pinyin: 'péngyou', meaning: 'teman', partOfSpeech: '名词', example: '他是我的朋友。', sentenceTokens: ['他', '是', '我的', '朋友。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-xihuan', hanzi: '喜欢', pinyin: 'xǐhuan', meaning: 'menyukai', partOfSpeech: '动词', example: '我喜欢看书。', sentenceTokens: ['我', '喜欢', '看书。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-kan', hanzi: '看', pinyin: 'kàn', meaning: 'melihat; membaca', partOfSpeech: '动词', example: '我看书。', sentenceTokens: ['我', '看', '书。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-he', hanzi: '喝', pinyin: 'hē', meaning: 'minum', partOfSpeech: '动词', example: '我喝水。', sentenceTokens: ['我', '喝', '水。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-shu', hanzi: '书', pinyin: 'shū', meaning: 'buku', partOfSpeech: '名词', example: '这本书很好。', sentenceTokens: ['这本书', '很', '好。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-shui', hanzi: '水', pinyin: 'shuǐ', meaning: 'air', partOfSpeech: '名词', example: '请喝水。', sentenceTokens: ['请', '喝', '水。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's2-chi', hanzi: '吃', pinyin: 'chī', meaning: 'makan', partOfSpeech: '动词', example: '我们一起吃饭。', sentenceTokens: ['我们', '一起', '吃饭。'], lesson: 2, properNoun: false, hskLevel: 2 },
  { id: 's3-yinwei', hanzi: '因为', pinyin: 'yīnwèi', meaning: 'karena', partOfSpeech: '连词', example: '因为下雨，所以我在家。', sentenceTokens: ['因为', '下雨，', '所以', '我', '在家。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-suoyi', hanzi: '所以', pinyin: 'suǒyǐ', meaning: 'jadi; oleh karena itu', partOfSpeech: '连词', example: '我很忙，所以不去。', sentenceTokens: ['我', '很忙，', '所以', '不去。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-juede', hanzi: '觉得', pinyin: 'juéde', meaning: 'merasa; berpendapat', partOfSpeech: '动词', example: '我觉得这个很好。', sentenceTokens: ['我', '觉得', '这个', '很好。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-zhunbei', hanzi: '准备', pinyin: 'zhǔnbèi', meaning: 'bersiap; menyiapkan', partOfSpeech: '动词', example: '我准备去旅行。', sentenceTokens: ['我', '准备', '去', '旅行。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-lvxing', hanzi: '旅行', pinyin: 'lǚxíng', meaning: 'bepergian; perjalanan', partOfSpeech: '动词 / 名词', example: '我们明天去旅行。', sentenceTokens: ['我们', '明天', '去', '旅行。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-yiqian', hanzi: '以前', pinyin: 'yǐqián', meaning: 'dulu; sebelumnya', partOfSpeech: '名词', example: '我以前住在这里。', sentenceTokens: ['我', '以前', '住在', '这里。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-yihou', hanzi: '以后', pinyin: 'yǐhòu', meaning: 'nanti; setelah ini', partOfSpeech: '名词', example: '以后我们再见。', sentenceTokens: ['以后', '我们', '再见。'], lesson: 3, properNoun: false, hskLevel: 3 },
  { id: 's3-keneng', hanzi: '可能', pinyin: 'kěnéng', meaning: 'mungkin', partOfSpeech: '副词 / 形容词', example: '他可能今天来。', sentenceTokens: ['他', '可能', '今天', '来。'], lesson: 3, properNoun: false, hskLevel: 3 },
]

