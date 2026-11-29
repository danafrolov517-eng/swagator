import crypto from 'node:crypto'

/** Проверка подлинности initData Telegram Mini App (HMAC-SHA256, ключ — токен бота). */
export function verifyTelegramInitData(initData: string, botToken: string, maxAgeSec = 86400) {
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) return { ok: false as const, reason: 'no_hash' }

  const authDate = Number(params.get('auth_date') ?? 0)
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return { ok: false as const, reason: 'expired' }

  const checkString = [...params.entries()]
    // Bot API 8.0+ добавил в initData поле `signature` (подпись Telegram).
    // Его тоже нельзя включать в data_check_string — иначе хэш никогда не сойдётся.
    .filter(([k]) => k !== 'hash' && k !== 'signature')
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
 *
 * Алгоритм VK (dev.vk.ru → Mini apps → Signature of launch parameters):
 *   1. Берём только параметры, чьё имя начинается с `vk_`;
 *   2. Сортируем их по имени;
 *   3. Склеиваем `key=value` через `&` (значения url-encoded);
 *   4. `sign = base64url(HMAC_SHA256(строка, secure_key))` без `=`;
 *   5. Сравниваем с параметром `sign` из запроса.
 */
export function verifyVkLaunchParams(
  params: Record<string, string | undefined>,
  appSecret: string,
  maxAgeSec = 86400,
) {
  const sign = params.sign
  if (!sign) return { ok: false as const, reason: 'no_sign' }

  const ts = Number(params.vk_ts ?? 0)
  if (ts && Date.now() / 1000 - ts > maxAgeSec) return { ok: false as const, reason: 'expired' }

  const subset: [string, string][] = Object.entries(params)
    .filter(([k, v]) => k.startsWith('vk_') && typeof v === 'string')
    .map(([k, v]) => [k, v as string] as [string, string])
    .sort(([a], [b]) => (a < b ? -1 : 1))

  if (!subset.length) return { ok: false as const, reason: 'no_vk_params' }

  // Наборы параметров, которые VK мог подписать: все vk_*; все кроме vk_ts;
  // либо только те, что перечислены в sign_keys (если VK их прислал).
  const signKeys = params.sign_keys?.split(',').map((s) => s.trim()).filter(Boolean)
  const sets: Array<[string, string][]> = [subset]
  const withoutTs = subset.filter(([k]) => k !== 'vk_ts')
  if (withoutTs.length !== subset.length) sets.push(withoutTs)
  if (signKeys?.length) {
    const only = subset.filter(([k]) => signKeys.includes(k))
    if (only.length && only.length !== subset.length) sets.push(only)
  }

  // Пробуем несколько вариантов кодирования — VK использует http_build_query,
  // но в разных примерах встречается и «сырой» вариант.
  const encoders = [
    (v: string) => encodeURIComponent(v),
    (v: string) => encodeURIComponent(v).replace(/%20/g, '+'),
    (v: string) => v,
  ]

  for (const set of sets) {
    for (const encode of encoders) {
      const query = set.map(([k, v]) => `${k}=${encode(String(v))}`).join('&')
      const expected = crypto
        .createHmac('sha256', appSecret)
        .update(query)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
      if (expected === sign) {
        const userId = params.vk_user_id ?? params.vk_id
        if (!userId) return { ok: false as const, reason: 'no_user' }
        return {
          ok: true as const,
          user: {
            id: `vk_${userId}`,
            platform: 'vk',
            name: params.vk_name ?? params.vk_first_name ?? 'Игрок',
            username: params.vk_username ?? null,
          },
        }
      }
    }
  }

  return { ok: false as const, reason: 'bad_sign' }
}

export function newToken() {
  return crypto.randomBytes(24).toString('hex')
}
