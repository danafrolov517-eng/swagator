import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import { PrismaClient } from '@prisma/client'
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import path from 'node:path'
import { verifyTelegramInitData, verifyVkLaunchParams, newToken } from './auth.js'
import { aggregate, criteriaFor, voteWeight } from './score.js'
import { createStorage } from './storage.js'
import { CATALOG_CASES, CATALOG_ITEMS, PRODUCTS, VIP_DAYS } from './catalog.js'
import type { CriterionId } from './score.js'

const prisma = new PrismaClient()
const storage = createStorage()

const PORT = Number(process.env.PORT ?? 8080)
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? ''
const VK_SECRET = process.env.VK_APP_SECRET ?? ''
const ALLOW_DEV = process.env.ALLOW_DEV_AUTH !== 'false'
const ALLOW_TEST_PAY = process.env.ALLOW_TEST_PAYMENTS !== 'false'
const SESSION_DAYS = 30
const LEVEL_STEP = 2

const app = Fastify({ logger: true, bodyLimit: 8 * 1024 * 1024 })
await app.register(cors, { origin: true })
await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })

// Собранный фронт отдаём тем же сервером — чтобы на хостинге был ОДИН адрес
// (без CORS, без отдельного домена под статику). В проде фронт собирается заранее.
const STATIC_DIR = path.resolve(process.env.STATIC_DIR ?? '../dist')
const hasStatic = await fs
  .stat(STATIC_DIR)
  .then(() => true)
  .catch(() => false)
if (hasStatic) {
  await app.register(fastifyStatic, {
    root: STATIC_DIR,
    prefix: '/',
    index: ['index.html'],
    wildcard: true,
  })
  app.setNotFoundHandler((req, reply) => {
    if (/^\/(api|uploads|demo)/.test(req.url)) return reply.code(404).send({ error: 'not_found' })
    return reply.sendFile('index.html')
  })
  app.log.info(`Фронт отдаётся из ${STATIC_DIR}`)
}

app.decorateRequest('user', null)
app.addHook('preHandler', async (req, reply) => {
  const url = req.url
  // Токен нужен только для API. Статика (фронт), загруженные фото и демо-картинки — публичные.
  const isPublicApi =
    url.startsWith('/api/auth/login') ||
    url.startsWith('/api/webhooks') ||
    url.startsWith('/api/health') ||
    url.startsWith('/api/diagnostics')
  if (!url.startsWith('/api') || isPublicApi) return
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query as { token?: string }).token
  if (!token) return reply.code(401).send({ error: 'unauthorized' })
  const session = await prisma.session.findUnique({ where: { token }, include: { user: true } })
  if (!session || session.expiresAt < new Date()) return reply.code(401).send({ error: 'unauthorized' })
  ;(req as unknown as { user: { id: string } }).user = session.user
})

const me = (req: unknown) => (req as { user: { id: string } }).user

const AVATAR_COLORS = ['#C6FF3C', '#4DA3FF', '#FF7AA8', '#B36BFF', '#FFB020', '#3DDC84', '#7C5CFF', '#FF6B4A']

