import type { Api, VoteResult, WalletData } from './apiContract'
import type { CriterionId, CustomItem, DuelPair, Order, Outfit, OutfitScore, Peers, ProfileStats, Rarity, Verdict } from './types'
import { getDb, mutate } from './mockdb'
import { CASES, CRITERIA, ITEMS, ITEM_MAP, USER_MAP, criteriaIdsFor, levelFor } from './data'

/**
 * Мок-слой API. Сигнатуры повторяют будущий REST-контракт (docs/API.md),
 * поэтому замена на реальный fetch — правка одного файла (src/remoteApi.ts).
 */

const LATENCY = 130

function delay<T>(value: T, ms = LATENCY): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

const VERDICT_OFFSET: Record<Verdict, number> = { swag: 8, ok: 1, cringe: -7 }

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

export function isVip(db = getDb(), userId: string) {
  const until = db.vipUntil[userId] ?? 0
  return until > Date.now()
}

/** Балл одного голоса по критериям карточки. */
function voteScore(criteria: Partial<Record<CriterionId, number>>, verdict: Verdict) {
  const values = Object.values(criteria).filter((v) => typeof v === 'number') as number[]
  if (!values.length) return 0
  const avg = values.reduce((s, v) => s + v, 0) / values.length
  return clamp((avg / 5) * 88 + VERDICT_OFFSET[verdict], 0, 100)
}

export function scoreOutfit(outfit: Outfit, userId: string): OutfitScore {
  const db = getDb()
  const votes = db.votes.filter((v) => v.outfitId === outfit.id)
  const ids = criteriaIdsFor(outfit.type)
  const criteria: Partial<Record<CriterionId, number>> = {}
  ids.forEach((id) => {
    const vals = votes.map((v) => v.criteria[id]).filter((v): v is number => typeof v === 'number')
    criteria[id] = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0
  })
  const score = votes.length ? votes.reduce((s, v) => s + voteScore(v.criteria, v.verdict), 0) / votes.length : 0
  const rounded = Math.round(score * 10) / 10
  const owner = USER_MAP[outfit.ownerId] ?? USER_MAP.u_you
  return {
    outfit,
    owner: { ...owner, vip: isVip(db, outfit.ownerId) },
    score: rounded,
    swagScore: outfit.type === 'fit' ? rounded : 0,
    carScore: outfit.type === 'car' ? rounded : 0,
    votes: votes.length,
    criteria,
    myVote: votes.find((v) => v.userId === userId) ?? null,
  }
}

export async function getFeed(
  userId: string,
  type: 'all' | 'fit' | 'car' = 'all',
): Promise<{ items: OutfitScore[]; peers: Peers }> {
  const db = getDb()
  const myVotes = db.votes.filter((v) => v.userId === userId)
  const myRaters = new Set(
    myVotes.map((v) => db.outfits.find((o) => o.id === v.outfitId)?.ownerId).filter(Boolean) as string[],
  )
  const list = db.outfits
    .filter((o) => (type === 'all' ? true : o.type === type))
    .map((o) => scoreOutfit(o, userId))
    .filter((o) => !o.myVote && o.outfit.ownerId !== userId)
    .sort((a, b) => {
      // 1. VIP — вперёд
      const vipA = isVip(db, a.outfit.ownerId) ? 1 : 0
      const vipB = isVip(db, b.outfit.ownerId) ? 1 : 0
      if (vipA !== vipB) return vipB - vipA
      // 2. Взаимность: сначала тем, кто оценил меня
      const recA = myRaters.has(a.outfit.ownerId) ? 1 : 0
      const recB = myRaters.has(b.outfit.ownerId) ? 1 : 0
      if (recA !== recB) return recB - recA
      // 3. Честная очередь: у кого меньше оценок — того раньше
      if (a.votes !== b.votes) return a.votes - b.votes
      return a.outfit.createdAt - b.outfit.createdAt
    })

  const myOutfits = db.outfits.filter((o) => o.ownerId === userId)
  const myRatingsReceived = db.votes.filter((v) => myOutfits.some((o) => o.id === v.outfitId)).length
  const peers: Peers = {
    youRated: myVotes.length,
    waitingForMe: list.filter((i) => i.votes < 3).length,
    myOutfits: myOutfits.length,
    myRatingsReceived,
    myOutfitsWaiting: myOutfits.filter((o) => (db.votes.filter((v) => v.outfitId === o.id).length ?? 0) < 3).length,
    guarantee: 3,
  }
  return delay({ items: list, peers })
}

