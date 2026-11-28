import { useStore, type Tab } from '../store'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'rate', label: 'Рейт', icon: '🔥' },
  { id: 'top', label: 'Топ', icon: '🏆' },
  { id: 'profile', label: 'Профиль', icon: '👤' },
  { id: 'arcade', label: 'Аркада', icon: '🎰' },
]

export default function BottomNav() {
  const { tab, setTab } = useStore()
  return (
    <nav className="bottom-nav">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`nav-item ${tab === t.id ? 'active' : ''}`}
          onClick={() => setTab(t.id)}
        >
          <span className="nav-ico">{t.icon}</span>
          {t.label}
        </button>
      ))}
    </nav>
  )
}