function colorFor(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

function isVipUser(u: { vipUntil: Date | null } | null) {
  return !!u?.vipUntil && u.vipUntil > new Date()
}

/* ------------------------------- Health ------------------------------- */

app.get('/api/health', async () => ({ ok: true, ts: Date.now() }))

/**
 * Диагностика окружения (без секретов): видно, что настроено, а что нет.
 * Открыть можно прямо в браузере: https://твой-адрес/api/diagnostics
 */
app.get('/api/diagnostics', async () => {
  let users = -1
  let dbOk = false
  try {
    users = await prisma.user.count()
    dbOk = true
  } catch (e) {
    app.log.error(e)
  }
  const endpoint = process.env.S3_ENDPOINT ?? ''
  return {
    version: '2.1',
    database: { ok: dbOk, users },
    telegram: {
      botToken: !!process.env.TELEGRAM_BOT_TOKEN,
      webhookSecret: !!process.env.TELEGRAM_WEBHOOK_SECRET,
    },
    vk: {
      appId: !!process.env.VK_APP_ID,
      secret: !!process.env.VK_APP_SECRET,
      secureKey: !!process.env.VK_APP_SECURE_KEY,
    },
    storage: {
      driver: process.env.S3_BUCKET ? 's3' : 'local',
      bucket: process.env.S3_BUCKET || null,
      endpoint: endpoint || null,
      region:
        process.env.S3_REGION && process.env.S3_REGION !== 'auto'
          ? process.env.S3_REGION
          : endpoint.includes('yandex')
            ? 'ru-central1'
            : 'auto',
      publicBase: process.env.S3_PUBLIC_BASE || null,
      accessKey: !!process.env.S3_ACCESS_KEY,
      secretKey: !!process.env.S3_SECRET_KEY,
    },
    auth: { allowDev: ALLOW_DEV, testPayments: ALLOW_TEST_PAY },
  }
})

/* -------------------------------- Auth -------------------------------- */

app.post('/api/auth/login', async (req, reply) => {
  const body = (req.body ?? {}) as {
    platform?: string
    initData?: string
    vkParams?: Record<string, string>
    devUserId?: string
  }

  let profile: { id: string; platform: string; name: string; username: string | null } | null = null

  if (body.platform === 'telegram' && body.initData) {
    if (!BOT_TOKEN) return reply.code(500).send({ error: 'telegram_not_configured' })
    const res = verifyTelegramInitData(body.initData, BOT_TOKEN)
    if (!res.ok) return reply.code(401).send({ error: 'bad_init_data', reason: res.reason })
    profile = res.user
  } else if (body.platform === 'vk' && body.vkParams) {
    // Подпись launch-параметров VK делается «защищённым ключом» (Access tokens → Secure key).
    // На всякий случай пробуем оба ключа: VK_APP_SECRET и VK_APP_SECURE_KEY.
    const candidates = [VK_SECRET, process.env.VK_APP_SECURE_KEY ?? ''].filter(Boolean)
    if (!candidates.length) return reply.code(500).send({ error: 'vk_not_configured' })
    let res = verifyVkLaunchParams(body.vkParams, candidates[0])
    if (!res.ok && candidates[1]) res = verifyVkLaunchParams(body.vkParams, candidates[1])
    if (!res.ok) return reply.code(401).send({ error: 'bad_vk_signature', reason: res.reason })
    profile = res.user
    // Дополняем профиль настоящим именем через VK API (сервисный ключ)
    const vkName = await fetchVkName(res.user.id.replace(/^vk_/, ''))
    if (vkName) profile = { ...profile, name: vkName, username: profile.username ?? null }
  } else if (body.platform === 'web') {
    // Открыли в обычном браузере (не в Telegram/ВК) — заводим гостя.
    // id генерирует сервер, клиент не может подделать чужого пользователя.
    profile = {
      id: `web_${crypto.randomUUID().slice(0, 12)}`,
      platform: 'web',
      name: 'Гость',
      username: 'guest',
    }
  } else if (ALLOW_DEV && body.platform === 'dev') {
    profile = {
      id: `dev_${body.devUserId ?? 'you'}`,
      platform: 'dev',
      name: 'Демо-юзер',
      username: body.devUserId ?? 'you',
    }
  }

  if (!profile) return reply.code(400).send({ error: 'unsupported_platform' })

  const user = await prisma.user.upsert({
    where: { id: profile.id },
    update: { name: profile.name, username: profile.username },
    create: {
      id: profile.id,
      platform: profile.platform,
      name: profile.name,
      username: profile.username,
      // Приветственный бонус новому участнику
      coins: 300,
      adViews: 2,
      freeCases: 1,
    },
  })

  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  const token = newToken()
  await prisma.session.create({
    data: {
      token,
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000),
    },
  })

  return {
    token,
    user: publicUser(user),
    devMode: ALLOW_DEV,
    welcome: !user.welcomeSeen,
  }
})

/** Экран приветствия: отмечаем, что письмо показано. */
app.post('/api/welcome', async (req) => {
  const user = me(req)
  await prisma.user.update({ where: { id: user.id }, data: { welcomeSeen: true } })
  return { ok: true }
})

app.get('/api/me', async (req) => {
  const user = await prisma.user.findUnique({ where: { id: me(req).id } })
  return { user: user ? publicUser(user) : null }
})

function publicUser(user: {
  id: string
  platform: string
  name: string | null
  username: string | null
  coins: number
  clicks: number
  adViews: number
  vipUntil: Date | null
}) {
  return {
    id: user.id,
    platform: user.platform,
    name: user.name,
    username: user.username,
    coins: user.coins,
    clicks: user.clicks,
    adViews: user.adViews,
    vip: isVipUser(user),
    vipUntil: user.vipUntil ? user.vipUntil.getTime() : null,
  }
}

/* ------------------------------- Outfits ------------------------------- */