export async function getLeaderboard(
  userId: string,
  by: 'overall' | 'swag' | 'car' = 'overall',
): Promise<OutfitScore[]> {
  const db = getDb()
  const list = db.outfits.map((o) => scoreOutfit(o, userId))
  const filtered = by === 'overall' ? list : list.filter((o) => o.outfit.type === (by === 'swag' ? 'fit' : 'car'))
  const sorted = filtered.sort((a, b) => {
    const va = by === 'overall' ? a.score : by === 'swag' ? a.swagScore : a.carScore
    const vb = by === 'overall' ? b.score : by === 'swag' ? b.swagScore : b.carScore
    return vb - va || b.votes - a.votes
  })
  return delay(sorted.slice(0, 50))
}

export async function submitVote(
  userId: string,
  outfitId: string,
  criteria: Partial<Record<CriterionId, number>>,
  verdict: Verdict,
): Promise<VoteResult & { swagScore: number; carScore: number }> {
  let result = { ok: false, coins: 0, score: 0, swagScore: 0, carScore: 0, votes: 0, reward: 0 }
  mutate((db) => {
    const existing = db.votes.find((v) => v.outfitId === outfitId && v.userId === userId)
    if (existing) return
    db.votes.push({
      id: `v_${userId}_${outfitId}_${Date.now()}`,
      outfitId,
      userId,
      criteria,
      verdict,
      createdAt: Date.now(),
    })
    const vip = isVip(db, userId)
    const reward = (verdict === 'swag' ? 8 : verdict === 'ok' ? 5 : 3) + (vip ? 1 : 0)
    db.balances[userId] = (db.balances[userId] ?? 0) + reward
    const outfit = db.outfits.find((o) => o.id === outfitId)
    const s = outfit ? scoreOutfit(outfit, userId) : null
    result = {
      ok: true,
      coins: db.balances[userId],
      score: s?.score ?? 0,
      swagScore: s?.swagScore ?? 0,
      carScore: s?.carScore ?? 0,
      votes: s?.votes ?? 0,
      reward,
    }
  })
  return delay(result as never)
}

export async function uploadOutfit(
  userId: string,
  photo: string,
  items: string[],
  caption: string,
  type: 'fit' | 'car' = 'fit',
): Promise<Outfit> {
  const outfit: Outfit = {
    id: `o_${userId}_${Date.now()}`,
    ownerId: userId,
    photo,
    items,
    caption,
    type,
    createdAt: Date.now(),
  }
  mutate((db) => {
    db.outfits.unshift(outfit)
    db.uploadedPhotos[outfit.id] = photo
  })
  return delay(outfit, 420)
}

export async function getCustomItems(userId: string): Promise<CustomItem[]> {
  const db = getDb()
  return delay(db.customItems.filter((i) => i.ownerId === userId))
}

export async function getInventory(userId: string) {
  const db = getDb()
  return delay(db.inventory[userId] ?? {})
}

export async function getWallet(userId: string): Promise<WalletData & { adViews: number; vip: boolean }> {
  const db = getDb()
  return delay({
    coins: db.balances[userId] ?? 0,
    clicks: db.clicks[userId] ?? 0,
    orders: db.orders.filter((o) => o.userId === userId).sort((a, b) => b.createdAt - a.createdAt),
    adViews: db.adViews[userId] ?? 0,
    vip: isVip(db, userId),
  })
}

