import { useStore } from '../store'
import { platformLabel, PLATFORM } from '../platform'
import { formatNumber } from '../lib/image'

export default function TopBar() {
  const { coins, personas, persona, switchPersona, setTab, vip, me: realMe } = useStore()
  const current = realMe ?? personas.find((p) => p.id === persona)
  const next = personas[(personas.findIndex((p) => p.id === persona) + 1) % personas.length]

  return (
    <header className="topbar">
      <div className="brand">
        <i className="brand-dot" />
        <span>
          Свага<span>тор</span>
        </span>
      </div>
      <div className="topbar-spacer" />
      {vip && <span className="vip-badge big">👑</span>}
      <button
        className="chip clickable"
        onClick={() => void switchPersona(next.id)}
        title="Сменить пользователя (демо)"
      >
        <span className="avatar" style={{ width: 20, height: 20, fontSize: 8, background: current?.color }}>
          {current?.initials}
        </span>
        {current?.name ?? 'Ты'}
      </button>
      <button className="chip accent clickable" onClick={() => setTab('arcade')}>
        🪙 {formatNumber(coins)}
      </button>
      <span className="chip" title="Платформа">
        {PLATFORM === 'web' ? platformLabel() : PLATFORM === 'telegram' ? 'TG' : 'VK'}
      </span>
    </header>
  )
}
