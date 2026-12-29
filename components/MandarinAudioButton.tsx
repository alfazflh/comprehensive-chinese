'use client'

import { useState } from 'react'
import { useLanguage } from '@/components/LanguageProvider'

export default function MandarinAudioButton({
  text,
  className = '',
}: {
  text: string
  className?: string
}) {
  const [unavailable, setUnavailable] = useState(false)
  const { t } = useLanguage()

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
      aria-label={unavailable ? t('audio.unsupported') : t('audio.listenText', { text })}
      title={unavailable ? t('audio.unsupportedTitle') : t('audio.title')}
    >
      {unavailable ? t('audio.unsupported') : `🔊 ${t('audio.listen')}`}
    </button>
  )
}
