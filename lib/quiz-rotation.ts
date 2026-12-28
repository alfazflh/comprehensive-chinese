type BankEntry = { id: string }

type QuestionCategory = 'vocabulary' | 'grammar'

function shuffle<T>(items: readonly T[]) {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

export function takeFreshQuestions<T extends BankEntry>(
  userId: string,
  level: number,
  category: QuestionCategory,
  bank: readonly T[],
  count: number,
): T[] {
  if (!Number.isInteger(count) || count < 1 || count > bank.length) {
    throw new RangeError(`Tidak cukup soal unik untuk HSK ${level}.`)
  }

  const key = `hsk-question-rotation-v1:${userId}:${level}:${category}`
  let seenIds: Set<string>
  try {
    const saved = window.localStorage.getItem(key)
    const parsed: unknown = saved === null ? [] : JSON.parse(saved)
    if (!Array.isArray(parsed) || parsed.some((id) => typeof id !== 'string')) {
      throw new Error('Riwayat rotasi soal memiliki format yang tidak valid.')
    }
    seenIds = new Set(parsed)
  } catch {
    throw new Error('Riwayat soal tidak dapat dibaca. Bersihkan data situs lalu coba lagi.')
  }

  const unseen = shuffle(bank.filter((item) => !seenIds.has(item.id)))
  const selected = unseen.slice(0, count)
  if (selected.length < count) {
    const selectedIds = new Set(selected.map((item) => item.id))
    selected.push(...shuffle(bank.filter((item) => !selectedIds.has(item.id))).slice(0, count - selected.length))
  }

  const nextSeen = unseen.length >= count
    ? new Set([...seenIds, ...selected.map((item) => item.id)])
    : new Set(selected.map((item) => item.id))
  try {
    window.localStorage.setItem(key, JSON.stringify([...nextSeen]))
  } catch {
    throw new Error('Rotasi soal tidak dapat disimpan. Izinkan penyimpanan situs lalu coba lagi.')
  }

  return selected
}
