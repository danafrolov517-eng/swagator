import type {
  CriterionId,
  CustomItem,
  User,
  DuelPair,
  LookType,
  Order,
  Outfit,
  OutfitScore,
  Peers,
  ProfileStats,
  Rarity,
  Verdict,
} from './types'

export interface VoteResult {
  ok: boolean
  coins: number
  score: number
  swagScore: number
  carScore: number
  votes: number
  reward: number
}

export interface WalletData {
  coins: number
  clicks: number
  orders: Order[]
  adViews: number
  vip: boolean
}

export type FeedType = 'all' | 'fit' | 'car'
export type BoardType = 'overall' | 'swag' | 'car'

/**
 * Контракт API одинаков для мока (localStorage) и реального сервера.
 * Переключение — в src/api.ts, ничего больше трогать не нужно.
 */
export interface Api {
  getFeed(userId: string, type?: FeedType): Promise<{ items: OutfitScore[]; peers: Peers }>
  getLeaderboard(userId: string, by?: BoardType): Promise<OutfitScore[]>
  submitVote(
    userId: string,
    outfitId: string,
    criteria: Partial<Record<CriterionId, number>>,
    verdict: Verdict,
  ): Promise<VoteResult>
  uploadOutfit(
    userId: string,
    photo: string,
    items: string[],
    caption: string,
    type?: LookType,
  ): Promise<Outfit>
  uploadCustomItem(
    userId: string,
    photo: string,
    name: string,
    rarity: Rarity,
    kind?: 'fit' | 'car',
  ): Promise<{ id: string; photo: string }>
  getCustomItems(userId: string): Promise<CustomItem[]>
  getInventory(userId: string): Promise<Record<string, number>>
  getWallet(userId: string): Promise<WalletData>
  getProfile(userId: string): Promise<ProfileStats>
  buyItem(userId: string, itemId: string): Promise<{ ok: boolean; coins: number }>
  openCase(
    userId: string,
    caseId: string,
    pay?: 'coins' | 'video',
  ): Promise<{ ok: boolean; itemId: string; duplicate: boolean; coins: number; adViews: number }>
  watchAd(userId: string): Promise<{ ok: boolean; adViews: number; coins: number }>
  tapClicker(userId: string): Promise<{ coins: number; combo: number; dropped: string | null }>
  createOrder(userId: string, productId: string): Promise<Order & { invoiceUrl?: string }>
  confirmOrder(orderId: string): Promise<{ status: string }>
  getOrder(orderId: string): Promise<Order | null>
  /** Кто я на сервере (реальный аккаунт TG/ВК). */
  getMe?(userId: string): Promise<User>
  /** Приветственный экран: отметить, что письмо показано. */
  completeWelcome?(userId: string): Promise<void>
  /** true, если это первый запуск (показать приветствие). */
  takeWelcome?(): boolean
  /** Пара для дуэли «кто круче?». */
  getDuel?(userId: string): Promise<DuelPair>
  /** Голос в дуэли. */
  voteDuel?(userId: string, winnerId: string, loserId: string): Promise<void>
  /** Смена пользователя в демо-режиме (только для серверного режима с dev-авторизацией). */
  switchUser?(userId: string): Promise<void>
}
