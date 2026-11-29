import type { Api, BoardType, FeedType } from './apiContract'
import type {
  CriterionId,
  CustomItem,
  DuelPair,
  Order,
  Outfit,
  OutfitScore,
  Peers,
  ProfileStats,
  Rarity,
  Verdict,
} from './types'
import { PLATFORM } from './platform'

/**
 * Реальный API. Работает и с локальным сервером, и с боевым.
 *
 * BASE:
 *   - если задан VITE_API_URL — используется он (например https://api.swagator.ru);
 *   - иначе запросы идут на тот же origin (/api/...), что и фронт.
 *     В dev-режиме это работает через прокси Vite (см. vite.config.ts).
 */

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

let token: string | null = null
let loginPromise: Promise<string> | null = null
let devMode = false
let welcomeFlag = false

export class ApiError extends Error {
  code: string
  status: number
  constructor(code: string, status: number, message?: string) {
    super(message ?? code)
    this.code = code
    this.status = status
  }
}

/**
 * VK Mini App: launch-параметры (с подписью vk_sign) берём из моста VK —
 * это ровно тот набор, который подписал VK. Если мост недоступен — берём из URL.
 */
function vkParamsFromUrl(): Record<string, string> {
  const params: Record<string, string> = {}
  new URLSearchParams(window.location.search).forEach((value, key) => {
    params[key] = value
  })
  return params
}

function getVkLaunchParams(): Promise<Record<string, string>> {
  return new Promise((resolve) => {
    const fallback = vkParamsFromUrl()
    if (!window.vkBridge) {
      resolve(fallback)
      return
    }
    let done = false
    const finish = (params: Record<string, string>) => {
      if (done) return
      done = true
      resolve(params)
    }
    try {
      const maybePromise = window.vkBridge.send(
        'VKWebApp.getLaunchParams',
        {},
        (err: unknown, res: unknown) => {
          if (err) return finish(fallback)
          finish(extractVkParams(res))
        },
      ) as unknown
      // Новые версии моста отдают промис, старые — только колбэк
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        ;(maybePromise as Promise<unknown>)
          .then((res) => finish(extractVkParams(res)))
          .catch(() => finish(fallback))
      }
    } catch {
      finish(fallback)
    }
    setTimeout(() => finish(fallback), 2000)
  })
}

function extractVkParams(res: unknown): Record<string, string> {
  const raw = (res ?? {}) as Record<string, unknown>
  const params = ((raw.launchParams as Record<string, string>) ?? raw) as Record<string, string>
  return params && Object.keys(params).length ? params : vkParamsFromUrl()
}

async function login(): Promise<string> {
  if (token) return token
  // Несколько параллельных запросов не должны создавать десятки сессий.
  if (!loginPromise) {
    loginPromise = doLogin().finally(() => {
      loginPromise = null
    })
  }
  return loginPromise
}

async function doLogin(): Promise<string> {
  let body: Record<string, unknown>
  if (PLATFORM === 'telegram') {
    body = { platform: 'telegram', initData: window.Telegram?.WebApp?.initData ?? '' }
  } else if (PLATFORM === 'vk') {
    body = { platform: 'vk', vkParams: await getVkLaunchParams() }
  } else {
    // Обычный браузер — сервер заведёт гостя (id выдаёт сервер).
    body = { platform: 'web' }
  }

  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = (await res.json()) as {
    token?: string
    devMode?: boolean
    welcome?: boolean
    error?: string
  }
  if (!res.ok || !json.token) {
    throw new ApiError(json.error ?? 'login_failed', res.status)
  }
  token = json.token
  devMode = !!json.devMode
  if (json.welcome) welcomeFlag = true
  return token
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const auth = await login()
  const headers: Record<string, string> = { authorization: `Bearer ${auth}` }
  // content-type ставим только когда есть тело — иначе Fastify жалуется на пустой JSON
  if (init?.body) headers['content-type'] = 'application/json'
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    let code = 'request_failed'
    try {
      const body = (await res.json()) as { error?: string; reason?: string }
      code = body.error ?? code
    } catch {
      /* не JSON — оставим общий код */
    }
    throw new ApiError(code, res.status, path)
  }
  return (await res.json()) as T
}

