import { useStore } from '../store'

/**
 * Приветственный экран — показывается один раз, при самом первом запуске.
 * Задача: объяснить, чем это приложение отличается от инсты, и выдать бонус.
 */
export default function WelcomeScreen() {
  const { welcomeOpen, dismissWelcome, personas, persona, me: realMe } = useStore()
  if (!welcomeOpen) return null
  const me = realMe ?? personas.find((p) => p.id === persona)

  return (
    <div className="welcome">
      <div className="welcome-scroll">
        <div className="welcome-emoji">🤝</div>
        <h1>
          Привет, {me?.name ?? 'друг'}!
          <br />
          Тут не Инстаграм.
        </h1>

        <div className="welcome-block">
          <p className="welcome-lead">
            В Инсте твоё фото увидят те, кому ты не нужен: у них просто нет аудитории, чтобы до тебя
            достучаться.
          </p>
          <p className="welcome-lead">
            <b>Здесь наоборот.</b> Здесь сидят такие же: с ВАЗ 2114, с чёрной худи и с честным
            вкусом. Им интересно, что у тебя — даже если у тебя ноль подписчиков.
          </p>
        </div>

        <div className="welcome-promise">
          <div className="welcome-promise-title">И мы не бросим тебя одного</div>
          <div className="welcome-promise-row">
            <span className="welcome-promise-num">3</span>
            <span>оцени чужих лука</span>
            <span className="welcome-arrow">→</span>
            <span className="welcome-promise-num accent">3</span>
            <span>оценки получишь в ответ</span>
          </div>
          <p>
            Новичок здесь — не контент для инфлюендера, а человек в очереди. Мы первыми показываем
            тому, кто дольше всех ждёт, а тем, кто оценил тебя, отвечаем взаимностью.
          </p>
        </div>

        <div className="welcome-bonus">
          <div className="welcome-bonus-title">Стартовый бонус</div>
          <div className="welcome-bonus-grid">
            <div>
              <b>🪙 300</b>
              <span>монет</span>
            </div>
            <div>
              <b>📺 2</b>
              <span>просмотра на кейс</span>
            </div>
            <div>
              <b>🎁 1</b>
              <span>кейс бесплатно</span>
            </div>
          </div>
        </div>

        <div className="welcome-rules">
          <div>🔥 Оценивай по-честному — иначе рейтинг никому не нужен.</div>
          <div>📸 Загрузи свой лук или тачку — их оценят такие же, как ты.</div>
          <div>🏆 Дубли — в дуэлях: кто круче, тот и главный.</div>
        </div>
      </div>

      <button className="welcome-cta" onClick={() => void dismissWelcome()}>
        Погнали оценивать
      </button>
    </div>
  )
}
