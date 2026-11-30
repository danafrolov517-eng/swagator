/**
 * Адаптер платформ: один и тот же фронт работает в Telegram Mini App,
 * VK Mini App и в браузере (демо-режим).
 */

export type PlatformName = 'telegram' | 'vk' | 'web'

export interface PlatformUser {
  id: string
  name: string
  username: string
  platform: PlatformName
}

interface TelegramWebApp {
  initData: string
  initDataUnsafe?: { user?: { id: number; first_name: string; last_name?: string; username?: string } }
  colorScheme?: 'light' | 'dark'
  themeParams?: Record<string, string>
  ready(): void
  expand(): void
  close(): void
  setHeaderColor?(color: string): void
  openInvoice?(url: string, cb?: (status: string) => void): void
  HapticFeedback?: {
    impactOccurred(style: string): void
    notificationOccurred(type: string): void
    selectionChanged(): void
  }
  BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void }
  MainButton?: {
    setText(t: string): void
    show(): void
    hide(): void
    onClick(cb: () => void): void
    offClick(cb: () => void): void
  }
  sendData?(data: string): void
}

interface VkBridge {
  send(
    method: string,
    params?: Record<string, unknown>,
    callback?: (err: unknown, res: unknown) => void,
  ): unknown
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp }
    vkBridge?: VkBridge
    vk_bridge_script?: unknown
  }
}

/**
 * Определяем платформу В МОМЕНТЕ входа, а не при загрузке модуля:
 * SDK Telegram/VK может инициализироваться позже (медленная сеть, блокировщик),
 * и тогда ранняя проверка давала «браузер» вместо Telegram.
 */
export function detectPlatform(): PlatformName {
  if (typeof window === 'undefined') return 'web'
  if (window.Telegram?.WebApp?.initData) return 'telegram'
  // VK: мост может не загрузиться (блокировщик, CDN), но launch-параметры
  // всегда приходят в URL — по ним и определяем площадку
  if (window.vkBridge || window.vk_bridge_script) return 'vk'
  const q = window.location.search
  if (q.includes('vk_app_id') || q.includes('vk_user_id') || q.includes('vk_id')) return 'vk'
  return 'web'
}

export const PLATFORM: PlatformName = detectPlatform()

export function platformLabel() {
  if (PLATFORM === 'telegram') return 'Telegram'
  if (PLATFORM === 'vk') return 'VK'
  return 'Браузер'
}

/* ------------------------- VK Bridge ------------------------- */

let vkInitSent = false

/**
 * Инициализация VK Bridge. Без события VKWebAppInit ВК считает,
 * что мини-приложение не стартовало — и показывает пустой экран.
 */
export function initVkBridge() {
  if (vkInitSent || typeof window === 'undefined') return
  try {
    if (window.vkBridge?.send) {
      window.vkBridge.send('VKWebAppInit', {})
      vkInitSent = true
    }
  } catch {
    /* ignore */
  }
}

/**
 * Launch-параметры VK. Сначала спрашиваем у моста (там лежит подписанный набор),
 * если мост недоступен — берём их из URL (VK передаёт их и туда).
 */
export function getVkLaunchParams(): Promise<Record<string, string>> {
  return new Promise((resolve) => {
    const fallback = vkParamsFromUrl()
    const bridge = window.vkBridge
    if (!bridge?.send) {
      resolve(fallback)
      return
    }
    let done = false
    const finish = (params: Record<string, string>) => {
      if (done) return
      done = true
      resolve(params && Object.keys(params).length ? params : fallback)
    }
    const methods = ['VKWebAppGetLaunchParams', 'VKWebApp.getLaunchParams']
    let i = 0
    const tryNext = () => {
      if (i >= methods.length) return finish(fallback)
      const method = methods[i++]
      try {
        const maybe = bridge.send(method, {}, (err: unknown, res: unknown) => {
          if (err) return tryNext()
          finish(extractVkParams(res))
        }) as unknown
        if (maybe && typeof (maybe as Promise<unknown>).then === 'function') {
          ;(maybe as Promise<unknown>)
            .then((res) => finish(extractVkParams(res)))
            .catch(() => tryNext())
        }
      } catch {
        tryNext()
      }
    }
    tryNext()
    setTimeout(() => finish(fallback), 2000)
  })
}

