import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

/**
 * Хранилище фото. Два драйвера:
 *  - LocalStorage — для локальной разработки (фото лежат на диске);
 *  - S3Storage (совместим с AWS S3, Cloudflare R2, Yandex Object Storage) — для хостинга.
 *
 * В проде файл летит напрямую в S3 по подписанной ссылке (presigned PUT),
 * чтобы не гонять картинки через API.
 */
export interface StorageDriver {
  save(buffer: Buffer, mime: string): Promise<string>
  remove(url: string): Promise<void>
  /** Подписанная ссылка для прямой загрузки клиентом (если поддерживается). */
  presign?(mime: string): Promise<{ url: string; key: string; publicUrl: string }>
  /** Публичный ли префикс (true — если ссылки абсолютные). */
  readonly absoluteUrls: boolean
}

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.resolve('uploads')
const PUBLIC_BASE = process.env.PUBLIC_URL ?? ''

class LocalStorage implements StorageDriver {
  readonly absoluteUrls = false

  async save(buffer: Buffer, mime: string) {
    await fs.mkdir(UPLOAD_DIR, { recursive: true })
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg'
    const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`
    await fs.writeFile(path.join(UPLOAD_DIR, name), buffer)
    return `${PUBLIC_BASE}/uploads/${name}`
  }

  async remove(url: string) {
    const name = url.split('/').pop()
    if (!name) return
    await fs.rm(path.join(UPLOAD_DIR, name), { force: true })
  }
}

export class S3Storage implements StorageDriver {
  readonly absoluteUrls = true
  private client: S3Client

  constructor(
    private bucket: string,
    private region: string,
    private endpoint: string,
    private publicBase: string,
  ) {
    this.client = new S3Client({
      region,
      endpoint: endpoint || undefined,
      forcePathStyle: !!endpoint,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY ?? '',
        secretAccessKey: process.env.S3_SECRET_KEY ?? '',
      },
    })
  }

  async presign(mime: string) {
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg'
    const key = `uploads/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`
    const url = await getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: mime }),
      { expiresIn: 300 },
    )
    return { url, key, publicUrl: `${this.publicBase}/${key}` }
  }

  async save(buffer: Buffer, mime: string) {
    const { key, publicUrl } = await this.presign(mime)
    const res = await fetch(this.endpoint ? `${this.endpoint}/${this.bucket}/${key}` : url(this.bucket, key), {
      method: 'PUT',
      headers: { 'content-type': mime },
      body: new Uint8Array(buffer),
    })
    if (!res.ok) throw new Error(`S3 upload failed: ${res.status}`)
    return publicUrl
  }

  async remove(url: string) {
    const key = url.replace(`${this.publicBase}/`, '')
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }
}

function url(bucket: string, key: string) {
  return `https://${bucket}.s3.${process.env.S3_REGION ?? 'ru-central-1'}.amazonaws.com/${key}`
}

export function createStorage(): StorageDriver {
  if (process.env.S3_BUCKET) {
    const endpoint = process.env.S3_ENDPOINT ?? ''
    // Yandex Object Storage подписывает запросы регионом ru-central1.
    // Если оставить 'auto', подпись не сойдётся и загрузка будет падать.
    const region =
      process.env.S3_REGION && process.env.S3_REGION !== 'auto'
        ? process.env.S3_REGION
        : endpoint.includes('yandex')
          ? 'ru-central1'
          : 'auto'
    return new S3Storage(
      process.env.S3_BUCKET,
      region,
      endpoint,
      process.env.S3_PUBLIC_BASE ?? '',
    )
  }
  return new LocalStorage()
}
