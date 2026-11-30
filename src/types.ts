export type Platform = 'telegram' | 'vk' | 'web'

/** Критерии оценки лука (одежды). */
export type SwagCriterionId = 'style' | 'drip' | 'vibe' | 'clean'

/** Критерии оценки тачки. */
export type CarCriterionId = 'tuning' | 'stance' | 'engine' | 'paint'

export type CriterionId = SwagCriterionId | CarCriterionId

/** Что оцениваем в карточке. */
export type LookType = 'fit' | 'car'

export type Verdict = 'swag' | 'ok' | 'cringe'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

export type ItemSource = 'case' | 'clicker' | 'shop' | 'upload'

export interface Criterion {
  id: CriterionId
  label: string
  emoji: string
  hint: string
}

export interface Item {
  id: string
  name: string
  emoji: string
  rarity: Rarity
  price: number
  source: ItemSource
  /** Тачка или шмотка — нужно для подсветки в коллекции. */
  kind: 'fit' | 'car'
}

export interface User {
  id: string
  name: string
  handle: string
  platform: Platform
  initials: string
  color: string
  vip?: boolean
}

export interface Outfit {
  id: string
  ownerId: string
  photo: string
  items: string[]
  caption: string
  type: LookType
  createdAt: number
}

export interface CustomItem {
  id: string
  ownerId: string
  name: string
  photo: string
  rarity: Rarity
  kind: 'fit' | 'car'
  createdAt: number
}

export interface Vote {  id: string
  outfitId: string
  userId: string
  criteria: Partial<Record<CriterionId, number>>
  verdict: Verdict
  createdAt: number
}

export interface CaseDef {
  id: string
  name: string
  emoji: string
  price: number
  /** Сколько рекламных просмотров нужно, чтобы открыть кейс. */
  videoCost: number
  accent: string
  entries: { itemId: string; weight: number }[]
}

export interface Order {
  id: string
  userId: string
  productId: string
  title: string
  stars: number
  coins: number
  status: 'pending' | 'paid' | 'failed'
  createdAt: number
}

export interface OutfitScore {
  outfit: Outfit
  owner: User
  score: number
  swagScore: number
  carScore: number
  votes: number
  criteria: Partial<Record<CriterionId, number>>
  myVote: Vote | null
}

export interface Peers {
  /** Сколько луков я оценил — столько же мне ответят. */
  youRated: number
  /** Сколько карточек ждут моей оценки прямо сейчас. */
  waitingForMe: number
  myOutfits: number
  myRatingsReceived: number
  myOutfitsWaiting: number
  /** Гарантия ответов: столько оценок ты получишь за столько оценок. */
  guarantee: number
}

export interface ProfileStats {
  outfits: number
  votesReceived: number
  votesGiven: number
  avgScore: number
  coins: number
  items: number
  casesOpened: number
  adViews: number
  days: number
  level: number
  nextLevelAt: number
  progress: number
  vip: boolean
  vipUntil: number | null
  rank: number | null
  duelsWon: number
  duelsLost: number
  peers: Peers
}

export interface DuelPair {
  a: OutfitScore
  b: OutfitScore
}