/** Относительные ссылки на фото превращаем в абсолютные (фото отдаёт API). */
function withBase(photo: string) {
  if (!photo) return photo
  if (photo.startsWith('http')) return photo
  return `${BASE}${photo.startsWith('/') ? '' : '/'}${photo}`
}

function normalize(card: OutfitScore): OutfitScore {
  return { ...card, outfit: { ...card.outfit, photo: withBase(card.outfit.photo) } }
}

async function uploadFile(photo: string, name: string): Promise<string> {
  const file = dataUrlToFile(photo, name)

  // 1) Если сервер умеет в S3/R2 — льём фото напрямую в хранилище по подписанной ссылке.
  //    Это быстрее и не расходует память API-сервера.
  try {
    const presign = await request<{ url: string; publicUrl: string }>('/api/uploads/presign', {
      method: 'POST',
      body: JSON.stringify({ mime: file.type }),
    })
    const put = await fetch(presign.url, {
      method: 'PUT',
      headers: { 'content-type': file.type },
      body: file,
    })
    if (put.ok) return presign.publicUrl
  } catch {
    /* сервер без S3 — падаем на загрузку через API */
  }

  // 2) Fallback: загрузка через сам API (локальная разработка).
  const form = new FormData()
  form.append('file', file)
  const auth = await login()
  const up = await fetch(`${BASE}/api/uploads`, {
    method: 'POST',
    headers: { authorization: `Bearer ${auth}` },
    body: form,
  })
  if (!up.ok) throw new Error(`upload failed: ${up.status}`)
  const { url } = (await up.json()) as { url: string }
  return url
}

export const getFeed = async (_userId: string, type: FeedType = 'all') => {
  const json = await request<{ items: OutfitScore[]; peers: Peers }>(`/api/feed?type=${type}`)
  return { items: json.items.map(normalize), peers: json.peers }
}

export const getLeaderboard = async (_userId: string, by: BoardType = 'overall'): Promise<OutfitScore[]> => {
  const json = await request<{ items: OutfitScore[] }>(`/api/leaderboard?by=${by}`)
  return json.items.map(normalize)
}

export const submitVote = async (
  _userId: string,
  outfitId: string,
  criteria: Partial<Record<CriterionId, number>>,
  verdict: Verdict,
): Promise<{
  ok: boolean
  coins: number
  score: number
  swagScore: number
  carScore: number
  votes: number
  reward: number
}> => {
  const json = await request<{
    score: number
    swagScore: number
    carScore: number
    votes: number
    coins: number
    reward: number
  }>('/api/votes', { method: 'POST', body: JSON.stringify({ outfitId, criteria, verdict }) })
  return { ok: true, ...json }
}

export const uploadOutfit = async (
  _userId: string,
  photo: string,
  items: string[],
  caption: string,
  type: 'fit' | 'car' = 'fit',
): Promise<Outfit> => {
  const url = await uploadFile(photo, 'outfit.jpg')
  const json = await request<{ outfit: Outfit }>('/api/outfits', {
    method: 'POST',
    body: JSON.stringify({ photoUrl: url, items, caption, type }),
  })
  return { ...json.outfit, photo: withBase(json.outfit.photo) }
}

export const uploadCustomItem = async (
  _userId: string,
  photo: string,
  name: string,
  rarity: Rarity,
  kind: 'fit' | 'car' = 'fit',
): Promise<{ id: string; photo: string }> => {
  const url = await uploadFile(photo, 'item.jpg')
  const json = await request<{ item: { id: string; photoUrl: string } }>('/api/items/custom', {
    method: 'POST',
    body: JSON.stringify({ photoUrl: url, name, rarity, kind }),
  })
  return { id: json.item.id, photo: withBase(json.item.photoUrl) }
}

