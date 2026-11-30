import { useEffect, useState } from 'react'
import { useStore } from '../store'

/**
 * Рекламный оверлей.
 *
 * В прототипе показывает «заглушку» рекламного слота с таймером — так видно,
 * где и когда реклама будет стоять. В бою вместо заглушки ставится SDK
 * рекламной сети (UniAds / VK Ads / Telegram Ads / RuStore):
 *   rewarded → await sdk.showRewarded(); на успехе начисляем просмотр,
 *   interstitial → await sdk.showInterstitial().
 */
export default function AdOverlay() {
  const { adOpen, closeAd, watchAd } = useStore()
  const [left, setLeft] = useState(0)

  const rewarded = adOpen === 'rewarded'
  const total = rewarded ? 15 : 5

  useEffect(() => {
    if (!adOpen) return
    setLeft(total)
    const t = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000)
    return () => clearInterval(t)
  }, [adOpen, total])

  if (!adOpen) return null

  const ready = left === 0

  async function finish() {
    if (rewarded) await watchAd()
    closeAd()
  }

  return (
    <div className="ad-overlay">
      <div className="ad-player">
        <div className="ad-tag">Реклама</div>
        <div className="ad-creative">
          <div className="ad-creative-emoji">📢</div>
          <b>Здесь будет рекламный блок</b>
          <span>UniAds · VK Ads · Telegram Ads</span>
        </div>
        <div className="ad-timer">
          {ready ? (
            <button className="btn-primary" onClick={() => void finish()}>
              {rewarded ? 'Забрать награду' : 'Закрыть'}
            </button>
          ) : (
            <span>Реклама закончится через {left} с</span>
          )}
        </div>
      </div>
      <p className="hint ad-hint">
        {rewarded
          ? 'За просмотр рекламы получишь 1 просмотр на кейс и 5 монет.'
          : 'Показ рекламы: при первом открытии приложения и после каждых 10 оценок.'}
      </p>
    </div>
  )
}