app.post('/api/outfits', async (req, reply) => {
  const user = me(req)
  const body = (req.body ?? {}) as {
    photoUrl?: string
    items?: string[]
    caption?: string
    type?: string
  }
  if (!body.photoUrl) return reply.code(400).send({ error: 'photoUrl_required' })

  const outfit = await prisma.outfit.create({
    data: {
      ownerId: user.id,
      photoUrl: body.photoUrl,
      items: JSON.stringify(body.items ?? []),
      caption: body.caption?.slice(0, 200) ?? null,
      type: body.type === 'car' ? 'car' : 'fit',
      status: process.env.AUTO_APPROVE === 'false' ? 'moderation' : 'active',
    },
  })
  await prisma.rateEvent.create({ data: { userId: user.id, kind: 'upload' } })
  return { outfit: serializeOutfit(outfit) }
})

app.get('/api/feed', async (req) => {
  const user = me(req)
  const type = ((req.query as { type?: string }).type ?? 'all') as 'all' | 'fit' | 'car'
  const outfits = await prisma.outfit.findMany({
    where: {
      status: 'active',
      ownerId: { not: user.id },
      ...(type === 'all' ? {} : { type }),
    },
    include: { votes: true, owner: true },
    orderBy: { createdAt: 'desc' },
    take: 40,
  })
  const voted = new Set(
    (await prisma.vote.findMany({ where: { userId: user.id }, select: { outfitId: true } })).map(
      (v) => v.outfitId,
    ),
  )
  // «Свои люди»: кто оценивал меня — тому отвечаю первым (взаимность)
  const myVotes = await prisma.vote.findMany({
    where: { userId: user.id },
    include: { outfit: { select: { ownerId: true } } },
  })
  const myRaters = new Set(myVotes.map((v) => v.outfit.ownerId))

  const items = outfits
    .filter((o) => !voted.has(o.id))
    .map((o) => scoreCard(o, user.id))
    .sort((a, b) => {
      // 1. VIP — вперёд (привилегия)
      const vipA = isVipUser(a.owner as never) ? 1 : 0
      const vipB = isVipUser(b.owner as never) ? 1 : 0
      if (vipA !== vipB) return vipB - vipA
      // 2. Взаимность: сначала тем, кто оценил меня
      const recA = myRaters.has(a.outfit.ownerId) ? 1 : 0
      const recB = myRaters.has(b.outfit.ownerId) ? 1 : 0
      if (recA !== recB) return recB - recA
      // 3. Честная очередь: у кого меньше оценок — того раньше (новичкам отвечают быстрее)
      if (a.votes !== b.votes) return a.votes - b.votes
      return a.outfit.createdAt.getTime() - b.outfit.createdAt.getTime()
    })

  // Счётчики «Своих людей»
  const myOutfits = await prisma.outfit.findMany({
    where: { ownerId: user.id, status: 'active' },
    include: { votes: { select: { id: true } } },
  })
  const myRatingsReceived = myOutfits.reduce((s, o) => s + o.votes.length, 0)
  const peers = {
    youRated: myVotes.length,
    waitingForMe: items.filter((i) => i.votes < 3).length,
    myOutfits: myOutfits.length,
    myRatingsReceived,
    myOutfitsWaiting: myOutfits.filter((o) => o.votes.length < 3).length,
    guarantee: 3,
  }

  return { items, peers }
})

app.get('/api/leaderboard', async (req) => {
  const user = me(req)
  const by = ((req.query as { by?: string }).by ?? 'overall') as 'overall' | 'swag' | 'car'
  const outfits = await prisma.outfit.findMany({
    where: { status: 'active' },
    include: { votes: true, owner: true },
    take: 500,
  })
  let cards = outfits.map((o) => scoreCard(o, user.id))
  if (by === 'swag') cards = cards.filter((c) => c.outfit.type === 'fit')
  if (by === 'car') cards = cards.filter((c) => c.outfit.type === 'car')
  cards.sort((a, b) => b.score - a.score || b.votes - a.votes)
  return { items: cards.slice(0, 50) }
})

/* -------------------------------- Duels ------------------------------- */

/** Пара для дуэли: «кто круче?» — сравниваем двух обычных людей. */
app.post('/api/duels', async (req, reply) => {
  const user = me(req)
  const pool = await prisma.outfit.findMany({
    where: { status: 'active', ownerId: { not: user.id } },
    include: { votes: true, owner: true },
    take: 60,
  })
  if (pool.length < 2) return reply.code(404).send({ error: 'not_enough_cards' })
  const i = Math.floor(Math.random() * pool.length)
  let j = Math.floor(Math.random() * (pool.length - 1))
  if (j >= i) j++
  return { a: scoreCard(pool[i], user.id), b: scoreCard(pool[j], user.id) }
})

