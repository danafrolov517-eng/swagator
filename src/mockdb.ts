import type { CustomItem, Order, Outfit, Vote } from './types'

const KEY = 'swagator.db.v2'
const CHANNEL = 'swagator.sync.v2'

export interface DbState {
  votes: Vote[]
  outfits: Outfit[]
  customItems: CustomItem[]
  balances: Record<string, number>
  inventory: Record<string, Record<string, number>>
  orders: Order[]
  clicks: Record<string, number>
  combo: Record<string, number>
  lastClickAt: Record<string, number>
  uploadedPhotos: Record<string, string>
  /** Накопленные рекламные просмотры — тратятся на открытие кейсов. */
  adViews: Record<string, number>
  /** Момент окончания VIP (timestamp). */
  vipUntil: Record<string, number>
  /** Бесплатные кейсы от VIP. */
  freeCases: Record<string, number>
  adImpressions: Record<string, number>
  /** Дуэли: победы и поражения пользователя. */
  duels: Record<string, { won: number; lost: number }>
}

export function emptyDb(): DbState {
  return {
    votes: [],
    outfits: [],
    customItems: [],
    balances: {},
    inventory: {},
    orders: [],
    clicks: {},
    combo: {},
    lastClickAt: {},
    uploadedPhotos: {},
    adViews: {},
    vipUntil: {},
    freeCases: {},
    adImpressions: {},
    duels: {},
  }
}

let state: DbState = emptyDb()
const listeners = new Set<(s: DbState) => void>()

function read(): DbState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyDb()
    return { ...emptyDb(), ...(JSON.parse(raw) as DbState) }
  } catch {
    return emptyDb()
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* квота — работаем в памяти */
  }
  listeners.forEach((l) => l(state))
  try {
    const ch = new BroadcastChannel(CHANNEL)
    ch.postMessage('changed')
    ch.close()
  } catch {
    /* нет поддержки — ок */
  }
}

export function initDb(seed: () => DbState) {
  const existing = read()
  const fresh = !existing.votes.length && !existing.outfits.length
  state = fresh ? seed() : existing
  persist()
  try {
    const ch = new BroadcastChannel(CHANNEL)
    ch.onmessage = () => {
      state = read()
      listeners.forEach((l) => l(state))
    }
  } catch {
    /* ок */
  }
}

export function getDb() {
  return state
}

export function mutate(fn: (s: DbState) => void) {
  fn(state)
  persist()
}

export function subscribeDb(fn: (s: DbState) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function resetDb(seed: () => DbState) {
  state = seed()
  persist()
}
