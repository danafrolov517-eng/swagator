import Sheet from './Sheet'
import { useStore } from '../store'
import { VERDICTS } from '../data'

export default function ResultSheet() {
  const { resultOpen, nextCard } = useStore()
  const verdict = VERDICTS.find((v) => v.id === resultOpen?.verdict)

  return (
    <Sheet open={!!resultOpen} onClose={nextCard}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40 }}>{verdict?.emoji}</div>
        <div className="result-score">{Math.round(resultOpen?.score ?? 0)}</div>
        <div className="result-sub">
          {verdict?.label} · лук засчитан в рейтинг
        </div>
        <div className="chip accent" style={{ marginTop: 14 }}>
          🪙 +{resultOpen?.coins} монет
        </div>
        <p className="hint">
          Оценки других людей влияют на позицию в топе. Один голос на один лук — иначе накрутка.
        </p>
        <button className="btn-primary" onClick={nextCard}>
          Дальше
        </button>
      </div>
    </Sheet>
  )
}
