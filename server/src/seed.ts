import { PrismaClient } from '@prisma/client'
import { CATALOG_CASES, CATALOG_ITEMS } from './catalog.js'

const prisma = new PrismaClient()

/* ------------------------- Справочники ------------------------- */

for (const item of CATALOG_ITEMS) {
  await prisma.item.upsert({
    where: { id: item.id },
    update: {
      name: item.name,
      emoji: item.emoji,
      rarity: item.rarity,
      price: item.price,
      source: item.source,
    },
    create: item,
  })
}

for (const c of CATALOG_CASES) {
  await prisma.caseDef.upsert({
    where: { id: c.id },
    update: {
      name: c.name,
      emoji: c.emoji,
      price: c.price,
      accent: c.accent,
      entries: JSON.stringify(c.entries),
    },
    create: {
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      price: c.price,
      accent: c.accent,
      entries: JSON.stringify(c.entries),
    },
  })
}

/* ------------------ Демо-ленка, чтобы было не пусто ------------------ */

const DEMO_USERS = [
  { id: 'dev_kirill', name: 'Кирилл', username: 'kirill_swag' },
  { id: 'dev_nika', name: 'Ника', username: 'nika_fits' },
  { id: 'dev_mira', name: 'Мира', username: 'mira.drop' },
  { id: 'dev_sasha', name: 'Саша', username: 'sasha.vibe' },
  { id: 'dev_artem', name: 'Артём', username: 'artem_street' },
  { id: 'dev_dima', name: 'Дима', username: 'dima_gg' },
  { id: 'dev_oleg', name: 'Олег', username: 'oleg_crew' },
]

const DEMO_OUTFITS = [
  { owner: 'dev_kirill', photo: '/demo/outfit-01.jpg', items: ['hoodie', 'cargo', 'cap'], caption: 'Чёрный худи оверсайз', type: 'fit' },
  { owner: 'dev_mira', photo: '/demo/outfit-02.jpg', items: ['hoodie', 'cargo', 'sneakers'], caption: 'Ночной лук', type: 'fit' },
  { owner: 'dev_sasha', photo: '/demo/outfit-03.jpg', items: ['techwear', 'cargo', 'backpack'], caption: 'Техножак и карго', type: 'fit' },
  { owner: 'dev_artem', photo: '/demo/outfit-04.jpg', items: ['tee', 'cargo', 'cap'], caption: 'Чёрный на чёрном', type: 'fit' },
  { owner: 'dev_dima', photo: '/demo/outfit-05.jpg', items: ['hoodie', 'cargo', 'chain'], caption: 'Красный неон', type: 'fit' },
  { owner: 'dev_oleg', photo: '/demo/outfit-06.jpg', items: ['leather', 'sweats', 'chain'], caption: 'Кожа и злая мама', type: 'fit' },
  { owner: 'dev_mira', photo: '/demo/outfit-07.jpg', items: ['denim', 'tee', 'sneakers'], caption: 'Джинс и кроссы', type: 'fit' },
  { owner: 'dev_sasha', photo: '/demo/outfit-08.jpg', items: ['blazer', 'tee2', 'backpack'], caption: 'Блейзер и мешок', type: 'fit' },
  { owner: 'dev_nika', photo: '/demo/car-01.jpg', items: ['wheels', 'rainbow', 'bodykit'], caption: 'Ночная неоновая классика', type: 'car' },
  { owner: 'dev_dima', photo: '/demo/car-02.jpg', items: ['bodykit', 'wrap', 'wheels'], caption: 'Обвес и винил', type: 'car' },
  { owner: 'dev_artem', photo: '/demo/car-03.jpg', items: ['wheels', 'lowering'], caption: 'Стенс на никеле', type: 'car' },
  { owner: 'dev_kirill', photo: '/demo/car-04.jpg', items: ['wrap', 'exhaust', 'rainbow'], caption: 'Неон в гараже', type: 'car' },
  { owner: 'dev_sasha', photo: '/demo/car-05.jpg', items: ['lowering', 'wheels', 'intake'], caption: 'Дрифт на никеле', type: 'car' },
  { owner: 'dev_oleg', photo: '/demo/car-06.jpg', items: ['engine', 'exhaust', 'gauge'], caption: 'Звук — половина тюнинга', type: 'car' },
  { owner: 'dev_nika', photo: '/demo/car-07.jpg', items: ['bodykit', 'wrap', 'wheels'], caption: 'Белый спорт', type: 'car' },
]

for (const u of DEMO_USERS) {
  await prisma.user.upsert({
    where: { id: u.id },
    update: { name: u.name, username: u.username },
    create: { id: u.id, platform: 'dev', name: u.name, username: u.username, coins: 200 },
  })
}

const outfits = []
for (let i = 0; i < DEMO_OUTFITS.length; i++) {
  const d = DEMO_OUTFITS[i]
  const outfit = await prisma.outfit.upsert({
    where: { id: `demo_outfit_${i + 1}` },
    update: { photoUrl: d.photo, items: JSON.stringify(d.items), caption: d.caption, type: d.type },
    create: {
      id: `demo_outfit_${i + 1}`,
      ownerId: d.owner,
      photoUrl: d.photo,
      items: JSON.stringify(d.items),
      caption: d.caption,
      type: d.type,
      status: 'active',
      createdAt: new Date(Date.now() - (i + 1) * 3600_000),
    },
  })
  outfits.push(outfit)
}

// немного заранее поставленных оценок, чтобы топ был не пустым
let seed = 42
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff
  return seed / 0x7fffffff
}

for (const outfit of outfits) {
  const voters = DEMO_USERS.filter((u) => u.id !== outfit.ownerId).slice(0, 4)
  for (const v of voters) {
    const base = 2.6 + rnd() * 2
    const isCar = outfit.type === 'car'
    const criteria = isCar
      ? {
          tuning: clamp5(base + (rnd() - 0.5)),
          stance: clamp5(base + (rnd() - 0.5)),
          engine: clamp5(base + (rnd() - 0.5)),
          paint: clamp5(base + (rnd() - 0.5)),
        }
      : {
          style: clamp5(base + (rnd() - 0.5)),
          drip: clamp5(base + (rnd() - 0.5)),
          vibe: clamp5(base + (rnd() - 0.5)),
          clean: clamp5(base + (rnd() - 0.5)),
        }
    const r = rnd()
    await prisma.vote.upsert({
      where: { outfitId_userId: { outfitId: outfit.id, userId: v.id } },
      update: { ...criteria },
      create: {
        outfitId: outfit.id,
        userId: v.id,
        ...criteria,
        verdict: r > 0.6 ? 'swag' : r > 0.2 ? 'ok' : 'cringe',
        weight: 1,
      },
    })
  }
}

function clamp5(n: number) {
  return Math.max(1, Math.min(5, Math.round(n * 10) / 10))
}

console.log(
  `Загружено: ${CATALOG_ITEMS.length} предметов, ${CATALOG_CASES.length} кейсов, ${outfits.length} демо-луков`,
)
await prisma.$disconnect()
