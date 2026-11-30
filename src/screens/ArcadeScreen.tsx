import { useState } from 'react'
import { useStore } from '../store'
import { CASES, ITEM_MAP, RARITY_COLOR } from '../data'
import { formatNumber } from '../lib/image'
import type { Rarity } from '../types'

const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary']

/** Средний шанс редкости, посчитанный из реальных весов кейсов. */
const rarityChance = RARITIES.reduce(
  (acc, r) => {
    let hit = 0
    let total = 0
    for (const c of CASES) {
      const sum = c.entries.reduce((s, e) => s + e.weight, 0)
      total += sum
      hit += c.entries
        .filter((e) => (ITEM_MAP[e.itemId]?.rarity ?? 'common') === r)
        .reduce((s, e) => s + e.weight, 0)
    }
    acc[r] = total ? hit / total : 0
    return acc
  },
  {} as Record<Rarity, number>,
)

export default function ArcadeScreen() {
  const [mode, setMode] = useState<'clicker' | 'cases'>('clicker')
  const { coins, clicks, combo, tapClicker, openCase, adViews, watchAd, vip } = useStore()

  return (
    <>
      <div className="seg-control">
        <button className={`seg-btn ${mode === 'clicker' ? 'active' : ''}`} onClick={() => setMode('clicker')}>
          🪙 Кликер
        </button>
        <button className={`seg-btn ${mode === 'cases' ? 'active' : ''}`} onClick={() => setMode('cases')}>
          🎰 Кейсы
        </button>
        <button className="seg-btn" onClick={() => useStore.setState({ walletOpen: true })}>
          💳 Пополнить
        </button>
      </div>

      {mode === 'clicker' ? (
        <div className="clicker-wrap">
          <div className="clicker-btn" onClick={() => void tapClicker()}>
            🪙
          </div>
          <div className="combo-badge">
            Комбо x{combo} · жми быстро {vip && <span className="vip-badge">👑 x3</span>}
          </div>
          <div className="clicker-stats">
            <div className="stat">
              <b>{formatNumber(coins)}</b>
              <span>монет</span>
            </div>
            <div className="stat">
              <b>{formatNumber(clicks)}</b>
              <span>кликов</span>
            </div>
            <div className="stat">
              <b>2%</b>
              <span>шанс дропа</span>
            </div>
          </div>
          <p className="hint">
            Кликер — основной источник монет: он держит ежедневную активность, а монеты превращаются в
            предметы коллекции и открытие кейсов.
          </p>
        </div>
      ) : (
        <>
          <div className="ad-views-banner">
            <span className="ad-views-count">📺 {adViews}</span>
            <div>
              <b>Рекламных просмотров: {adViews}</b>
              <span>Посмотри рекламу — получишь просмотр на кейс и 5 монет</span>
            </div>
            <button className="chip accent clickable" onClick={() => void watchAd()}>
              Смотреть
            </button>
          </div>

          {CASES.map((c) => {
            const total = c.entries.reduce((s, e) => s + e.weight, 0)
            const enough = adViews >= c.videoCost
            return (
              <div className="case-card" key={c.id} style={{ ['--case-accent' as string]: c.accent }}>
                <div className="case-head">
                  <div className="case-emoji">{c.emoji}</div>
                  <div>
                    <div className="case-title">Кейс «{c.name}»</div>
                    <div className="odds">
                      {c.entries.length} предметов · самый частый —{' '}
                      {ITEM_MAP[c.entries[0].itemId]?.name.toLowerCase()}
                    </div>
                  </div>
                  <div className="case-price">🪙 {c.price}</div>
                </div>
                <div className="odds-chips">
                  {c.entries.map((e) => (
                    <span className="odds-chip" key={e.itemId}>
                      {ITEM_MAP[e.itemId]?.emoji} {ITEM_MAP[e.itemId]?.name}{' '}
                      <b>{((e.weight / total) * 100).toFixed(1)}%</b>
                    </span>
                  ))}
                </div>
                <div className="case-actions">
                  <button className="case-cta" onClick={() => void openCase(c.id, 'coins')}>
                    За 🪙 {c.price}
                  </button>
                  <button
                    className={`case-cta case-cta-video ${enough ? '' : 'disabled'}`}
                    onClick={() => {
                      if (enough) void openCase(c.id, 'video')
                      else void watchAd()
                    }}
                  >
                    📺 За {c.videoCost} видео
                    <span>{adViews}/{c.videoCost}</span>
                  </button>
                </div>
              </div>
            )
          })}
          <p className="hint">
            Кейсы открываются за монеты или за рекламные просмотры — это основной рекламный механик.
            Шансы опубликованы и фиксированы, дубликат переводится в монеты, выигрыш не выводится в
            реальные деньги.
          </p>
        </>
      )}

      <div className="section" style={{ marginTop: 18 }}>
        <div className="section-title">
          <span>Средний шанс редкости</span>
          <span>по всем кейсам</span>
        </div>
        <div className="clicker-stats">
          {RARITIES.map((r) => (
            <div className="stat" key={r} style={{ borderColor: RARITY_COLOR[r] }}>
              <b style={{ color: RARITY_COLOR[r], fontSize: 13 }}>
                {r === 'common' ? 'Обычн.' : r === 'rare' ? 'Редк.' : r === 'epic' ? 'Эпик' : 'Легенда'}
              </b>
              <span>{(rarityChance[r] * 100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
