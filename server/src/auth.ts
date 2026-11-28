import crypto from 'node:crypto'

/** Проверка подлинности initData Telegram Mini App (HMAC-SHA256, ключ — токен бота). */
export function verifyTelegramInitData(initData: string, botToken: string, maxAgeSec = 86400) {
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) return { ok: false as const, reason: 'no_hash' }

  const authDate = Number(params.get('auth_date') ?? 0)
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return { ok: false as const, reason: 'expired' }

  const checkString = [...params.entries()]
    .filter(([k]) => k !== 'hash')
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  const expected = crypto.createHmac('sha256', secret).update(checkString).digest('hex')

  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(hash, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false as const, reason: 'bad_hash' }

  const user = JSON.parse(params.get('user') ?? '{}')
  return {
    ok: true as const,
    user: {
      id: `tg_${user.id}`,
      platform: 'telegram',
      name: [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Игрок',
      username: user.username ?? null,
    },
  }
}

/**
 * Проверка подписи launch-параметров VK Mini App.
 * VK: vk_sign = HMAC-SHA256(secret_key, "k1=v1&k2=v2...") по отсортированным параметрам.
 */
export function verifyVkLaunchParams(
  params: Record<string, string | undefined>,
  appSecret: string,
  maxAgeSec = 86400,
) {
  const sign = params.vk_sign
  const ts = Number(params.vk_ts ?? 0)
  if (!sign) return { ok: false as const, reason: 'no_sign' }
  if (ts && Date.now() / 1000 - ts > maxAgeSec) return { ok: false as const, reason: 'expired' }

  const source = Object.entries(params)
    .filter(([k, v]) => k !== 'vk_sign' && v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')

  const expected = crypto.createHmac('sha256', appSecret).update(source).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(sign, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false as const, reason: 'bad_sign' }

  const userId = params.vk_user_id ?? params.user_id
  if (!userId) return { ok: false as const, reason: 'no_user' }

  return {
    ok: true as const,
    user: {
      id: `vk_${userId}`,
      platform: 'vk',
      name: params.vk_name ?? params.user_name ?? 'Игрок',
      username: params.vk_username ?? null,
    },
  }
}

export function newToken() {
  return crypto.randomBytes(24).toString('hex')
}