app.post('/api/duels/vote', async (req, reply) => {
  const user = me(req)
  const body = (req.body ?? {}) as { winnerId?: string; loserId?: string }
  if (!body.winnerId || !body.loserId) return reply.code(400).send({ error: 'ids_required' })
  const [winner, loser] = await Promise.all([
    prisma.outfit.findUnique({ where: { id: body.winnerId } }),
    prisma.outfit.findUnique({ where: { id: body.loserId } }),
  ])
  if (!winner || !loser) return reply.code(404).send({ error: 'card_not_found' })
  if (winner.ownerId === user.id) return reply.code(400).send({ error: 'self_duel' })

  await prisma.duel.create({
    data: { voterId: user.id, winnerId: winner.id, loserId: loser.id },
  })
  await prisma.user.update({ where: { id: winner.ownerId }, data: { duelsWon: { increment: 1 } } })
  await prisma.user.update({ where: { id: loser.ownerId }, data: { duelsLost: { increment: 1 } } })
  await prisma.user.update({ where: { id: user.id }, data: { coins: { increment: 5 } } })
  await prisma.rateEvent.create({ data: { userId: user.id, kind: 'duel' } })
  return { ok: true, coins: 5 }
})

/* -------------------------------- Votes -------------------------------- */

app.post('/api/votes', async (req, reply) => {
  const user = me(req)
  const body = (req.body ?? {}) as {
    outfitId?: string
    criteria?: Partial<Record<CriterionId, number>>
    verdict?: string
  }
  if (!body.outfitId) return reply.code(400).send({ error: 'outfitId_required' })

  const outfit = await prisma.outfit.findUnique({ where: { id: body.outfitId } })
  if (!outfit) return reply.code(404).send({ error: 'outfit_not_found' })
  if (outfit.ownerId === user.id) return reply.code(400).send({ error: 'self_vote' })

  const exists = await prisma.vote.findUnique({
    where: { outfitId_userId: { outfitId: body.outfitId, userId: user.id } },
  })
  if (exists) return reply.code(409).send({ error: 'already_voted' })

  const meUser = await prisma.user.findUnique({ where: { id: user.id } })
  const vip = isVipUser(meUser)
  if (!vip) {
    const hourAgo = new Date(Date.now() - 3600_000)
    const recent = await prisma.vote.count({ where: { userId: user.id, createdAt: { gte: hourAgo } } })
    if (recent >= 60) return reply.code(429).send({ error: 'rate_limited' })
  }

  const totalVotes = await prisma.vote.count({ where: { userId: user.id } })
  const ageHours = meUser ? (Date.now() - meUser.createdAt.getTime()) / 3600_000 : 0
  const weight = voteWeight(totalVotes, ageHours)

  const ids = criteriaFor(outfit.type)
  const clamp = (n: unknown) => Math.max(1, Math.min(5, Number(n ?? 3)))
  const criteria = body.criteria ?? {}
  const verdict = ['swag', 'ok', 'cringe'].includes(body.verdict ?? '') ? body.verdict! : 'ok'

  const vote = await prisma.vote.create({
    data: {
      outfitId: outfit.id,
      userId: user.id,
      style: ids.includes('style') ? clamp(criteria.style) : 0,
      drip: ids.includes('drip') ? clamp(criteria.drip) : 0,
      vibe: ids.includes('vibe') ? clamp(criteria.vibe) : 0,
      clean: ids.includes('clean') ? clamp(criteria.clean) : 0,
      tuning: ids.includes('tuning') ? clamp(criteria.tuning) : 0,
      stance: ids.includes('stance') ? clamp(criteria.stance) : 0,
      engine: ids.includes('engine') ? clamp(criteria.engine) : 0,
      paint: ids.includes('paint') ? clamp(criteria.paint) : 0,
      verdict,
      weight,
    },
  })

  const reward = (verdict === 'swag' ? 8 : verdict === 'ok' ? 5 : 3) + (vip ? 1 : 0)
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { coins: { increment: reward } },
  })
  await prisma.rateEvent.create({ data: { userId: user.id, kind: 'vote' } })

  const votes = await prisma.vote.findMany({ where: { outfitId: outfit.id } })
  const agg = aggregate(votes, outfit.type)
  return {
    vote: { id: vote.id },
    score: agg.score,
    swagScore: outfit.type === 'fit' ? agg.score : 0,
    carScore: outfit.type === 'car' ? agg.score : 0,
    votes: agg.votes,
    coins: updated.coins,
    reward,
  }
})

