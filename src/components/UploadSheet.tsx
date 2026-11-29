import { useRef, useState } from 'react'
import Sheet from './Sheet'
import { useStore } from '../store'
import { ITEMS, RARITY_COLOR, RARITY_LABEL } from '../data'
import { readImageFile } from '../lib/image'
import type { Rarity } from '../types'

const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary']

type Mode = 'fit' | 'car' | 'item'

export default function UploadSheet() {
  const { uploadOpen, uploadOutfit, uploadCustomItem, toast } = useStore()
  const [mode, setMode] = useState<Mode>('fit')
  const [itemKind, setItemKind] = useState<'fit' | 'car'>('fit')
  const [photo, setPhoto] = useState<string | null>(null)
  const [caption, setCaption] = useState('')
  const [itemName, setItemName] = useState('')
  const [rarity, setRarity] = useState<Rarity>('rare')
  const [picked, setPicked] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  const close = () => useStore.setState({ uploadOpen: false })

  async function onFile(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast('Нужен файл-картинка', 'bad')
      return
    }
    try {
      setPhoto(await readImageFile(file))
    } catch {
      toast('Не удалось загрузить фото', 'bad')
    }
  }

  async function submit() {
    if (!photo) {
      toast('Сначала выбери фото', 'info')
      return
    }
    if (mode === 'item') {
      if (!itemName.trim()) {
        toast('Придумай название', 'info')
        return
      }
      await uploadCustomItem(photo, itemName.trim(), rarity, itemKind)
      setPhoto(null)
      setItemName('')
      return
    }
    await uploadOutfit(photo, picked, caption.trim() || (mode === 'car' ? 'Моя тачка' : 'Мой лук'), mode)
    setPhoto(null)
    setCaption('')
    setPicked([])
  }

  const pool = ITEMS.filter((i) => (mode === 'car' ? i.kind === 'car' : i.kind === 'fit')).slice(0, 16)

  return (
    <Sheet open={uploadOpen} onClose={close}>
      <h2>Загрузи фото</h2>
      <p className="sheet-sub">Лук и тачка попадают в ленту, шмотка — в коллекцию</p>

      <div className="seg-control">
        <button className={`seg-btn ${mode === 'fit' ? 'active' : ''}`} onClick={() => setMode('fit')}>
          🧥 Свой лук
        </button>
        <button className={`seg-btn ${mode === 'car' ? 'active' : ''}`} onClick={() => setMode('car')}>
          🚘 Своя тачка
        </button>
        <button className={`seg-btn ${mode === 'item' ? 'active' : ''}`} onClick={() => setMode('item')}>
          👕 Своя шмотка
        </button>
      </div>

      {photo ? (
        <div className="preview-wrap">
          <img src={photo} alt="Превью" />
        </div>
      ) : (
        <button className="upload-drop" onClick={() => fileRef.current?.click()}>
          <div className="up-emoji">📷</div>
          <div>Выбери фото из галереи</div>
          <div style={{ fontSize: 11, marginTop: 4 }}>JPG или PNG, до 10 МБ</div>
        </button>
      )}

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} />

      {mode === 'item' ? (
        <>
          <div className="seg-control" style={{ marginTop: 4 }}>
            <button
              className={`seg-btn ${itemKind === 'fit' ? 'active' : ''}`}
              onClick={() => setItemKind('fit')}
            >
              👕 Шмотка
            </button>
            <button
              className={`seg-btn ${itemKind === 'car' ? 'active' : ''}`}
              onClick={() => setItemKind('car')}
            >
              🔧 Деталь тачки
            </button>
          </div>
          <input
            className="field"
            placeholder="Название: «Худи Balenciaga»"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            maxLength={40}
          />
          <div className="section-title">
            <span>Редкость</span>
          </div>
          <div className="picker" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {RARITIES.map((r) => (
              <button
                key={r}
                className={`pick ${rarity === r ? 'on' : ''}`}
                onClick={() => setRarity(r)}
                style={rarity === r ? { borderColor: RARITY_COLOR[r], color: RARITY_COLOR[r] } : undefined}
              >
                {RARITY_LABEL[r]}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <input
            className="field"
            placeholder={mode === 'car' ? 'Подпись: «英 двигаю и так»' : 'Подпись: «сегодня в таком»'}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={80}
          />
          <div className="section-title">
            <span>{mode === 'car' ? 'Что доработано' : 'Что надел'}</span>
            <span>до 4 позиций</span>
          </div>
          <div className="picker">
            {pool.map((i) => (
              <button
                key={i.id}
                className={`pick ${picked.includes(i.id) ? 'on' : ''}`}
                onClick={() =>
                  setPicked((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : p.length < 4 ? [...p, i.id] : p))
                }
              >
                {i.emoji} {i.name}
              </button>
            ))}
          </div>
        </>
      )}

      <button className="btn-primary" onClick={() => void submit()}>
        {mode === 'fit' ? 'Опубликовать лук' : mode === 'car' ? 'Опубликовать тачку' : 'Добавить в коллекцию'}
      </button>
      <p className="hint">
        В рабочей версии фото уходит в S3 через предзагруженный URL, а картинки проходят модерацию
        (NSFW / водяные знаки) до публикации.
      </p>
    </Sheet>
  )
}