export const getCustomItems = async (_userId: string): Promise<CustomItem[]> => {
  const json = await request<{
    items: { id: string; name: string; photoUrl: string; rarity: Rarity; kind: 'fit' | 'car' }[]
  }>('/api/items/custom')
  return json.items.map((i) => ({
    id: i.id,
    name: i.name,
    photo: withBase(i.photoUrl),
    rarity: i.rarity,
    kind: i.kind,
    ownerId: '',
    createdAt: 0,
  }))
}

export const getInventory = async (_userId: string) => {
  const json = await request<{ inventory: Record<string, number> }>('/api/wallet')
  return json.inventory
}

export const getWallet = async (_userId: string) => {
  const json = await request<{
    coins: number
    clicks: number
    orders: Order[]
    adViews: number
    vip: boolean
  }>('/api/wallet')
  return json
}

export const getProfile = async (_userId: string): Promise<ProfileStats> => {
  return request<ProfileStats>('/api/profile')
}

export const buyItem = async (_userId: string, itemId: string) => {
  await request<{ ok: boolean }>('/api/shop/buy', {
    method: 'POST',
    body: JSON.stringify({ itemId }),
  })
  const wallet = await getWallet(_userId)
  return { ok: true, coins: wallet.coins }
}

export const openCase = async (_userId: string, caseId: string, pay: 'coins' | 'video' = 'coins') => {
  return request<{
    ok: boolean
    itemId: string
    duplicate: boolean
    coins: number
    adViews: number
  }>('/api/cases/open', { method: 'POST', body: JSON.stringify({ caseId, pay }) })
}

export const watchAd = async (_userId: string) => {
  return request<{ ok: boolean; adViews: number; coins: number }>('/api/ads/watch', { method: 'POST' })
}

export const tapClicker = async (_userId: string) => {
  const json = await request<{ coins: number; combo: number }>('/api/clicker/tap', { method: 'POST' })
  return { ...json, dropped: null }
}

export const createOrder = async (_userId: string, productId: string) => {
  const json = await request<{ order: Order; invoiceUrl?: string }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({ productId, provider: PLATFORM === 'telegram' ? 'telegram' : 'test' }),
  })
  return { ...json.order, invoiceUrl: json.invoiceUrl }
}

export const confirmOrder = async (orderId: string) => {
  const json = await request<{ order: Order }>(`/api/orders/${orderId}/confirm`, { method: 'POST' })
  return { status: json.order.status }
}

export const getOrder = async (orderId: string) => {
  const json = await request<{ order: Order | null }>(`/api/orders/${orderId}`)
  return json.order
}

/**
 * Переключение демо-пользователя — работает только когда сервер запущен
 * с ALLOW_DEV_AUTH=true (локальная разработка и демо-режим).
 */
export const switchUser = async (userId: string) => {
  if (!devMode) return
  localStorage.setItem('swagator.devId', userId)
  token = null
  await login()
}

export const isDevMode = () => devMode

function dataUrlToFile(dataUrl: string, name: string) {
  const [meta, data] = dataUrl.split(',')
  const mime = /:(.*?);/.exec(meta)?.[1] ?? 'image/jpeg'
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new File([bytes], name, { type: mime })
}

/** Приветствие показываем один раз — при первом входе. */
export const takeWelcome = () => {
  const w = welcomeFlag
  welcomeFlag = false
  return w
}

export const completeWelcome = async (_userId: string) => {
  await request<{ ok: boolean }>('/api/welcome', { method: 'POST' })
}

export const getDuel = async (_userId: string): Promise<DuelPair> => {
  const json = await request<{ a: OutfitScore; b: OutfitScore }>('/api/duels', { method: 'POST' })
  return { a: normalize(json.a), b: normalize(json.b) }
}

export const voteDuel = async (_userId: string, winnerId: string, loserId: string) => {
  await request<{ ok: boolean }>('/api/duels/vote', {
    method: 'POST',
    body: JSON.stringify({ winnerId, loserId }),
  })
}

const remote: Api = {
  getFeed,
  getLeaderboard,
  submitVote,
  uploadOutfit,
  uploadCustomItem,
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
  completeWelcome,
  takeWelcome,
  getDuel,
  voteDuel,
}

export default remote