/* ------------------------------- Uploads ------------------------------- */

app.post('/api/uploads', async (req, reply) => {
  const user = me(req)
  const file = await req.file()
  if (!file) return reply.code(400).send({ error: 'file_required' })
  if (!file.mimetype.startsWith('image/')) return reply.code(415).send({ error: 'not_an_image' })
  const buffer = await file.toBuffer()
  if (buffer.length > 10 * 1024 * 1024) return reply.code(413).send({ error: 'too_large' })
  const url = await storage.save(buffer, file.mimetype)
  await prisma.rateEvent.create({ data: { userId: user.id, kind: 'upload' } })
  return { url }
})

app.post('/api/uploads/presign', async (req, reply) => {
  const body = (req.body ?? {}) as { mime?: string }
  const mime = body.mime ?? 'image/jpeg'
  if (!mime.startsWith('image/')) return reply.code(415).send({ error: 'not_an_image' })
  if (!storage.presign) return reply.code(501).send({ error: 'presign_not_supported' })
  try {
    const res = await storage.presign(mime)
    return res
  } catch (e) {
    app.log.error(e)
    return reply.code(500).send({ error: 'presign_failed' })
  }
})

app.get('/uploads/:name', async (req, reply) => {
  const name = (req.params as { name: string }).name
  const dir = process.env.UPLOAD_DIR ?? path.resolve('uploads')
  try {
    const buf = await fs.readFile(path.join(dir, name))
    return reply.header('content-type', name.endsWith('.png') ? 'image/png' : 'image/jpeg').send(buf)
  } catch {
    return reply.code(404).send({ error: 'not_found' })
  }
})

app.get('/demo/:name', async (req, reply) => {
  const name = (req.params as { name: string }).name
  const dir = path.resolve('demo')
  try {
    const buf = await fs.readFile(path.join(dir, name))
    return reply.header('content-type', 'image/jpeg').send(buf)
  } catch {
    return reply.code(404).send({ error: 'not_found' })
  }
})

/* --------------------------- Профиль из VK API --------------------------- */

const vkNameCache = new Map<string, string>()

/** Имя пользователя VK через users.get (нужен сервисный ключ). */
async function fetchVkName(userId: string): Promise<string | null> {
  if (!VK_SECRET || !userId) return null
  const cached = vkNameCache.get(userId)
  if (cached) return cached
  try {
    const url = `https://api.vk.com/method/users.get?user_ids=${encodeURIComponent(userId)}&access_token=${encodeURIComponent(VK_SECRET)}&v=5.199&fields=first_name,last_name`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    const json = (await res.json()) as { response?: { first_name?: string; last_name?: string }[] }
    const u = json.response?.[0]
    if (!u) return null
    const name = [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
    if (name) vkNameCache.set(userId, name)
    return name || null
  } catch {
    return null
  }
}

/* -------------------------------- Items -------------------------------- */

app.get('/api/items/custom', async (req) => {
  const user = me(req)
  const items = await prisma.item.findMany({ where: { ownerId: user.id, source: 'upload' } })
  return {
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      photoUrl: i.photoUrl,
      rarity: i.rarity,
      kind: i.kind,
    })),
  }
})

app.post('/api/items/custom', async (req, reply) => {
  const user = me(req)
  const body = (req.body ?? {}) as { photoUrl?: string; name?: string; rarity?: string; kind?: string }
  if (!body.photoUrl || !body.name) return reply.code(400).send({ error: 'photoUrl_and_name_required' })
  const item = await prisma.item.create({
    data: {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: body.name.slice(0, 60),
      emoji: body.kind === 'car' ? '🔧' : '📦',
      rarity: ['common', 'rare', 'epic', 'legendary'].includes(body.rarity ?? '') ? body.rarity! : 'rare',
      price: 0,
      source: 'upload',
      kind: body.kind === 'car' ? 'car' : 'fit',
      photoUrl: body.photoUrl,
      ownerId: user.id,
    },
  })
  await prisma.inventory.upsert({
    where: { userId_itemId: { userId: user.id, itemId: item.id } },
    update: { count: { increment: 1 } },
    create: { userId: user.id, itemId: item.id, count: 1 },
  })
  return { item: { id: item.id, name: item.name, photoUrl: item.photoUrl, rarity: item.rarity, kind: item.kind } }
})

/* ------------------------------- Wallet ------------------------------- */

