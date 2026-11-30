import { useStore } from '../store'

interface Hint {
  title: string
  text: string
  fix: string
}

const ERRORS: Record<string, Hint> = {
  telegram_not_configured: {
    title: 'Сервер не знает токен бота',
    text: 'Telegram-авторизация не настроена, поэтому войти под своим аккаунтом не получилось.',
    fix: 'Render → Environment → добавь TELEGRAM_BOT_TOKEN (токен из @BotFather) → Save. Render сам перезапустит сервис.',
  },
  bad_init_data: {
    title: 'Telegram не подтвердил вход',
    text: 'Подпись initData не совпала с токеном бота — значит, в настройках лежит токен другого бота.',
    fix: 'Проверь, что в TELEGRAM_BOT_TOKEN токен именно того бота, который открывает приложение. Если открываешь ссылку в браузере, а не из Telegram, — войти под TG-аккаунтом не получится, это нормально.',
  },
  vk_not_configured: {
    title: 'Сервер не знает ключи VK',
    text: 'VK-авторизация не настроена.',
    fix: 'Render → Environment → добавь VK_APP_ID и VK_APP_SECRET (настройки приложения в vk.com/apps) → Save.',
  },
  bad_vk_signature: {
    title: 'VK не подтвердил вход',
    text: 'Подпись launch-параметров не совпала с секретным ключом приложения.',
    fix: 'Проверь VK_APP_SECRET в Environment. Также открой приложение именно из твоего VK-приложения (ссылка vk.com/app-XXXX), а не из обычного браузера.',
  },
  unsupported_platform: {
    title: 'Сервер не пускает этот тип входа',
    text: 'Приложение открыто в браузере, а сервер ждёт Telegram или VK.',
    fix: 'Открой приложение из Telegram или ВК. Если нужно проверить в браузере — включи на Render переменную ALLOW_DEV_AUTH=true.',
  },
  login_failed: {
    title: 'Не удалось войти',
    text: 'Сервер отклонил запрос на авторизацию.',
    fix: 'Открой /api/diagnostics и проверь, что токен бота и ключи VK настроены.',
  },
  expired: {
    title: 'Данные входа устарели',
    text: 'Сессия входа истекла.',
    fix: 'Перезапусти приложение — вход пройдёт заново.',
  },
  network_error: {
    title: 'Сервер недоступен',
    text: 'Не удалось достучаться до API.',
    fix: 'Проверь адрес приложения и статус сервиса в Render (если он «спит» после 15 минут простоя, первый запрос занимает до минуты).',
  },
  request_failed: {
    title: 'Ошибка запроса',
    text: 'Сервер ответил с ошибкой.',
    fix: 'Посмотри логи сервиса в Render → Logs.',
  },
}

export default function AuthErrorScreen() {
  const { authError, retryInit } = useStore()
  if (!authError) return null
  const hint = ERRORS[authError] ?? ERRORS.request_failed

  return (
    <div className="auth-error">
      <div className="auth-error-card">
        <div className="auth-error-emoji">🔧</div>
        <h2>{hint.title}</h2>
        <p>{hint.text}</p>
        <div className="auth-error-fix">{hint.fix}</div>
        <code className="auth-error-code">код: {authError}</code>
        <button className="btn-primary" onClick={() => void retryInit()}>
          Попробовать снова
        </button>
      </div>
    </div>
  )
}
