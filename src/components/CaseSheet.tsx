import Sheet from './Sheet'
import { useStore } from '../store'
import { ITEM_MAP, RARITY_COLOR, RARITY_LABEL } from '../data'

export default function CaseSheet() {
  const { caseOpen, closeCase } = useStore()
  const item = caseOpen ? ITEM_MAP[caseOpen.itemId] : null

  return (
    <Sheet open={!!caseOpen} onClose={closeCase}>
      {item && (
        <div className="drop-item">
          <div className="drop-emoji">{item.emoji}</div>
          <div className="drop-name" style={{ color: RARITY_COLOR[item.rarity] }}>
            {item.name}
          </div>
          <div className="item-rarity" style={{ color: RARITY_COLOR[item.rarity], marginTop: 4 }}>
            {RARITY_LABEL[item.rarity]}
          </div>
          {caseOpen?.duplicate ? (
            <p className="hint">
              Дубликат — предмет переведён в монеты (30% от цены). Повезло с фармом, но не с открытием.
            </p>
          ) : (
            <p className="hint">Предмет добавлен в коллекцию.</p>
          )}
        </div>
      )}
      <button className="btn-primary" onClick={closeCase}>
        Забрать
      </button>
    </Sheet>
  )
}