app.get('/api/wallet', async (req) => {
  const user = me(req)
  const [row, inventory, orders] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id } }),
    prisma.inventory.findMany({ where: { userId: user.id } }),
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
  ])
  return {
    coins: row?.coins ?? 0,
    clicks: row?.clicks ?? 0,
    adViews: row?.adViews ?? 0,
    vip: isVipUser(row),
    inventory: Object.fromEntries(inventory.map((i) => [i.itemId, i.count])),
    orders: orders.map((o) => publicOrder(o)),
  }
})

app.get('/api/profile', async (req) => {
  const user = me(req)
  const row = await prisma.user.findUnique({ where: { id: user.id } })
  const myOutfits = await prisma.outfit.findMany({ where: { ownerId: user.id }, include: { votes: true } })
  const votesReceived = myOutfits.reduce((s, o) => s + o.votes.length, 0)
  const votesGiven = await prisma.vote.count({ where: { userId: user.id } })
  const avg = votesReceived
    ? myOutfits.reduce((s, o) => s + aggregate(o.votes, o.type).score, 0) / myOutfits.length
    : 0
  const inventory = await prisma.inventory.findMany({ where: { userId: user.id } })
  const items = inventory.reduce((s, i) => s + i.count, 0)
  const casesOpened = await prisma.caseDrop.count({ where: { userId: user.id } })
  const actions = votesGiven + myOutfits.length * 3 + items
  const level = Math.max(1, Math.floor(Math.sqrt(Math.max(actions, 1) / LEVEL_STEP)) + 1)
  const current = (level - 1) * (level - 1) * LEVEL_STEP
  const next = level * level * LEVEL_STEP

  return {
    outfits: myOutfits.length,
    votesReceived,
    votesGiven,
    avgScore: Math.round(avg * 10) / 10,
    coins: row?.coins ?? 0,
    items,
    casesOpened,
    adViews: row?.adViews ?? 0,
    days: row ? Math.max(1, Math.round((Date.now() - row.createdAt.getTime()) / 86400000)) : 1,
    level,
    nextLevelAt: next,
    progress: Math.max(0, Math.min(1, (actions - current) / Math.max(1, next - current))),
    vip: isVipUser(row),
    vipUntil: row?.vipUntil ? row.vipUntil.getTime() : null,
    rank: null,
    duelsWon: row?.duelsWon ?? 0,
    duelsLost: row?.duelsLost ?? 0,
    peers: {
      youRated: votesGiven,
      myRatingsReceived: votesReceived,
      myOutfits: myOutfits.length,
      guarantee: 3,
    },
  }
})

const lastClick = new Map<string, number>()
const comboMap = new Map<string, number>()

app.post('/api/clicker/tap', async (req) => {
  const user = me(req)
  const now = Date.now()
  const prev = lastClick.get(user.id) ?? 0
  const combo = now - prev < 1200 ? Math.min(5, (comboMap.get(user.id) ?? 0) + 1) : 1
  comboMap.set(user.id, combo)
  lastClick.set(user.id, now)

  const row = await prisma.user.findUnique({ where: { id: user.id } })
  const vip = isVipUser(row)
  const gain = combo * (vip ? 3 : 1)
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { coins: { increment: gain }, clicks: { increment: 1 } },
  })
  return { coins: updated.coins, combo, gain }
})

app.post('/api/shop/buy', async (req, reply) => {
  const user = me(req)
  const { itemId } = (req.body ?? {}) as { itemId?: string }
  const item = CATALOG_ITEMS.find((i) => i.id === itemId)
  if (!item) return reply.code(404).send({ error: 'item_not_found' })
  const row = await prisma.user.findUnique({ where: { id: user.id } })
  if (!row) return reply.code(404).send({ error: 'user_not_found' })
  const price = isVipUser(row) ? Math.round(item.price * 0.8) : item.price
  if (row.coins < price) return reply.code(400).send({ error: 'not_enough_coins' })
  await prisma.user.update({ where: { id: user.id }, data: { coins: { decrement: price } } })
  await prisma.inventory.upsert({
    where: { userId_itemId: { userId: user.id, itemId: item.id } },
    update: { count: { increment: 1 } },
    create: { userId: user.id, itemId: item.id, count: 1 },
  })
  return { ok: true, price }
})

