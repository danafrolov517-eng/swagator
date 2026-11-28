export type CriterionId = 'style' | 'drip' | 'vibe' | 'clean' | 'tuning' | 'stance' | 'engine' | 'paint'

export const SWAG_CRITERIA: CriterionId[] = ['style', 'drip', 'vibe', 'clean']
export const CAR_CRITERIA: CriterionId[] = ['tuning', 'stance', 'engine', 'paint']

export const VERDICT_OFFSET: Record<string, number> = { swag: 8, ok: 1, cringe: -7 }

export function criteriaFor(type: string): CriterionId[] {
  return type === 'car' ? CAR_CRITERIA : SWAG_CRITERIA
}

export interface VoteRow {
  style: number
  drip: number
  vibe: number
  clean: number
  tuning: number
  stance: number
  engine: number
  paint: number
  verdict: string
  weight: number
}

export function voteScore(criteria: Partial<Record<CriterionId, number>>, verdict: string, weight = 1) {
  const values = Object.values(criteria).filter((v) => typeof v === 'number' && v > 0) as number[]
  if (!values.length) return 0
  const avg = values.reduce((s, v) => s + v, 0) / values.length
  return Math.max(0, Math.min(100, (avg / 5) * 88 + (VERDICT_OFFSET[verdict] ?? 0)))
}

/** Итоговый рейтинг карточки: взвешенное среднее по голосам. */
export function aggregate(votes: VoteRow[], type: string) {
  const ids = criteriaFor(type)
  if (!votes.length) {
    return { score: 0, votes: 0, criteria: {} as Partial<Record<CriterionId, number>> }
  }
  const totalWeight = votes.reduce((s, v) => s + v.weight, 0) || 1
  const criteria: Partial<Record<CriterionId, number>> = {}
  for (const id of ids) {
    const vals = votes.map((v) => (v[id] ?? 0) * v.weight).filter((v) => v > 0)
    criteria[id] = vals.length ? vals.reduce((s, v) => s + v, 0) / totalWeight : 0
  }
  const score =
    votes.reduce((s, v) => s + voteScore(criteriaOf(v, ids), v.verdict) * v.weight, 0) / totalWeight
  return { score: Math.round(score * 10) / 10, votes: votes.length, criteria }
}

function criteriaOf(v: VoteRow, ids: CriterionId[]) {
  const out: Partial<Record<CriterionId, number>> = {}
  for (const id of ids) if ((v[id] ?? 0) > 0) out[id] = v[id]
  return out
}

/**
 * Вес голоса (антифрод): свежие аккаунты с малой активностью весят меньше.
 */
export function voteWeight(userVotes: number, accountAgeHours: number) {
  if (userVotes >= 10) return 1
  if (accountAgeHours < 1) return 0.3
  if (userVotes < 3) return 0.6
  return 0.85
}
