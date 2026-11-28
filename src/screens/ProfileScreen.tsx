import { useState } from 'react'
import { useStore } from '../store'
import CollectionPanel from './CollectionScreen'
import { VIP_PERKS } from '../data'
import { formatNumber } from '../lib/image'

export default function ProfileScreen() {
  const { profile, personas, persona, switchPersona, vip, adViews } = useStore()
  const [tab, setTab] = useState<'items' | 'stats'>('items')
  const me = personas.find((p) => p.id === persona)

  const stats = [
    { emoji: '🧥', label: 'Выложено', value: profile?.outfits ?? 0 },
    { emoji: '⭐', label: 'Оценок получено', value: profile?.votesReceived ?? 0 },
    { emoji: '🤝', label: 'Оценок дано', value: profile?.votesGiven ?? 0 },
    { emoji: '📈', label: 'Средний балл', value: profile?.avgScore ?? 0 },
    { emoji: '🪙', label: 'Монет', value: formatNumber(profile?.coins ?? 0) },
    { emoji: '🎒', label: 'Предметов', value: profile?.items ?? 0 },
    { emoji: '📺', label: 'Просмотров рекламы', value: adViews },
    { emoji: '📅', label: 'Дней в игре', value: profile?.days ?? 1 },
  ]

  return (
    <>
      <div className="profile-card">
        <div className="profile-top">
          <span className={`avatar avatar-lg ${vip ? 'is-vip' : ''}`} style={{ background: me?.color }}>
            {me?.initials}
          </span>
          <div className="profile-id">
            <div className="profile-name">
              {me?.name}
              {vip && <span className="vip-badge big">👑 VIP</span>}
            </div>
            <div className="owner-handle">
              {me?.handle} · {me?.platform === 'telegram' ? 'Telegram' : me?.platform === 'vk' ? 'VK' : 'Браузер'}
            </div>
            <div className="profile-level">
              <span className="level-badge">Ур. {profile?.level ?? 1}</span>
              <div className="level-bar">
                <i style={{ width: `${Math.round((profile?.progress ?? 0) * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>

        {vip ? (
          <div className="vip-banner">
            👑 VIP активен — знак в ленте и топе, x3 к кликеру, +1 к оценкам, приоритет в ленте, скидка 20%
          </div>
        ) : (
          <button className="vip-banner vip-cta" onClick={() => useStore.setState({ walletOpen: true })}>
            👑 Стать VIP за 100 ⭐ — привилегии и золотой знак
          </button>
        )}

        <div className="profile-stats">
          {stats.map((s) => (
            <div className="stat" key={s.label}>
              <b>{s.value}</b>
              <span>
                {s.emoji} {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="seg-control">
        <button className={`seg-btn ${tab === 'items' ? 'active' : ''}`} onClick={() => setTab('items')}>
          👕 Шмотки
        </button>
        <button className={`seg-btn ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>
          📊 Статистика
        </button>
      </div>

      {tab === 'items' ? (
        <CollectionPanel />
      ) : (
        <>
          <div className="section-title">
            <span>Достижения</span>
            <span>уровень {profile?.level ?? 1}</span>
          </div>
          <div className="perks">
            {VIP_PERKS.map((p) => (
              <div className="perk" key={p.title}>
                <span className="perk-emoji">{p.emoji}</span>
                <div>
                  <b>{p.title}</b>
                  <div>{p.text}</div>
                </div>
                <span className={`perk-check ${vip ? 'on' : ''}`}>{vip ? '✓' : 'VIP'}</span>
              </div>
            ))}
          </div>

          <div className="persona-row" style={{ marginTop: 16 }}>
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
          <p className="hint">
            Переключатель нужен, чтобы посмотреть на приложение глазами другого пользователя — например,
            чтобы проверить, как выглядит профиль с VIP.
          </p>
        </>
      )}
    </>
  )
}