export async function getProfile(userId: string): Promise<ProfileStats> {
  const db = getDb()
  const myOutfits = db.outfits.filter((o) => o.ownerId === userId)
  const myVotes = db.votes.filter((v) => myOutfits.some((o) => o.id === v.outfitId))
  const votesReceived = myVotes.length
  const votesGiven = db.votes.filter((v) => v.userId === userId).length
  const avg = myVotes.length
    ? myVotes.reduce((s, v) => s + voteScore(v.criteria, v.verdict), 0) / myVotes.length
    : 0
  const items = Object.values(db.inventory[userId] ?? {}).reduce((s, n) => s + n, 0)
  const actions = votesGiven + myOutfits.length * 3 + items
  const lvl = levelFor(actions)
  const vip = isVip(db, userId)
  return delay({
    outfits: myOutfits.length,
    votesReceived,
    votesGiven,
    avgScore: Math.round(avg * 10) / 10,
    coins: db.balances[userId] ?? 0,
    items,
    casesOpened: db.orders.length,
    adViews: db.adViews[userId] ?? 0,
    days: Math.max(1, Math.round((Date.now() - (db.orders[0]?.createdAt ?? Date.now())) / 86400000)),
    level: lvl.level,
    nextLevelAt: lvl.next,
    progress: lvl.progress,
    vip,
    vipUntil: db.vipUntil[userId] ?? null,
    rank: null,
    duelsWon: db.duels[userId]?.won ?? 0,
    duelsLost: db.duels[userId]?.lost ?? 0,
    peers: {
      youRated: votesGiven,
      waitingForMe: 0,
      myOutfits: myOutfits.length,
      myRatingsReceived: votesReceived,
      myOutfitsWaiting: myOutfits.filter(
        (o) => db.votes.filter((v) => v.outfitId === o.id).length < 3,
      ).length,
      guarantee: 3,
    },
  })
}

export async function buyItem(userId: string, itemId: string): Promise<{ ok: boolean; coins: number }> {
  let res = { ok: false, coins: 0 }
  mutate((db) => {
    const item = ITEM_MAP[itemId]
    if (!item) return
    const balance = db.balances[userId] ?? 0
    const price = isVip(db, userId) ? Math.round(item.price * 0.8) : item.price
    if (balance < price) return
    db.balances[userId] = balance - price
    grantItem(db, userId, itemId)
    res = { ok: true, coins: db.balances[userId] }
  })
  return delay(res)
}

function grantItem(db: ReturnType<typeof getDb>, userId: string, itemId: string) {
  const bag = db.inventory[userId] ?? {}
  bag[itemId] = (bag[itemId] ?? 0) + 1
  db.inventory[userId] = bag
}

export async function openCase(
  userId: string,
  caseId: string,
  pay: 'coins' | 'video' = 'coins',
): Promise<{ ok: boolean; itemId: string; duplicate: boolean; coins: number; adViews: number }> {
  let res = { ok: false, itemId: '', duplicate: false, coins: 0, adViews: 0 }
  mutate((db) => {
    const c = CASES.find((x) => x.id === caseId)
    if (!c) return
    const balance = db.balances[userId] ?? 0
    const views = db.adViews[userId] ?? 0
    const free = db.freeCases[userId] ?? 0

    if (pay === 'video') {
      if (views < c.videoCost) return
      db.adViews[userId] = views - c.videoCost
    } else if (free > 0) {
      db.freeCases[userId] = free - 1
    } else {
      if (balance < c.price) return
      db.balances[userId] = balance - c.price
    }

    const total = c.entries.reduce((s, e) => s + e.weight, 0)
    let r = Math.random() * total
    let picked = c.entries[0]
    for (const e of c.entries) {
      r -= e.weight
      if (r <= 0) {
        picked = e
        break
      }
    }
    const bag = db.inventory[userId] ?? {}
    const duplicate = (bag[picked.itemId] ?? 0) > 0
    if (duplicate) {
      const refund = Math.round((ITEM_MAP[picked.itemId]?.price ?? 100) * 0.3)
      db.balances[userId] = (db.balances[userId] ?? 0) + refund
    } else {
      grantItem(db, userId, picked.itemId)
    }
    res = {
      ok: true,
      itemId: picked.itemId,
      duplicate,
      coins: db.balances[userId] ?? 0,
      adViews: db.adViews[userId] ?? 0,
    }
  })
  return delay(res, 260)
}

