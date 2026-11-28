import { useStore } from '../store'
import { ITEMS, ITEM_MAP, RARITY_COLOR, RARITY_LABEL } from '../data'
import { formatNumber } from '../lib/image'

/** Панель коллекции — живёт внутри вкладки «Профиль». */
export default function CollectionPanel() {
  const { inventory, customItems, coins, buyItem } = useStore()
  const owned = Object.entries(inventory).filter(([, n]) => n > 0)
  const total = ITEMS.length + customItems.length

  return (
    <>
      <div className="collection-head">
        <div>
          <div className="section-title" style={{ marginBottom: 2 }}>
            <span>Шмотки и детали</span>
          </div>
          <div className="collection-progress">
            {owned.length} из {total} предметов · 🪙 {formatNumber(coins)}
          </div>
        </div>
        <button className="chip clickable" onClick={() => useStore.setState({ uploadOpen: true })}>
          📷 Своя шмотка
        </button>
      </div>

      <div className="collection-grid">
        {ITEMS.map((item) => {
          const count = inventory[item.id] ?? 0
          const locked = count === 0
          return (
            <button
              key={item.id}
              className={`item-tile ${locked ? 'locked' : 'owned'} ${item.kind === 'car' ? 'is-car' : ''}`}
              style={!locked ? { borderColor: RARITY_COLOR[item.rarity] } : undefined}
              onClick={() => {
                if (locked) void buyItem(item.id)
              }}
            >
              {count > 1 && <span className="item-count">x{count}</span>}
              <div className="item-emoji">{item.emoji}</div>
              <div className="item-name">{item.name}</div>
              <div className="item-rarity" style={{ color: RARITY_COLOR[item.rarity] }}>
                {locked ? `🪙 ${item.price}` : RARITY_LABEL[item.rarity]}
              </div>
            </button>
          )
        })}

        {customItems.map((c) => {
          const count = inventory[c.id] ?? 0
          return (
            <div className="item-tile owned" key={c.id} style={{ borderColor: RARITY_COLOR[c.rarity] }}>
              {count > 1 && <span className="item-count">x{count}</span>}
              <div className="item-emoji" style={{ fontSize: 0 }}>
                <img
                  src={c.photo}
                  alt={c.name}
                  style={{ width: '100%', height: 42, objectFit: 'cover', borderRadius: 8, display: 'block' }}
                />
              </div>
              <div className="item-name">{c.name}</div>
              <div className="item-rarity" style={{ color: RARITY_COLOR[c.rarity] }}>
                {c.kind === 'car' ? 'тачка' : 'своя'}
              </div>
            </div>
          )
        })}
      </div>

      <p className="hint">
        Дубликаты предметов переводятся в монеты (30% от цены). Реальные вещи покупаются в магазине, а
        кейсы выпадают с опубликованными шансами — 18+.
      </p>
    </>
  )
}

export function itemById(id: string) {
  return ITEM_MAP[id]
}
