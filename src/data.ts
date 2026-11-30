import type { CaseDef, Criterion, CriterionId, Item, Outfit, Rarity, User, Vote } from './types'

/** Оценка лука. */
export const SWAG_CRITERIA: Criterion[] = [
  { id: 'style', label: 'Стиль', emoji: '🧥', hint: 'сочетания и вкус' },
  { id: 'drip', label: 'Дроп', emoji: '💎', hint: 'бренд и цена вещей' },
  { id: 'vibe', label: 'Вайб', emoji: '😎', hint: 'подача и уверенность' },
  { id: 'clean', label: 'Чистота', emoji: '🧼', hint: 'порядок в шмотке' },
]

/** Оценка тачки. */
export const CAR_CRITERIA: Criterion[] = [
  { id: 'tuning', label: 'Тюнинг', emoji: '🔧', hint: 'доработки и стиль' },
  { id: 'stance', label: 'Посадка', emoji: '📏', hint: 'занижение, развал, углы' },
  { id: 'engine', label: 'Мотор', emoji: '🏎️', hint: 'звук и мощность' },
  { id: 'paint', label: 'Лак', emoji: '🎨', hint: 'цвет и кузов' },
]

export const CRITERIA: Criterion[] = [...SWAG_CRITERIA, ...CAR_CRITERIA]

export function criteriaFor(type: 'fit' | 'car'): Criterion[] {
  return type === 'car' ? CAR_CRITERIA : SWAG_CRITERIA
}

export function criteriaIdsFor(type: 'fit' | 'car'): CriterionId[] {
  return criteriaFor(type).map((c) => c.id)
}

export const VERDICTS: { id: 'swag' | 'ok' | 'cringe'; label: string; emoji: string; delta: number }[] = [
  { id: 'swag', label: 'Свага', emoji: '🔥', delta: 12 },
  { id: 'ok', label: 'Норм', emoji: '👌', delta: 3 },
  { id: 'cringe', label: 'Кринж', emoji: '🧢', delta: -6 },
]

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Обычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
}

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#8A8FA3',
  rare: '#4DA3FF',
  epic: '#B36BFF',
  legendary: '#FFB020',
}