/** Просмотр рекламы: +1 просмотр на кейс и +5 монет. */
export async function watchAd(userId: string): Promise<{ ok: boolean; adViews: number; coins: number }> {
  let res = { ok: false, adViews: 0, coins: 0 }
  mutate((db) => {
    db.adViews[userId] = (db.adViews[userId] ?? 0) + 1
    db.balances[userId] = (db.balances[userId] ?? 0) + 5
    db.adImpressions[userId] = (db.adImpressions[userId] ?? 0) + 1
    res = { ok: true, adViews: db.adViews[userId], coins: db.balances[userId] }
  })
  return delay(res, 60)
}

export async function tapClicker(userId: string): Promise<{ coins: number; combo: number; dropped: string | null }> {
  let res = { coins: 0, combo: 1, dropped: null as string | null }
  mutate((db) => {
    const now = Date.now()
    const last = db.lastClickAt[userId] ?? 0
    const combo = now - last < 1200 ? Math.min(5, (db.combo[userId] ?? 0) + 1) : 1
    db.combo[userId] = combo
    db.lastClickAt[userId] = now
    const vip = isVip(db, userId)
    const gain = combo * (vip ? 3 : 1)
    db.balances[userId] = (db.balances[userId] ?? 0) + gain
    db.clicks[userId] = (db.clicks[userId] ?? 0) + 1
    let dropped: string | null = null
    if (Math.random() < 0.02) {
      const pool = ITEMS.filter((i) => i.rarity === 'common' || i.rarity === 'rare')
      const item = pool[Math.floor(Math.random() * pool.length)]
      grantItem(db, userId, item.id)
      dropped = item.id
    }
    res = { coins: db.balances[userId], combo, dropped }
  })
  return delay(res, 20)
}

/* ---------------- Монетизация (тестовые платежи) ---------------- */

export interface Product {
  id: string
  title: string
  subtitle: string
  stars: number
  coins: number
  emoji: string
  tag?: string
}

export const PRODUCTS: Product[] = [
  { id: 'pack_100', title: '100 монет', subtitle: 'На старт', stars: 50, coins: 100, emoji: '🪙' },
  { id: 'pack_500', title: '500 монет', subtitle: 'Хит', stars: 250, coins: 500, emoji: '💰', tag: 'ХИТ' },
  { id: 'pack_1500', title: '1500 монет', subtitle: 'Больше выгоды', stars: 750, coins: 1500, emoji: '🏦' },
  { id: 'vip', title: 'VIP-статус', subtitle: '30 дней: знак, x3 клик, приоритет, скидка 20%', stars: 100, coins: 0, emoji: '👑' },
]

export async function createOrder(userId: string, productId: string) {
  const product = PRODUCTS.find((p) => p.id === productId)!
  const order: Order = {
    id: `ord_${Date.now()}`,
    userId,
    productId,
    title: product.title,
    stars: product.stars,
    coins: product.coins,
    status: 'pending',
    createdAt: Date.now(),
  }
  mutate((db) => db.orders.push(order))
  return delay(order, 300)
}

/**
 * В реальном приложении статус приходит из Telegram (successful_payment)
 * или из колбэка VK Pay. Здесь — имитация успешной оплаты.
 */
