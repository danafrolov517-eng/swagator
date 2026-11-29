import Sheet from './Sheet'
import { useStore } from '../store'
import { PRODUCTS } from '../api'
import { VIP_PERKS } from '../data'
import { formatNumber } from '../lib/image'

export default function WalletSheet() {
  const { walletOpen, coins, purchase, toast, vip, adViews } = useStore()
  const orders = useStore((s) => s.orders)

  return (
    <Sheet open={walletOpen} onClose={() => useStore.setState({ walletOpen: false })}>
      <h2>Кошелёк</h2>
      <p className="sheet-sub">
        Баланс 🪙 {formatNumber(coins)} · 📺 просмотров {adViews} · оплата в тестовом режиме
      </p>

      {PRODUCTS.map((p) => (
        <div className="product" key={p.id}>
          <div className="p-emoji">{p.emoji}</div>
          <div>
            <div className="p-title">
              {p.title}
              {p.tag && <span className="tag-mini">{p.tag}</span>}
              {p.id === 'vip' && vip && <span className="tag-mini" style={{ color: 'var(--accent)' }}>АКТИВЕН</span>}
            </div>
            <div className="p-sub">{p.subtitle}</div>
          </div>
          <button className="p-price" onClick={() => void purchase(p.id)}>
            ⭐ {p.stars}
          </button>
        </div>
      ))}

      <div className="section-title">
        <span>Что даёт VIP</span>
        <span>100 ⭐ · 30 дней</span>
      </div>
      <div className="perks">
        {VIP_PERKS.map((p) => (
          <div className="perk" key={p.title}>
            <span className="perk-emoji">{p.emoji}</span>
            <div>
              <b>{p.title}</b>
              <div>{p.text}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="pay-note">
        ⭐ Telegram Stars и VK Pay в этой сборке имитируются: реальных списаний нет. Подключение боевых
        платежей — это 3 шага в бэкенде (см. <b>docs/ARCHITECTURE.md</b>).
      </div>

      {orders.length > 0 && (
        <>
          <div className="section-title">
            <span>История</span>
          </div>
          {orders.slice(0, 5).map((o) => (
            <div className="product" key={o.id}>
              <div className="p-emoji">🧾</div>
              <div>
                <div className="p-title">{o.title}</div>
                <div className="p-sub">
                  #{o.id.slice(-6)} ·{' '}
                  {new Date(o.createdAt).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <div className="p-price" style={{ color: o.status === 'paid' ? 'var(--accent)' : 'var(--muted)' }}>
                {o.status === 'paid' ? 'оплачено' : 'в обработке'}
              </div>
            </div>
          ))}
        </>
      )}

      <button className="btn-secondary" onClick={() => toast('Это демо: реальные Stars приходят из Bot API', 'info')}>
        Как подключить реальные платежи
      </button>
    </Sheet>
  )
}