app.post('/api/cases/open', async (req, reply) => {
  const user = me(req)
  const body = (req.body ?? {}) as { caseId?: string; pay?: 'coins' | 'video' }
  const c = CATALOG_CASES.find((x) => x.id === body.caseId)
  if (!c) return reply.code(404).send({ error: 'case_not_found' })
  const row = await prisma.user.findUnique({ where: { id: user.id } })
  if (!row) return reply.code(404).send({ error: 'user_not_found' })

  if (body.pay === 'video') {
    if (row.adViews < c.videoCost) return reply.code(400).send({ error: 'not_enough_ad_views' })
    await prisma.user.update({ where: { id: user.id }, data: { adViews: { decrement: c.videoCost } } })
  } else if (row.freeCases > 0) {
    await prisma.user.update({ where: { id: user.id }, data: { freeCases: { decrement: 1 } } })
  } else {
    if (row.coins < c.price) return reply.code(400).send({ error: 'not_enough_coins' })
    await prisma.user.update({ where: { id: user.id }, data: { coins: { decrement: c.price } } })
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
  const existing = await prisma.inventory.findUnique({
    where: { userId_itemId: { userId: user.id, itemId: picked.itemId } },
  })
  const duplicate = !!existing && existing.count > 0
  let refund = 0
  if (duplicate) {
    const item = CATALOG_ITEMS.find((i) => i.id === picked.itemId)
    refund = Math.round((item?.price ?? 100) * 0.3)
    await prisma.user.update({ where: { id: user.id }, data: { coins: { increment: refund } } })
  } else {
    await prisma.inventory.create({ data: { userId: user.id, itemId: picked.itemId, count: 1 } })
  }
  await prisma.caseDrop.create({
    data: { userId: user.id, caseId: c.id, itemId: picked.itemId, duplicate },
  })
  const after = await prisma.user.findUnique({ where: { id: user.id } })
  return {
    ok: true,
    itemId: picked.itemId,
    duplicate,
    refund,
    coins: after?.coins ?? 0,
    adViews: after?.adViews ?? 0,
  }
})

/** Просмотр рекламы: +1 просмотр на кейс и +5 монет. */
app.post('/api/ads/watch', async (req) => {
  const user = me(req)
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { adViews: { increment: 1 }, coins: { increment: 5 } },
  })
  await prisma.rateEvent.create({ data: { userId: user.id, kind: 'ad' } })
  return { ok: true, adViews: updated.adViews, coins: updated.coins }
})

/* ------------------------------- Payments ------------------------------- */

app.get('/api/catalog', async () => ({ items: CATALOG_ITEMS, cases: CATALOG_CASES, products: PRODUCTS }))

app.post('/api/orders', async (req, reply) => {
  const user = me(req)
  const { productId, provider } = (req.body ?? {}) as { productId?: string; provider?: string }
  const product = PRODUCTS.find((p) => p.id === productId)
  if (!product) return reply.code(404).send({ error: 'product_not_found' })

  const order = await prisma.order.create({
    data: {
      userId: user.id,
      productId: product.id,
      title: product.title,
      stars: product.stars,
      coins: product.coins,
      provider: provider ?? 'test',
    },
  })

  // Telegram Stars: счёт создаёт сервер, клиент открывает его через WebApp.openInvoice
  if (order.provider === 'telegram' && BOT_TOKEN) {
    const invoiceUrl = await createStarsInvoice(order.id, product)
    return { order: publicOrder(order), invoiceUrl }
  }
  return { order: publicOrder(order), mode: order.provider === 'test' ? 'test' : 'provider' }
})

app.post('/api/orders/:id/confirm', async (req, reply) => {
  if (!ALLOW_TEST_PAY) return reply.code(403).send({ error: 'test_payments_disabled' })
  const { id } = req.params as { id: string }
  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) return reply.code(404).send({ error: 'order_not_found' })
  if (order.status === 'paid') return { order: publicOrder(order) }
  await prisma.order.update({ where: { id }, data: { status: 'paid', paidAt: new Date() } })
  await grantOrder(order)
  return { order: publicOrder({ ...order, status: 'paid' }) }
})

app.get('/api/orders/:id', async (req, reply) => {
  const { id } = req.params as { id: string }
  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) return reply.code(404).send({ error: 'order_not_found' })
  return { order: publicOrder(order) }
})

/** Начисление покупки: монеты и/или VIP. */
async function grantOrder(order: { id: string; userId: string; coins: number; productId: string }) {
  if (order.coins > 0) {
    await prisma.user.update({ where: { id: order.userId }, data: { coins: { increment: order.coins } } })
  }
  if (order.productId === 'vip') {
    await prisma.user.update({
      where: { id: order.userId },
      data: {
        vipUntil: new Date(Date.now() + VIP_DAYS * 86400_000),
        freeCases: { increment: 2 },
      },
    })
  }
}