export async function confirmOrder(orderId: string) {
  let status = 'pending'
  mutate((db) => {
    const order = db.orders.find((o) => o.id === orderId)
    if (!order || order.status === 'paid') return
    order.status = 'paid'
    status = 'paid'
    if (order.coins > 0) {
      db.balances[order.userId] = (db.balances[order.userId] ?? 0) + order.coins
    }
    if (order.productId === 'vip') {
      db.vipUntil[order.userId] = Date.now() + 30 * 86400_000
      db.freeCases[order.userId] = (db.freeCases[order.userId] ?? 0) + 2
    }
  })
  await delay({ status }, 1200)
  return { status }
}

export async function getOrder(orderId: string) {
  const db = getDb()
  return delay(db.orders.find((o) => o.id === orderId) ?? null, 80)
}

export const cases = CASES

export function rarityOf(itemId: string): Rarity {
  return ITEM_MAP[itemId]?.rarity ?? 'common'
}

export function criteriaMeta() {
  return CRITERIA
}

/** Смена пользователя в демо-режиме — просто переключаем id. */
export async function switchUser(_userId: string) {
  return undefined
}

/** В мок-режиме «я» — это демо-персона. */
export async function getMe(userId: string) {
  const u = USER_MAP[userId] ?? USER_MAP.u_you
  return delay(u)
}

export async function completeWelcome(_userId: string) {
  return undefined
}

/** В мок-режиме приветствие показываем один раз на браузер. */
export function takeWelcome() {
  const key = 'swagator.welcomed'
  const seen = localStorage.getItem(key)
  if (seen) return false
  localStorage.setItem(key, '1')
  return true
}

/** Пара для дуэли. */
export async function getDuel(userId: string): Promise<DuelPair> {
  const db = getDb()
  const pool = db.outfits.filter((o) => o.ownerId !== userId)
  if (pool.length < 2) return delay({ a: scoreOutfit(pool[0], userId), b: scoreOutfit(pool[1], userId) })
  const i = Math.floor(Math.random() * pool.length)
  let j = Math.floor(Math.random() * (pool.length - 1))
  if (j >= i) j++
  return delay({ a: scoreOutfit(pool[i], userId), b: scoreOutfit(pool[j], userId) })
}

/** Голос в дуэли. */
export async function voteDuel(userId: string, winnerId: string, loserId: string): Promise<void> {
  mutate((db) => {
    const winner = db.outfits.find((o) => o.id === winnerId)
    const loser = db.outfits.find((o) => o.id === loserId)
    if (!winner || !loser) return
    const w = db.duels[winner.ownerId] ?? { won: 0, lost: 0 }
    const l = db.duels[loser.ownerId] ?? { won: 0, lost: 0 }
    db.duels[winner.ownerId] = { won: w.won + 1, lost: w.lost }
    db.duels[loser.ownerId] = { won: l.won, lost: l.lost + 1 }
    db.balances[userId] = (db.balances[userId] ?? 0) + 5
  })
  await delay(null, 200)
}

const mock: Api = {
  getFeed,
  getLeaderboard,
  submitVote,
  uploadOutfit,
  uploadCustomItem: async (userId, photo, name, rarity, kind = 'fit') => {
    const item = {
      id: `custom_${Date.now()}`,
      ownerId: userId,
      name,
      photo,
      rarity,
      kind,
      createdAt: Date.now(),
    }
    mutate((db) => {
      db.customItems.push(item)
      const bag = db.inventory[userId] ?? {}
      bag[item.id] = (bag[item.id] ?? 0) + 1
      db.inventory[userId] = bag
    })
    return delay({ id: item.id, photo }, 420)
  },
  getCustomItems,
  getInventory,
  getWallet,
  getProfile,
  buyItem,
  openCase,
  watchAd,
  tapClicker,
  createOrder,
  confirmOrder,
  getOrder,
  switchUser,
  getMe,
  completeWelcome,
  takeWelcome,
  getDuel,
  voteDuel,
}

export default mock
