# API-контракт

Базовый URL: `https://api.swagator.ru`
Аутентификация: `Authorization: Bearer <token>` (токен сессии, 30 дней).
Фронт-прототип повторяет эти сигнатуры в `src/api.ts` — замена мока на реальный `fetch` = правка одного файла.

## Авторизация

### `POST /api/auth/login`

```json
// Telegram
{ "platform": "telegram", "initData": "query_id=...&user=...&hash=..." }

// VK
{ "platform": "vk", "vkParams": { "vk_user_id": "1", "vk_ts": "1700000000", "vk_sign": "..." } }

// Локальная разработка
{ "platform": "dev", "devUserId": "alice" }
```

Ответ:

```json
{ "token": "hex", "user": { "id": "tg_123", "platform": "telegram", "name": "…", "coins": 120, "vip": false } }
```

Проверка: для Telegram — HMAC-SHA256 от `data_check_string` ключом, производным от токена бота
(см. `server/src/auth.ts`); для VK — HMAC-SHA256 подписи `vk_sign` секретом приложения.

## Луки (фото)

### `POST /api/uploads` — `multipart/form-data`, поле `file`

```json
{ "url": "https://cdn.swagator.ru/uploads/1712-abcd.jpg" }
```

Ограничения: только `image/*`, до 10 МБ. В проде — presigned URL в S3 и прямая загрузка из клиента.

### `POST /api/outfits`

```json
{ "photoUrl": "https://…", "items": ["hoodie", "cargo"], "caption": "сегодня так" }
```

Ответ: `{ "outfit": { "id": "…", "photo": "…", "items": [], "caption": "", "createdAt": "" } }`
Статус `moderation` → лук не виден в ленте до проверки.

### `GET /api/feed?type=all|fit|car` — лента для оценки (без уже оценённых и без своих луков)

`type=car` — только тачки, `type=fit` — только луки, `type=all` — микс. В очереди первыми идут луки VIP-пользователей.

```json
{ "items": [ { "outfit": {}, "owner": {}, "score": 87.2, "votes": 12,
               "criteria": { "style": 4.4, "drip": 3.9, "vibe": 4.6, "clean": 4.2 },
               "myVote": null } ] }
```

## Оценки

### `POST /api/votes`

```json
{ "outfitId": "…", "criteria": { "style": 5, "drip": 4, "vibe": 5, "clean": 4 }, "verdict": "swag" }
```

Для карточки-тачки вместо `style/drip/vibe/clean` приходят `tuning/stance/engine/paint`.

Ответ: `{ "score": 87.2, "swagScore": 87.2, "carScore": 0, "votes": 13, "coins": 128, "reward": 8 }`

Ошибки: `already_voted` (409), `self_vote` (400), `rate_limited` (429), `outfit_not_found` (404).
Начисление монет: 🔥 свага +8, 👌 норм +5, 🧢 кринж +3.

### `GET /api/leaderboard?by=overall|swag|car`

Топ-50: `overall` — по всем карточкам, `swag` — только луки, `car` — только тачки.

## Кошелёк, кликер, коллекция

- `GET /api/wallet` → `{ coins, clicks, inventory: { "hoodie": 2 }, orders: [] }`
- `POST /api/clicker/tap` → `{ coins, combo, gain }` (комбо до ×5, VIP ×2)
- `POST /api/cases/open` `{ "caseId": "street", "pay": "coins" | "video" }` → `{ ok, itemId, duplicate, refund, coins, adViews }`
  (`pay: "video"` тратит рекламные просмотры: Стартер — 1, Стрит — 2, Тюнинг — 2, Легенда — 3)
- `POST /api/ads/watch` — просмотр рекламы: `{ ok, adViews, coins }` (+1 просмотр, +5 монет)
- `GET /api/profile` — статистика профиля: луки, оценки, средний балл, монеты, предметы, уровень, VIP
- `POST /api/shop/buy` `{ "itemId": "hoodie" }` → `{ ok: true }`
- `GET /api/catalog` → предметы, кейсы и товары (с ценами в Stars)

## Оплата

### `POST /api/orders`

```json
{ "productId": "pack_500", "provider": "telegram" }
```

Ответ: `{ "order": { "id": "…", "status": "pending" }, "invoiceUrl": "https://t.me/$bot?start=invoice" }`

Для `provider: "telegram"` сервер сам создаёт счёт в Stars (`createInvoiceLink`, валюта `XTR`,
`provider_token` пустой). Клиент открывает `Telegram.WebApp.openInvoice(url)`.
Товар начисляется **только** после `successful_payment` в вебхуке — клиентскому колбэку
доверять нельзя.

- `POST /api/orders/:id/confirm` — тестовая оплата (отключается `ALLOW_TEST_PAYMENTS=false`).
  Покупка `vip` (100 ⭐) выдаёт 30 дней VIP: знак 👑, x3 к кликеру, +1 к оценкам, приоритет в ленте, скидка 20% и 2 кейса в подарок.
- `POST /api/webhooks/telegram` — `successful_payment` от бота.
- `POST /api/webhooks/vk` — уведомление VK Pay.

## Коды ошибок

`unauthorized` 401 · `already_voted` 409 · `self_vote` 400 · `rate_limited` 429 ·
`not_enough_coins` 400 · `bad_init_data` 401 · `telegram_not_configured` 500