function vkParamsFromUrl(): Record<string, string> {
  const params: Record<string, string> = {}
  if (typeof window === 'undefined') return params
  new URLSearchParams(window.location.search).forEach((value, key) => {
    params[key] = value
  })
  return params
}

function extractVkParams(res: unknown): Record<string, string> {
  const raw = (res ?? {}) as Record<string, unknown>
  const params = ((raw.launchParams as Record<string, string>) ?? raw) as Record<string, string>
  return params && Object.keys(params).length ? params : vkParamsFromUrl()
}

/* ---------------------- Ждём SDK перед входом ---------------------- */

let sdkPromise: Promise<void> | null = null

/**
 * Telegram SDK подгружается только внутри Telegram. Если мы внутри —
 * дожидаемся его, иначе определение платформы на входе может ошибиться.
 */
export function ensureSdk(): Promise<void> {
  if (sdkPromise) return sdkPromise
  sdkPromise = new Promise((resolve) => {
    const inTelegram =
      typeof window !== 'undefined' &&
      (window.location.hash.includes('tgWebAppData') || window.location.search.includes('tgWebAppData'))
    if (!inTelegram) {
      initVkBridge()
      resolve()
      return
    }
    if (window.Telegram?.WebApp?.initData) {
      initVkBridge()
      resolve()
      return
    }
    const onReady = () => {
      initVkBridge()
      resolve()
    }
    window.addEventListener('tg-sdk-ready', onReady, { once: true })
    // страховка: не ждём вечно
    setTimeout(onReady, 3000)
  })
  return sdkPromise
}

export function initPlatform() {
  void ensureSdk().then(() => {
    if (PLATFORM === 'telegram') {
      const tg = window.Telegram?.WebApp
      try {
        tg?.ready()
        tg?.expand()
        tg?.setHeaderColor?.('#08080B')
      } catch {
        /* ignore */
      }
    }
    initVkBridge()
  })
}

export function platformUser(): PlatformUser {
  if (PLATFORM === 'telegram') {
    const u = window.Telegram?.WebApp?.initDataUnsafe?.user
    if (u) {
      return {
        id: `tg_${u.id}`,
        name: [u.first_name, u.last_name].filter(Boolean).join(' '),
        username: u.username ? `@${u.username}` : 'telegram',
        platform: 'telegram',
      }
    }
  }
  if (PLATFORM === 'vk') {
    return { id: 'vk_user', name: 'VK-юзер', username: 'vk', platform: 'vk' }
  }
  return { id: 'u_you', name: 'Ты', username: 'you', platform: 'web' }
}

export function haptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'select' = 'light') {
  if (PLATFORM === 'telegram') {
    const h = window.Telegram?.WebApp?.HapticFeedback
    if (!h) return
    if (kind === 'select') h.selectionChanged()
    else if (kind === 'success' || kind === 'warning' || kind === 'error') h.notificationOccurred(kind)
    else h.impactOccurred(kind)
  } else if (PLATFORM === 'vk') {
    try {
      window.vkBridge?.send('VKWebApp.vibrate', { style: kind })
    } catch {
      /* ignore */
    }
  }
}

/** Открывает нативный платёжный шт. В демо-режиме — имитация. */
export function openPayment(url: string, onStatus: (status: string) => void) {
  if (PLATFORM === 'telegram' && window.Telegram?.WebApp?.openInvoice) {
    window.Telegram.WebApp.openInvoice(url, onStatus)
    return
  }
  onStatus('demo')
}

export function share(title: string, url: string) {
  if (PLATFORM === 'telegram') {
    const urlWithText = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`
    window.open(urlWithText, '_blank')
    return
  }
  if (PLATFORM === 'vk') {
    try {
      window.vkBridge?.send('VKWebApp.showShareBox', { link: url, title })
      return
    } catch {
      /* fallthrough */
    }
  }
  if (navigator.share) {
    navigator.share({ title, url }).catch(() => undefined)
    return
  }
  window.open(url, '_blank')
}

export function setBackButton(visible: boolean, onClick?: () => void) {
  if (PLATFORM !== 'telegram') return
  const bb = window.Telegram?.WebApp?.BackButton
  if (!bb) return
  if (visible) {
    bb.show()
    if (onClick) bb.onClick(onClick)
  } else {
    bb.hide()
  }
}
