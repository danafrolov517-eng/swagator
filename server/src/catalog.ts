export interface CatalogItem {
  id: string
  name: string
  emoji: string
  rarity: 'common' | 'rare' | 'epic' | 'legendary'
  price: number
  source: 'case' | 'clicker' | 'shop' | 'upload'
  kind: 'fit' | 'car'
}

export interface CatalogCase {
  id: string
  name: string
  emoji: string
  price: number
  videoCost: number
  accent: string
  entries: { itemId: string; weight: number }[]
}

export const CATALOG_ITEMS: CatalogItem[] = [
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

export const CATALOG_CASES: CatalogCase[] = [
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

export interface Product {
  id: string
  title: string
  subtitle: string
  stars: number
  coins: number
  emoji: string
  tag?: string
}

export const PRODUCTS: Product[] = [
  { id: 'pack_100', title: '100 монет', subtitle: 'На старт', stars: 50, coins: 100, emoji: '🪙' },
  { id: 'pack_500', title: '500 монет', subtitle: 'Хит', stars: 250, coins: 500, emoji: '💰', tag: 'ХИТ' },
  { id: 'pack_1500', title: '1500 монет', subtitle: 'Больше выгоды', stars: 750, coins: 1500, emoji: '🏦' },
  {
    id: 'vip',
    title: 'VIP-статус',
    subtitle: '30 дней: знак, x3 клик, +1 к оценкам, приоритет, скидка 20%',
    stars: 100,
    coins: 0,
    emoji: '👑',
  },
]

export const VIP_DAYS = 30
