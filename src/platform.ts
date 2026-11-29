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

export function detectPlatform(): PlatformName {
  if (typeof window !== 'undefined' && window.Telegram?.WebApp?.initData) return 'telegram'
  if (typeof window !== 'undefined' && (window.vkBridge || window.vk_bridge_script)) return 'vk'
  return 'web'
}

export const PLATFORM: PlatformName = detectPlatform()

export function platformLabel() {
  if (PLATFORM === 'telegram') return 'Telegram'
  if (PLATFORM === 'vk') return 'VK'
  return 'Браузер'
}

export function initPlatform() {
  if (PLATFORM === 'telegram') {
    const tg = window.Telegram!.WebApp
    tg.ready()
    tg.expand()
    try {
      tg.setHeaderColor?.('#08080B')
    } catch {
      /* ignore */
    }
  }
  if (PLATFORM === 'vk') {
    try {
      window.vkBridge?.send('VKWebApp.ready')
    } catch {
      /* ignore */
    }
  }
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
