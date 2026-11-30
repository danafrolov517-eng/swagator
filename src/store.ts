import { create } from 'zustand'
import * as api from './api'
import { isServerMode } from './api'
import { OUTFITS, USERS, seedVotes } from './data'
import { initDb, subscribeDb, type DbState } from './mockdb'
import { haptic } from './platform'
import type { BoardType, FeedType } from './apiContract'
import type { CriterionId, DuelPair, Order, Peers, ProfileStats, Rarity, User, Verdict } from './types'

export type Tab = 'rate' | 'top' | 'profile' | 'arcade'

interface Toast {
  id: number
  text: string
  tone: 'ok' | 'bad' | 'info'
}

const DEFAULT_CRITERIA: Record<CriterionId, number> = {
  style: 3,
  drip: 3,
  vibe: 3,
  clean: 3,
  tuning: 3,
  stance: 3,
  engine: 3,
  paint: 3,
}

/** Показываем межстраничную рекламу после каждых 10 оценок. */
const AD_EVERY_VOTES = 10

interface AppState {
  ready: boolean
  tab: Tab
  persona: string
  personas: typeof USERS

  feedType: FeedType
  boardType: BoardType

  feed: import('./types').OutfitScore[]
  feedIndex: number
  skipped: string[]
  draft: Record<CriterionId, number>

  board: import('./types').OutfitScore[]
  /** «Свои люди»: сколько ты оценил и сколько ждут твоей оценки. */
  peers: Peers
  /** Реальный аккаунт на сервере (в TG — твой Telegram-аккаунт). */
  me: User | null
  /** Показывать приветственный экран (первый запуск). */
  welcomeOpen: boolean
  /** Текущая пара для дуэли. */
  duel: DuelPair | null
  duelLoading: boolean
  /** Режим ленты: обычная оценка или дуэль. */
  mode: 'rate' | 'duel'
  inventory: Record<string, number>
  customItems: import('./types').CustomItem[]
  profile: ProfileStats | null

  coins: number
  clicks: number
  combo: number
  adViews: number
  vip: boolean
  orders: Order[]

  uploadOpen: boolean
  walletOpen: boolean
  resultOpen: null | { score: number; coins: number; verdict: Verdict }
  caseOpen: null | { itemId: string; duplicate: boolean }
  /** null | 'interstitial' | 'rewarded' — рекламный оверлей. */
  adOpen: null | 'interstitial' | 'rewarded'
  adPurpose: 'case' | 'views' | null
  adCaseId: string | null
  adPending: boolean
  votesSinceAd: number
  /** Код ошибки входа (null — всё ок). */
  authError: string | null
  /** На сервере разрешён демо-режим (переключение пользователей). */
  devMode: boolean

  toasts: Toast[]

  init(): Promise<void>
  retryInit(): Promise<void>
  dismissWelcome(): Promise<void>
  loadDuel(): Promise<void>
  pickWinner(winnerId: string, loserId: string): Promise<void>
  setTab(t: Tab): void
  setMode(m: 'rate' | 'duel'): void
  setFeedType(t: FeedType): Promise<void>
  setBoardType(t: BoardType): Promise<void>
  setCriterion(c: CriterionId, v: number): void
  vote(verdict: Verdict): Promise<void>
  skip(outfitId: string): void
  nextCard(): void
  switchPersona(id: string): Promise<void>
  refresh(): Promise<void>
  uploadOutfit(photo: string, items: string[], caption: string, type: 'fit' | 'car'): Promise<void>
  uploadCustomItem(photo: string, name: string, rarity: Rarity, kind: 'fit' | 'car'): Promise<void>
  tapClicker(): Promise<void>
  openCase(caseId: string, pay: 'coins' | 'video'): Promise<void>
  watchAd(): Promise<void>
  closeAd(): void
  buyItem(itemId: string): Promise<void>
  purchase(productId: string): Promise<void>
  closeCase(): void
  toast(text: string, tone?: Toast['tone']): void
  dropToast(id: number): void
}

function seedState() {
  return {
    votes: seedVotes(),
    outfits: [...OUTFITS],
    balances: { u_you: 120, u_kirill: 340, u_mira: 210 } as Record<string, number>,
    inventory: {
      u_you: { hoodie: 2, cap: 1, tee: 3, cargo: 1, wheels: 1 } as Record<string, number>,
      u_kirill: { hoodie: 1, cargo: 2 } as Record<string, number>,
    } as Record<string, Record<string, number>>,
    customItems: [],
    orders: [],
    clicks: { u_you: 148, u_kirill: 22 } as Record<string, number>,
    combo: {} as Record<string, number>,
    lastClickAt: {} as Record<string, number>,
    uploadedPhotos: {} as Record<string, string>,
    adViews: { u_you: 1 } as Record<string, number>,
    vipUntil: {} as Record<string, number>,
    freeCases: {} as Record<string, number>,
    adImpressions: {} as Record<string, number>,
  }
}

