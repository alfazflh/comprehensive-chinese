'use client'

import { useState } from 'react'

export default function MandarinAudioButton({
  text,
  className = '',
}: {
  text: string
  className?: string
}) {
  const [unavailable, setUnavailable] = useState(false)

  const play = () => {
    if (!('speechSynthesis' in window)) {
      setUnavailable(true)
      return
    }

    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'zh-CN'
    utterance.rate = 0.85
    window.speechSynthesis.speak(utterance)
  }

  return (
    <button
      type="button"
      onClick={play}
      className={className}
      aria-label={unavailable ? 'Audio tidak didukung browser ini' : `Dengarkan ${text}`}
      title={unavailable ? 'Browser tidak mendukung Web Speech API' : 'Dengarkan pengucapan'}
    >
      {unavailable ? 'Audio tidak tersedia' : '🔊 Dengarkan'}
    </button>
  )
}
