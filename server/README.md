# API «Свагатора»

Fastify + Prisma. Отдаёт ленту, голосования, топы, кошелёк, кейсы и заказы;
проверяет авторизацию Telegram/VK.

## Локально (SQLite)

```bash
cp .env.example .env
npm install
npx prisma db push
npm run db:seed
npm run dev          # http://localhost:8080
```

Проверка: `bash smoke.sh` — авторизация, загрузка фото, публикация, голосование,
повторный голос (ожидается `already_voted`), самооценка (`self_vote`), топ,
кейс, тестовый платёж, кошелёк.

## Прод (Postgres)

```bash
cd .. && scripts/use-db.sh postgres
cd server
DATABASE_URL="postgresql://user:pass@host:5432/swag" npx prisma db push
npm run db:seed
npm start
```

Или через Docker:

```bash
cd .. && scripts/use-db.sh postgres && docker compose up --build
```

## Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | строка подключения к БД |
| `TELEGRAM_BOT_TOKEN` | токен бота (проверка `initData` и Stars) |
| `TELEGRAM_WEBHOOK_SECRET` | секрет заголовка вебхука Telegram |
| `VK_APP_ID`, `VK_APP_SECRET` | приложение VK Mini App (проверка `vk_sign`) |
| `ALLOW_DEV_AUTH` | `false` в проде — отключает вход по `devUserId` |
| `ALLOW_TEST_PAYMENTS` | `false` в проде — отключает тестовую оплату |
| `AUTO_APPROVE` | `false` — фото уходят в модерацию (`status=moderation`) |
| `PUBLIC_URL`, `UPLOAD_DIR` | где отдавать загруженные файлы |
| `S3_*` | прод-хранилище фото (presigned upload) |

## Структура

```
src/
├── index.ts      # роуты: auth, outfits, votes, uploads, wallet, cases, orders, вебхуки
├── auth.ts       # проверка initData (Telegram) и vk_sign (VK), выдача сессий
├── score.ts      # формула рейтинга и веса голосов (антифрод)
├── storage.ts    # хранилище фото: диск (локально) / S3 (прод)
├── catalog.ts    # предметы, кейсы, товары
└── seed.ts       # наполнение справочников
```