/** Вебхук Telegram: бот присылает successful_payment после оплаты Stars. */
app.post('/api/webhooks/telegram', async (req, reply) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET
  if (secret && req.headers['x-telegram-bot-api-secret-token'] !== secret)
    return reply.code(403).send({ error: 'bad_secret' })

  const body = (req.body ?? {}) as {
    update_id?: number
    message?: { successful_payment?: { invoice_payload?: string; telegram_payment_charge_id?: string } }
  }
  const payment = body.message?.successful_payment
  if (!payment?.invoice_payload) return { ok: true }

  const order = await prisma.order.findUnique({ where: { id: payment.invoice_payload } })
  if (!order || order.status === 'paid') return { ok: true }
  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: 'paid',
      paidAt: new Date(),
      provider: 'telegram',
      providerChargeId: payment.telegram_payment_charge_id ?? null,
    },
  })
  await grantOrder(order)
  return { ok: true }
})

/** Вебхук VK Pay: сервер VK подтверждает оплату. */
app.post('/api/webhooks/vk', async (req, reply) => {
  const body = (req.body ?? {}) as { order_id?: string; notification_type?: string; amount?: string }
  if (body.notification_type && body.notification_type !== 'payment') return { ok: true }
  if (!body.order_id) return reply.code(400).send({ error: 'order_id_required' })
  const order = await prisma.order.findUnique({ where: { id: body.order_id } })
  if (!order || order.status === 'paid') return { ok: true }
  await prisma.order.update({
    where: { id: order.id },
    data: { status: 'paid', paidAt: new Date(), provider: 'vk' },
  })
  await grantOrder(order)
  return { ok: true }
})

async function createStarsInvoice(orderId: string, product: { title: string; stars: number }) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/createInvoiceLink`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: product.title,
      description: `${product.title} — внутриигровая валюта Свагатора`,
      payload: orderId,
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: product.title, amount: product.stars }],
    }),
  })
  const json = (await res.json()) as { ok: boolean; result?: string; description?: string }
  if (!json.ok || !json.result) throw new Error(`createInvoiceLink failed: ${json.description}`)
  return json.result
}

function publicOrder(order: {
  id: string
  productId: string
  title: string
  stars: number
  coins: number
  status: string
  provider: string
  createdAt: Date
}) {
  return {
    id: order.id,
    productId: order.productId,
    title: order.title,
    stars: order.stars,
    coins: order.coins,
    status: order.status,
    provider: order.provider,
    createdAt: order.createdAt,
  }
}

/* -------------------------------- Helpers ------------------------------- */

function serializeOutfit(o: {
  id: string
  ownerId: string
  photoUrl: string
  items: string
  caption: string | null
  type: string
  createdAt: Date
}) {
  return {
    id: o.id,
    ownerId: o.ownerId,
    photo: o.photoUrl,
    items: JSON.parse(o.items) as string[],
    caption: o.caption,
    type: o.type === 'car' ? 'car' : 'fit',
    createdAt: o.createdAt,
  }
}

type OwnerRow = {
  id: string
  name: string | null
  username: string | null
  platform: string
  vipUntil: Date | null
}

type VoteRow = {
  style: number
  drip: number
  vibe: number
  clean: number
  tuning: number
  stance: number
  engine: number
  paint: number
  verdict: string
  weight: number
  userId: string
}

function scoreCard(
  o: {
    id: string
    ownerId: string
    photoUrl: string
    items: string
    caption: string | null
    type: string
    createdAt: Date
    owner: OwnerRow
    votes: VoteRow[]
  },
  userId: string,
) {
  const agg = aggregate(o.votes, o.type)
  const rounded = agg.score
  return {
    outfit: serializeOutfit(o),
    owner: {
      id: o.owner.id,
      name: o.owner.name ?? 'Игрок',
      handle: o.owner.username ? `@${o.owner.username}` : o.owner.platform,
      platform: o.owner.platform,
      initials: (o.owner.name ?? 'ИП').slice(0, 2).toUpperCase(),
      color: colorFor(o.owner.id),
      vip: isVipUser(o.owner),
    },
    score: rounded,
    swagScore: o.type === 'car' ? 0 : rounded,
    carScore: o.type === 'car' ? rounded : 0,
    votes: agg.votes,
    criteria: agg.criteria,
    myVote: o.votes.find((v) => v.userId === userId) ?? null,
  }
}

/* --------------------------------- Start -------------------------------- */

app.setErrorHandler((err, _req, reply) => {
  app.log.error(err)
  reply.code(500).send({ error: 'internal_error' })
})

await app.listen({ port: PORT, host: '0.0.0.0' })
app.log.info(`Свагатор API на :${PORT}`)