export const useStore = create<AppState>((set, get) => ({
  ready: false,
  tab: 'rate',
  persona: 'u_you',
  personas: USERS.filter((u) => ['u_you', 'u_kirill', 'u_mira'].includes(u.id)),
  feedType: 'all',
  boardType: 'overall',
  feed: [],
  feedIndex: 0,
  skipped: [],
  draft: { ...DEFAULT_CRITERIA },
  board: [],
  peers: { youRated: 0, waitingForMe: 0, myOutfits: 0, myRatingsReceived: 0, myOutfitsWaiting: 0, guarantee: 3 },
  me: null,
  welcomeOpen: false,
  duel: null,
  duelLoading: false,
  mode: 'rate',
  inventory: {},
  customItems: [],
  profile: null,
  coins: 120,
  clicks: 0,
  combo: 1,
  adViews: 0,
  vip: false,
  orders: [],
  uploadOpen: false,
  walletOpen: false,
  resultOpen: null,
  caseOpen: null,
  adOpen: null,
  adPurpose: null,
  adCaseId: null,
  adPending: false,
  votesSinceAd: 0,
  authError: null,
  devMode: true,
  toasts: [],

  async init() {
    if (!isServerMode) {
      initDb(seedState as unknown as () => DbState)
      subscribeDb(() => {
        void get().refresh()
      })
    }
    try {
      await get().refresh()
      set({ authError: null, devMode: api.devModeEnabled() })
      // Приветствие — только при самом первом запуске (рекламу показываем после него)
      if (api.takeWelcome?.()) {
        set({ welcomeOpen: true, ready: true })
        return
      }
    } catch (e) {
      const code = (e as { code?: string }).code ?? 'network_error'
      set({ authError: code })
      set({ ready: true })
      return
    }
    set({ ready: true })
    // Первая реклама при открытии приложения
    if (get().adOpen === null) set({ adOpen: 'interstitial', adPurpose: 'views' })
  },

  async dismissWelcome() {
    set({ welcomeOpen: false })
    await api.completeWelcome?.(get().persona)
    await get().refresh()
    // Первая реклама — сразу после приветствия
    if (get().adOpen === null) set({ adOpen: 'interstitial', adPurpose: 'views' })
  },

  async loadDuel() {
    set({ duelLoading: true })
    try {
      const duel = await api.getDuel?.(get().persona)
      set({ duel: duel ?? null })
    } catch {
      get().toast('Не удалось собрать пару — попробуй ещё раз', 'bad')
    } finally {
      set({ duelLoading: false })
    }
  },

  async pickWinner(winnerId: string, loserId: string) {
    await api.voteDuel?.(get().persona, winnerId, loserId)
    haptic('success')
    get().toast('Голос учтён: +5 монет', 'ok')
    set({ duel: null })
    await get().refresh()
  },

  async retryInit() {
    set({ authError: null, ready: false })
    await get().init()
  },

  async refresh() {
    const { persona, feedType, boardType } = get()
    const [{ items: feed, peers }, board, inventory, wallet, profile, customItems] = await Promise.all([
      api.getFeed(persona, feedType),
      api.getLeaderboard(persona, boardType),
      api.getInventory(persona),
      api.getWallet(persona),
      api.getProfile(persona),
      api.getCustomItems(persona),
    ])
    const me = (await api.getMe?.(persona)) ?? null
    set({
      feed,
      peers,
      me,
      board,
      inventory,
      customItems,
      profile,
      coins: wallet.coins,
      clicks: wallet.clicks,
      adViews: wallet.adViews,
      vip: wallet.vip,
      orders: wallet.orders,
    })
  },

  setTab(t) {
    set({ tab: t })
    haptic('select')
  },

  setMode(m) {
    set({ mode: m })
    haptic('select')
  },

  async setFeedType(t) {
    set({ feedType: t, feedIndex: 0, skipped: [], draft: { ...DEFAULT_CRITERIA } })
    haptic('select')
    await get().refresh()
  },

  async setBoardType(t) {
    set({ boardType: t })
    haptic('select')
    const board = await api.getLeaderboard(get().persona, t)
    set({ board })
  },

  setCriterion(c, v) {
    haptic('select')
    set((s) => ({ draft: { ...s.draft, [c]: v } }))
  },

  async vote(verdict) {
    const { feed, feedIndex, persona } = get()
    const card = feed[feedIndex]
    if (!card) return
    const ids = card.outfit.type === 'car' ? ['tuning', 'stance', 'engine', 'paint'] : ['style', 'drip', 'vibe', 'clean']
    const criteria = Object.fromEntries(ids.map((id) => [id, get().draft[id as CriterionId]]))
    const res = await api.submitVote(persona, card.outfit.id, criteria, verdict)
    if (!res.ok) {
      get().toast('Ты уже оценил этот лук', 'info')
      return
    }
    haptic(res.coins > 0 ? 'success' : 'light')
    set({ resultOpen: { score: res.score, coins: res.coins, verdict } })
    const votesSinceAd = get().votesSinceAd + 1
    set({ votesSinceAd })
    await get().refresh()
    // Каждые 10 оценок — реклама, но показываем её при переходе к следующей карточке,
    // чтобы не перекрывать окно результата
    if (votesSinceAd % AD_EVERY_VOTES === 0) set({ adPending: true })
  },

  skip(outfitId: string) {
    haptic('light')
    set((s) => ({ skipped: [...s.skipped, outfitId] }))
  },

  nextCard() {
    set({ resultOpen: null, draft: { ...DEFAULT_CRITERIA } })
    if (get().adPending) {
      set({ adPending: false, adOpen: 'interstitial', adPurpose: 'views' })
    }
  },

  async switchPersona(id) {
    set({ persona: id, feedIndex: 0, resultOpen: null, skipped: [] })
    haptic('light')
    await api.switchUser?.(id)
    await get().refresh()
    get().toast(`Ты теперь: ${get().personas.find((p) => p.id === id)?.name}`, 'info')
  },

  async uploadOutfit(photo, items, caption, type) {
    await api.uploadOutfit(get().persona, photo, items, caption, type)
    set({ uploadOpen: false })
    await get().refresh()
    get().toast(type === 'car' ? 'Тачка выложена — её оценят по тюнингу' : 'Лук выложен — теперь его оценят другие', 'ok')
    haptic('success')
  },

  async uploadCustomItem(photo, name, rarity, kind) {
    await api.uploadCustomItem(get().persona, photo, name, rarity, kind)
    await get().refresh()
    get().toast('Шмотка добавлена в коллекцию', 'ok')
    haptic('success')
  },

  async tapClicker() {
    const res = await api.tapClicker(get().persona)
    set({ coins: res.coins, combo: res.combo })
    haptic(res.combo > 2 ? 'medium' : 'light')
    if (res.dropped) {
      get().toast(`Выпал предмет: ${res.dropped}`, 'ok')
      await get().refresh()
    }
  },

  async openCase(caseId, pay = 'coins') {
    if (pay === 'video') {
      // Сначала смотрим рекламу — потом открываем кейс
      set({ adOpen: 'rewarded', adPurpose: 'case', adCaseId: caseId })
      return
    }
    const res = await api.openCase(get().persona, caseId, 'coins')
    if (!res.ok) {
      get().toast('Не хватает монет', 'bad')
      return
    }
    set({ caseOpen: { itemId: res.itemId, duplicate: res.duplicate }, coins: res.coins, adViews: res.adViews })
    haptic(res.duplicate ? 'warning' : 'success')
    await get().refresh()
  },

  async watchAd() {
    const res = await api.watchAd(get().persona)
    set({ adViews: res.adViews, coins: res.coins })
    await get().refresh()
  },

  closeAd() {
    const { adPurpose, adCaseId } = get()
    set({ adOpen: null, adPurpose: null })
    if (adPurpose === 'case' && adCaseId) {
      void get().openCase(adCaseId, 'coins')
    }
  },

  async buyItem(itemId) {
    const res = await api.buyItem(get().persona, itemId)
    if (!res.ok) {
      get().toast('Не хватает монет', 'bad')
      return
    }
    set({ coins: res.coins })
    haptic('success')
    await get().refresh()
    get().toast('Предмет куплен', 'ok')
  },

  async purchase(productId) {
    const order = await api.createOrder(get().persona, productId)
    get().toast(`Счёт #${order.id.slice(-6)} создан`, 'info')
    const res = await api.confirmOrder(order.id)
    if (res.status === 'paid') {
      haptic('success')
      await get().refresh()
      get().toast('Оплата прошла (тестовая)', 'ok')
    }
  },

  closeCase() {
    set({ caseOpen: null })
  },

  toast(text, tone = 'info') {
    const id = Date.now() + Math.random()
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }))
    setTimeout(() => get().dropToast(id), 2600)
  },

  dropToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  },
}))

export function personaName(id: string) {
  return USERS.find((u) => u.id === id)?.name ?? 'Ты'
}