export const ITEMS: Item[] = [
  { id: 'tee', name: 'Футболка', emoji: '👕', rarity: 'common', price: 30, source: 'clicker', kind: 'fit' },
  { id: 'hoodie', name: 'Худи', emoji: '🧥', rarity: 'common', price: 60, source: 'clicker', kind: 'fit' },
  { id: 'cap', name: 'Кепка', emoji: '🧢', rarity: 'common', price: 45, source: 'clicker', kind: 'fit' },
  { id: 'cargo', name: 'Карго', emoji: '👖', rarity: 'common', price: 55, source: 'case', kind: 'fit' },
  { id: 'sneakers', name: 'Кроссовки', emoji: '👟', rarity: 'common', price: 70, source: 'case', kind: 'fit' },
  { id: 'tee2', name: 'Лонгслив', emoji: '👚', rarity: 'common', price: 40, source: 'clicker', kind: 'fit' },
  { id: 'belt', name: 'Ремень', emoji: '🪢', rarity: 'common', price: 25, source: 'shop', kind: 'fit' },
  { id: 'denim', name: 'Джинсовка', emoji: '🧥', rarity: 'rare', price: 180, source: 'case', kind: 'fit' },
  { id: 'bomber', name: 'Бомбер', emoji: '🧥', rarity: 'rare', price: 210, source: 'case', kind: 'fit' },
  { id: 'chelsea', name: 'Челси', emoji: '🥾', rarity: 'rare', price: 240, source: 'case', kind: 'fit' },
  { id: 'backpack', name: 'Рюкзак', emoji: '🎒', rarity: 'rare', price: 160, source: 'case', kind: 'fit' },
  { id: 'sweats', name: 'Свитшот', emoji: '👕', rarity: 'rare', price: 150, source: 'case', kind: 'fit' },
  { id: 'beanie', name: 'Бини', emoji: '🎿', rarity: 'rare', price: 90, source: 'case', kind: 'fit' },
  { id: 'leather', name: 'Кожаная куртка', emoji: '🧥', rarity: 'epic', price: 520, source: 'case', kind: 'fit' },
  { id: 'blazer', name: 'Блейзер', emoji: '🧥', rarity: 'epic', price: 480, source: 'case', kind: 'fit' },
  { id: 'coat', name: 'Пальто', emoji: '🧥', rarity: 'epic', price: 560, source: 'case', kind: 'fit' },
  { id: 'techwear', name: 'Техножак', emoji: '🧥', rarity: 'epic', price: 610, source: 'case', kind: 'fit' },
  { id: 'dunk', name: 'Dunk Low', emoji: '👟', rarity: 'epic', price: 720, source: 'case', kind: 'fit' },
  { id: 'chain', name: 'Цепь', emoji: '⛓️', rarity: 'epic', price: 380, source: 'shop', kind: 'fit' },
  { id: 'chrome', name: 'Хромовое худи', emoji: '🪞', rarity: 'legendary', price: 1800, source: 'case', kind: 'fit' },
  { id: 'goldchain', name: 'Золотая цепь', emoji: '🏅', rarity: 'legendary', price: 2100, source: 'case', kind: 'fit' },
  { id: 'rareparka', name: 'Рарф-куртка', emoji: '🧟', rarity: 'legendary', price: 2400, source: 'case', kind: 'fit' },
  { id: 'airmax', name: 'Air Max 1', emoji: '🛹', rarity: 'legendary', price: 2600, source: 'case', kind: 'fit' },

  { id: 'wheels', name: 'Диски', emoji: '🛞', rarity: 'common', price: 120, source: 'case', kind: 'car' },
  { id: 'splitter', name: 'Сплиттер', emoji: '📐', rarity: 'common', price: 140, source: 'case', kind: 'car' },
  { id: 'intake', name: 'Фильтр на воздух', emoji: '🌬️', rarity: 'common', price: 160, source: 'case', kind: 'car' },
  { id: 'mats', name: 'Коврики', emoji: '🧿', rarity: 'common', price: 90, source: 'shop', kind: 'car' },
  { id: 'lowering', name: 'Занижение', emoji: '⬇️', rarity: 'rare', price: 320, source: 'case', kind: 'car' },
  { id: 'exhaust', name: 'Ангельские трубы', emoji: '💨', rarity: 'rare', price: 380, source: 'case', kind: 'car' },
  { id: 'rainbow', name: 'Радуга на фарах', emoji: '🌈', rarity: 'rare', price: 340, source: 'case', kind: 'car' },
  { id: 'gauge', name: 'Громкая музыка', emoji: '🔊', rarity: 'rare', price: 260, source: 'shop', kind: 'car' },
  { id: 'bodykit', name: 'Обвес', emoji: '🛠️', rarity: 'epic', price: 760, source: 'case', kind: 'car' },
  { id: 'engine', name: 'Тюнинг мотора', emoji: '🔩', rarity: 'epic', price: 880, source: 'case', kind: 'car' },
  { id: 'wrap', name: 'Винил', emoji: '🎞️', rarity: 'epic', price: 820, source: 'case', kind: 'car' },
  { id: 'turbo', name: 'Турбина', emoji: '🌀', rarity: 'legendary', price: 2600, source: 'case', kind: 'car' },
  { id: 'stancekit', name: 'Стенс-комплект', emoji: '🏆', rarity: 'legendary', price: 2900, source: 'case', kind: 'car' },
]

export const ITEM_MAP: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]))

