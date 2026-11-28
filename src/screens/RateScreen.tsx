import { useStore } from '../store'
import { CRITERIA, criteriaFor, ITEM_MAP, RARITY_COLOR, VERDICTS } from '../data'
import type { CriterionId } from '../types'

const FILTERS = [
  { id: 'all', label: '🔥 Всё' },
  { id: 'fit', label: '🧥 Лук' },
  { id: 'car', label: '🚘 Тачка' },
] as const

export default function RateScreen() {
  const {
    feed,
    feedIndex,
    draft,
    setCriterion,
    vote,
    skipped,
    skip,
    personas,
    persona,
    switchPersona,
    board,
    feedType,
    setFeedType,
  } = useStore()

  const visible = feed.filter((f) => !skipped.includes(f.outfit.id))
  const idx = Math.max(0, Math.min(feedIndex, visible.length - 1))
  const card = visible[idx]
  const criteria = card ? criteriaFor(card.outfit.type) : []

  return (
    <>
      <div className="seg-control">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={`seg-btn ${feedType === f.id ? 'active' : ''}`}
            onClick={() => void setFeedType(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="persona-row">
        {personas.map((p) => (
          <button
            key={p.id}
            className={`persona ${p.id === persona ? 'on' : ''}`}
            onClick={() => void switchPersona(p.id)}
          >
            <span className="avatar" style={{ background: p.color }}>
              {p.initials}
            </span>
            {p.name}
          </button>
        ))}
      </div>

      {!card ? (
        <div className="empty">
          <div className="empty-emoji">👑</div>
          <b>Здесь пока пусто</b>
          <p className="hint">
            {feedType === 'car'
              ? 'Ни одной тачки в ленте. Выложи свою — её оценят по тюнингу.'
              : 'Ты оценил всю ленту. Выложи свой лук — его оценят другие.'}
          </p>
        </div>
      ) : (
        <>
          <div className="rate-card">
            <div className={`rate-photo-wrap ${card.outfit.type === 'car' ? 'is-car' : ''}`}>
              <img className="rate-photo" src={card.outfit.photo} alt="Лук" />
              <div className="photo-top-left">
                <span className="glass-tag">
                  {card.outfit.type === 'car' ? '🚘 ТАЧКА' : '🧥 ЛУК'}
                </span>
                <span className="glass-tag">#{idx + 1}</span>
              </div>
              <div className="score-badge">
                <div className="score">{card.votes ? Math.round(card.score) : '—'}</div>
                <div className="votes">{card.votes} оценок</div>
              </div>
              <div className="owner-row">
                <span className="avatar" style={{ background: card.owner.color }}>
                  {card.owner.initials}
                </span>
                <div className="owner-meta">
                  <div className="owner-name">
                    {card.owner.name}
                    {card.owner.vip && <span className="vip-badge">👑 VIP</span>}
                    <span className="owner-handle">{card.owner.handle}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rate-body">
              {card.outfit.caption && <p className="caption">«{card.outfit.caption}»</p>}

              <div className="item-tags">
                {card.outfit.items.map((id) => {
                  const item = ITEM_MAP[id]
                  if (!item) return null
                  return (
                    <span className="item-tag" key={id}>
                      <i className="rarity-dot" style={{ background: RARITY_COLOR[item.rarity] }} />
                      {item.emoji} {item.name}
                    </span>
                  )
                })}
              </div>

              <div className="criteria">
                {criteria.map((c) => (
                  <div className="criterion-row" key={c.id}>
                    <div className="criterion-label">
                      <span>{c.emoji}</span>
                      {c.label}
                    </div>
                    <div className="segments">
                      {[1, 2, 3, 4, 5].map((v) => (
                        <button
                          key={v}
                          className={`segment ${draft[c.id] >= v ? 'active' : ''}`}
                          onClick={() => setCriterion(c.id as CriterionId, v)}
                          aria-label={`${c.label} ${v}`}
                        />
                      ))}
                    </div>
                    <div className="criterion-value">{draft[c.id].toFixed(1)}</div>
                  </div>
                ))}
              </div>

              <div className="verdicts">
                {VERDICTS.map((v) => (
                  <button
                    key={v.id}
                    className={`verdict v-${v.id === 'swag' ? 'swaag' : v.id}`}
                    onClick={() => void vote(v.id)}
                  >
                    <span className="v-emoji">{v.emoji}</span>
                    {v.label}
                  </button>
                ))}
              </div>

              <div className="secondary-actions">
                <button className="link-btn" onClick={() => skip(card.outfit.id)}>
                  Пропустить →
                </button>
                <button className="link-btn" onClick={() => useStore.setState({ uploadOpen: true })}>
                  📷 Выложить {card.outfit.type === 'car' ? 'тачку' : 'лук'}
                </button>
              </div>
            </div>
          </div>

          <div className="section" style={{ marginTop: 18 }}>
            <div className="section-title">
              <span>Топ сейчас</span>
              <span>{board.length} луков</span>
            </div>
            {board.slice(0, 3).map((b, i) => (
              <div className="board-row" key={b.outfit.id}>
                <div className="board-rank">{i + 1}</div>
                <img className="board-thumb" src={b.outfit.photo} alt="" />
                <div>
                  <div className="board-name">
                    {b.owner.name}
                    {b.owner.vip && <span className="vip-badge">👑</span>}
                  </div>
                  <div className="board-sub">
                    {b.votes} оценок · {b.outfit.type === 'car' ? 'тачка' : 'лук'}
                  </div>
                </div>
                <div className="board-score">{Math.round(b.score)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <button className="publish-sticker" onClick={() => useStore.setState({ uploadOpen: true })}>
        ＋<span>Выложить</span>
      </button>
    </>
  )
}

export const ALL_CRITERIA = CRITERIA
