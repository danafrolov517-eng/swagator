import { useStore } from '../store'

const TABS = [
  { id: 'overall', label: '🏆 Общий' },
  { id: 'swag', label: '🔥 Свага' },
  { id: 'car', label: '🚘 Тачка' },
] as const

export default function TopScreen() {
  const { board, boardType, setBoardType } = useStore()

  return (
    <>
      <div className="seg-control">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`seg-btn ${boardType === t.id ? 'active' : ''}`}
            onClick={() => void setBoardType(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {board.length === 0 && <div className="empty">Пока пусто — выложи первым 👆</div>}

      {board.map((b, i) => (
        <div className={`board-row ${i === 0 ? 'top1' : ''}`} key={b.outfit.id}>
          <div className="board-rank">{i + 1}</div>
          <img className="board-thumb" src={b.outfit.photo} alt="" />
          <div>
            <div className="board-name">
              {b.owner.name}
              {b.owner.vip && <span className="vip-badge">👑 VIP</span>}
              <span className="owner-handle">{b.owner.handle}</span>
            </div>
            <div className="board-sub">
              {b.votes} оценок · {b.outfit.type === 'car' ? 'тачка' : 'лук'}
            </div>
            <div className="mini-bar">
              <i style={{ width: `${Math.min(100, b.score)}%` }} />
            </div>
          </div>
          <div className="board-score">{Math.round(b.score)}</div>
        </div>
      ))}

      <div className="ad-banner">
        <span className="ad-label">Реклама</span>
        <div className="ad-banner-text">
          <b>UniAds · VK Ads · Telegram Ads</b>
          <span>Слот баннера для рекламной сети — основной источник дохода</span>
        </div>
      </div>

      <p className="hint">
        «Свага» — рейтинг по лукам, «Тачка» — по тюнингу. Один человек голосует по одной карточке один
        раз, вес голоса зависит от активности аккаунта.
      </p>
    </>
  )
}