export const CASES: CaseDef[] = [
  {
    id: 'starter',
    name: 'Стартер',
    emoji: '🟢',
    price: 60,
    videoCost: 1,
    accent: '#3DDC84',
    entries: [
      { itemId: 'tee', weight: 26 },
      { itemId: 'hoodie', weight: 20 },
      { itemId: 'cap', weight: 16 },
      { itemId: 'belt', weight: 12 },
      { itemId: 'wheels', weight: 10 },
      { itemId: 'mats', weight: 8 },
      { itemId: 'splitter', weight: 5 },
      { itemId: 'cargo', weight: 3 },
    ],
  },
  {
    id: 'street',
    name: 'Стрит',
    emoji: '🟣',
    price: 250,
    videoCost: 2,
    accent: '#B36BFF',
    entries: [
      { itemId: 'sneakers', weight: 16 },
      { itemId: 'denim', weight: 13 },
      { itemId: 'bomber', weight: 11 },
      { itemId: 'backpack', weight: 9 },
      { itemId: 'sweats', weight: 8 },
      { itemId: 'beanie', weight: 7 },
      { itemId: 'lowering', weight: 7 },
      { itemId: 'exhaust', weight: 6 },
      { itemId: 'rainbow', weight: 6 },
      { itemId: 'gauge', weight: 5 },
      { itemId: 'dunk', weight: 4 },
      { itemId: 'intake', weight: 4 },
      { itemId: 'chain', weight: 4 },
    ],
  },
  {
    id: 'tuning',
    name: 'Тюнинг',
    emoji: '🟠',
    price: 450,
    videoCost: 2,
    accent: '#FF7A45',
    entries: [
      { itemId: 'bodykit', weight: 18 },
      { itemId: 'wrap', weight: 16 },
      { itemId: 'engine', weight: 15 },
      { itemId: 'lowering', weight: 13 },
      { itemId: 'exhaust', weight: 12 },
      { itemId: 'rainbow', weight: 10 },
      { itemId: 'wheels', weight: 8 },
      { itemId: 'gauge', weight: 8 },
    ],
  },
  {
    id: 'legend',
    name: 'Легенда',
    emoji: '🟡',
    price: 700,
    videoCost: 3,
    accent: '#FFB020',
    entries: [
      { itemId: 'chrome', weight: 14 },
      { itemId: 'goldchain', weight: 12 },
      { itemId: 'rareparka', weight: 11 },
      { itemId: 'airmax', weight: 10 },
      { itemId: 'turbo', weight: 10 },
      { itemId: 'stancekit', weight: 9 },
      { itemId: 'bodykit', weight: 9 },
      { itemId: 'engine', weight: 9 },
      { itemId: 'wrap', weight: 8 },
      { itemId: 'exhaust', weight: 8 },
    ],
  },
]

export const USERS: User[] = [
  { id: 'u_you', name: 'Ты', handle: 'you', platform: 'web', initials: 'ТЫ', color: '#C6FF3C' },
  { id: 'u_kirill', name: 'Кирилл', handle: '@kirill_swag', platform: 'telegram', initials: 'КР', color: '#4DA3FF' },
  { id: 'u_mira', name: 'Мира', handle: '@mira.drop', platform: 'telegram', initials: 'МР', color: '#FF7AA8' },
  { id: 'u_sasha', name: 'Саша', handle: '@sasha.vibe', platform: 'vk', initials: 'СШ', color: '#B36BFF' },
  { id: 'u_artem', name: 'Артём', handle: '@artem_street', platform: 'vk', initials: 'АР', color: '#FFB020' },
  { id: 'u_dima', name: 'Дима', handle: '@dima_gg', platform: 'telegram', initials: 'ДМ', color: '#3DDC84' },
  { id: 'u_nika', name: 'Ника', handle: '@nika_fits', platform: 'vk', initials: 'НК', color: '#7C5CFF' },
  { id: 'u_oleg', name: 'Олег', handle: '@oleg_crew', platform: 'web', initials: 'ОЛ', color: '#FF6B4A' },
]

export const USER_MAP: Record<string, User> = Object.fromEntries(USERS.map((u) => [u.id, u]))

