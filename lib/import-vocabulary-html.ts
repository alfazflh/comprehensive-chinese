import type { VocabularyItem } from '@/lib/mandarin-vocabulary'

export function importVocabularyHtml(source: string): VocabularyItem[] {
  const document = new DOMParser().parseFromString(source, 'text/html')
  const cards = Array.from(
    document.querySelectorAll<HTMLElement>('article.card[data-zh][data-py][data-en]'),
  )

  return cards.flatMap((card, index) => {
    const hanzi = card.dataset.zh?.trim()
    const pinyin = card.dataset.py?.trim()
    const meaning = card.dataset.en?.trim()
    if (!hanzi || !pinyin || !meaning) return []

    const lessonMatch = card.dataset.lesson?.match(/第(\d+)课/)
    return [{
      id: `imported-${index}-${hanzi}`,
      hanzi,
      pinyin,
      meaning,
      partOfSpeech: card.dataset.tag?.trim() ? '专名' : '',
      example: '',
      sentenceTokens: [],
      lesson: lessonMatch ? Number(lessonMatch[1]) : null,
      properNoun: Boolean(card.dataset.tag?.trim()),
      hskLevel: null,
    }]
  })
}
