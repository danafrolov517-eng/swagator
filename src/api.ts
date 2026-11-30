import mock from './mockApi'
import remote, { isDevMode as remoteDevMode } from './remoteApi'
import type { Api } from './apiContract'

/**
 * Переключатель источника данных:
 *   - по умолчанию (без .env) работает мок на localStorage — работает сразу, без сервера;
 *   - VITE_API=server (или заданный VITE_API_URL) — запросы идут в настоящий бэкенд,
 *     и тогда все, кто открыли ссылку, видят общую ленту и оценивают друг друга.
 */
const useServer = import.meta.env.VITE_API === 'server' || !!import.meta.env.VITE_API_URL

export const api: Api = useServer ? remote : mock

export const isServerMode = useServer

export const {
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
  getMe,
  completeWelcome,
  takeWelcome,
  getDuel,
  voteDuel,
} = api

export { PRODUCTS, cases, rarityOf, criteriaMeta } from './mockApi'

/** Разрешён ли на сервере демо-режим (переключение пользователей). */
export const devModeEnabled = () => (useServer ? remoteDevMode() : true)