/** Привилегии VIP — показываются в кошельке и в профиле. */
export const VIP_PERKS = [
  { emoji: '👑', title: 'Знак VIP', text: 'Золотая корона в ленте, топе и профиле' },
  { emoji: '💰', title: 'x3 к кликеру', text: 'Клик даёт втрое больше монет' },
  { emoji: '⭐', title: '+1 к оценкам', text: 'Каждая твоя оценка приносит на 1 монету больше' },
  { emoji: '🚀', title: 'Приоритет в ленте', text: 'Твои луки показываются первыми' },
  { emoji: '🎁', title: 'Скидка 20%', text: 'В магазине предметы дешевле' },
  { emoji: '📺', title: 'Без лимита оценок', text: 'VIP оценивает без ограничения в час' },
]

export const LEVEL_STEP = 25

export function levelFor(actions: number) {
  const level = Math.max(1, Math.floor(Math.sqrt(Math.max(actions, 1) / 2)) + 1)
  const current = (level - 1) * (level - 1) * 2
  const next = level * level * 2
  return {
    level,
    current,
    next: next,
    progress: Math.max(0, Math.min(1, (actions - current) / Math.max(1, next - current))),
  }
}

const FIT_PHOTOS = [
  'demo/outfit-01.jpg',
  'demo/outfit-02.jpg',
  'demo/outfit-03.jpg',
  'demo/outfit-04.jpg',
  'demo/outfit-05.jpg',
  'demo/outfit-06.jpg',
  'demo/outfit-07.jpg',
  'demo/outfit-08.jpg',
  'demo/outfit-09.jpg',
]

const CAR_PHOTOS = [
  'demo/car-01.jpg',
  'demo/car-02.jpg',
  'demo/car-03.jpg',
  'demo/car-04.jpg',
  'demo/car-05.jpg',
  'demo/car-06.jpg',
  'demo/car-07.jpg',
  'demo/car-08.jpg',
  'demo/car-09.jpg',
  'demo/car-10.jpg',
]

export const OUTFITS: Outfit[] = [
  { id: 'o1', ownerId: 'u_kirill', photo: FIT_PHOTOS[0], items: ['hoodie', 'cargo', 'cap', 'chain'], caption: 'Чёрный худи оверсайз, ношу каждый день', type: 'fit', createdAt: Date.now() - 1000 * 60 * 42 },
  { id: 'o2', ownerId: 'u_mira', photo: FIT_PHOTOS[1], items: ['hoodie', 'cargo', 'sneakers'], caption: 'Ночной лук, бетон и неон', type: 'fit', createdAt: Date.now() - 1000 * 60 * 90 },
  { id: 'o3', ownerId: 'u_sasha', photo: FIT_PHOTOS[2], items: ['techwear', 'cargo', 'sneakers', 'backpack'], caption: 'Техножак + карго, всё по сетке', type: 'fit', createdAt: Date.now() - 1000 * 60 * 160 },
  { id: 'o4', ownerId: 'u_artem', photo: FIT_PHOTOS[3], items: ['tee', 'cargo', 'cap', 'sneakers'], caption: 'Чёрный на чёрном, классика', type: 'fit', createdAt: Date.now() - 1000 * 60 * 240 },
  { id: 'o5', ownerId: 'u_dima', photo: FIT_PHOTOS[4], items: ['hoodie', 'cargo', 'chain'], caption: 'Красный неон, вид сверху', type: 'fit', createdAt: Date.now() - 1000 * 60 * 320 },
  { id: 'o6', ownerId: 'u_nika', photo: FIT_PHOTOS[5], items: ['leather', 'tee2', 'sweats', 'chain'], caption: 'Кожа, красный свет, злая мама', type: 'fit', createdAt: Date.now() - 1000 * 60 * 500 },
  { id: 'o7', ownerId: 'u_oleg', photo: FIT_PHOTOS[6], items: ['denim', 'tee', 'sneakers', 'beanie'], caption: 'Джинс и кроссы, база', type: 'fit', createdAt: Date.now() - 1000 * 60 * 640 },
  { id: 'o8', ownerId: 'u_mira', photo: FIT_PHOTOS[7], items: ['blazer', 'tee2', 'cargo', 'backpack'], caption: 'Оверсайз блейзер, мешок, джинсы', type: 'fit', createdAt: Date.now() - 1000 * 60 * 820 },
  { id: 'o9', ownerId: 'u_sasha', photo: FIT_PHOTOS[8], items: ['coat', 'beanie', 'chelsea', 'chain'], caption: 'Пальто и ботинки, осень', type: 'fit', createdAt: Date.now() - 1000 * 60 * 1000 },

  { id: 'c1', ownerId: 'u_dima', photo: CAR_PHOTOS[0], items: ['wheels', 'rainbow', 'bodykit'], caption: 'Ночная неоновая классика', type: 'car', createdAt: Date.now() - 1000 * 60 * 70 },
  { id: 'c2', ownerId: 'u_artem', photo: CAR_PHOTOS[1], items: ['bodykit', 'wrap', 'wheels'], caption: 'Обвес и винил, выставочный', type: 'car', createdAt: Date.now() - 1000 * 60 * 180 },
  { id: 'c3', ownerId: 'u_nika', photo: CAR_PHOTOS[2], items: ['wheels', 'lowering'], caption: 'Чёрно-белые стенс-тачки', type: 'car', createdAt: Date.now() - 1000 * 60 * 260 },
  { id: 'c4', ownerId: 'u_kirill', photo: CAR_PHOTOS[3], items: ['wrap', 'exhaust', 'rainbow'], caption: 'Неон в гараже', type: 'car', createdAt: Date.now() - 1000 * 60 * 380 },
  { id: 'c5', ownerId: 'u_sasha', photo: CAR_PHOTOS[4], items: ['lowering', 'wheels', 'intake'], caption: 'Дрифт на никеле', type: 'car', createdAt: Date.now() - 1000 * 60 * 560 },
  { id: 'c6', ownerId: 'u_oleg', photo: CAR_PHOTOS[5], items: ['engine', 'exhaust', 'gauge'], caption: 'Звук — это половина тюнинга', type: 'car', createdAt: Date.now() - 1000 * 60 * 700 },
  { id: 'c7', ownerId: 'u_mira', photo: CAR_PHOTOS[6], items: ['bodykit', 'wrap', 'wheels'], caption: 'Белый спорт на набережной', type: 'car', createdAt: Date.now() - 1000 * 60 * 900 },
  { id: 'c8', ownerId: 'u_you', photo: CAR_PHOTOS[7], items: ['wrap', 'lowering'], caption: 'Синяя под светом', type: 'car', createdAt: Date.now() - 1000 * 60 * 1100 },
]

/** Детерминированный PRNG — чтобы демо-данные были одинаковыми при каждом запуске. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Стартовые голоса: имитируем «живую» ленту. */
export function seedVotes(): Vote[] {
  const rnd = mulberry32(20241126)
  const votes: Vote[] = []
  const voters = USERS.filter((u) => u.id !== 'u_you')
  OUTFITS.forEach((outfit, oi) => {
    const count = 3 + Math.floor(rnd() * 5)
    for (let i = 0; i < count; i++) {
      const voter = voters[(oi + i) % voters.length]
      const base = 2.6 + rnd() * 2.2
      const ids = criteriaIdsFor(outfit.type)
      const criteria: Partial<Record<CriterionId, number>> = {}
      ids.forEach((id) => {
        criteria[id] = clamp5(base + (rnd() - 0.5) * 1.4)
      })
      const r = rnd()
      const verdict: Vote['verdict'] = r > 0.62 ? 'swag' : r > 0.2 ? 'ok' : 'cringe'
      votes.push({
        id: `seed_${outfit.id}_${voter.id}`,
        outfitId: outfit.id,
        userId: voter.id,
        criteria,
        verdict,
        createdAt: Date.now() - Math.floor(rnd() * 1000 * 60 * 900),
      })
    }
  })
  return votes
}

function clamp5(n: number) {
  return Math.max(1, Math.min(5, Math.round(n * 10) / 10))
}
