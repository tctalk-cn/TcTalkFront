/**
 * 离线缓存：把音频 Blob 和元数据存进浏览器 IndexedDB。
 *
 * 为什么不放 localStorage：音频动辄几 MB，localStorage 只有 5MB 且只能存字符串，
 * base64 还会再膨胀 33%；IndexedDB 能直接存 Blob，且容量按配额走。
 *
 * 表结构：
 * - tracks：元数据（标题、封面、时长、大小…），key 为 mediaId
 * - blobs：{key, blob}，与 tracks 一一对应，分开存避免列表查询时把大文件一起读出来
 */

const DB_NAME = 'tctalk_offline'
const DB_VERSION = 1
const STORE_TRACKS = 'tracks'
const STORE_BLOBS = 'blobs'

/** 一条离线缓存的元数据 */
export interface OfflineTrack {
    /** 主键，取 mediaId，保证同一集重复缓存只留一份 */
    key: string;
    mediaId: string;
    albumId?: string;
    creatorMemberId?: string;
    title: string;
    cover?: string;
    creator?: string;
    /** 时长（秒） */
    duration?: number;
    /** 文件大小（字节） */
    size: number;
    mime?: string;
    /** 缓存时间戳（毫秒） */
    createTime: number;
}

let dbPromise: Promise<IDBDatabase> | null = null

const openDb = (): Promise<IDBDatabase> => {
    if (dbPromise) return dbPromise
    dbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('当前环境不支持 IndexedDB'))
            return
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION)
        request.onupgradeneeded = () => {
            const db = request.result
            if (!db.objectStoreNames.contains(STORE_TRACKS)) {
                db.createObjectStore(STORE_TRACKS, {keyPath: 'key'})
            }
            if (!db.objectStoreNames.contains(STORE_BLOBS)) {
                db.createObjectStore(STORE_BLOBS, {keyPath: 'key'})
            }
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error || new Error('打开离线缓存库失败'))
    })
    return dbPromise
}

/** 把请求包成 Promise，并保证事务正常提交 */
const runRequest = <T>(storeName: string, mode: IDBTransactionMode, executor: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    return openDb().then((db) => new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode)
        const request = executor(tx.objectStore(storeName))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
        tx.onabort = () => reject(tx.error || new Error('离线缓存事务被中断'))
    }))
}

/** 是否已缓存过某一集 */
export async function hasOfflineTrack(mediaId: string | number): Promise<boolean> {
    const key = String(mediaId)
    const row = await runRequest<OfflineTrack | undefined>(STORE_TRACKS, 'readonly', (store) => store.get(key))
    return !!row
}

/**
 * 保存一集音频到离线缓存。
 *
 * 同一 mediaId 重复缓存会覆盖旧数据（先删旧 blob 再写新的），避免占用翻倍。
 *
 * @param meta 元数据（不含 size/createTime，由本方法补齐）
 * @param blob 音频二进制
 */
export async function saveOfflineTrack(
    meta: Omit<OfflineTrack, 'size' | 'createTime' | 'key'> & { key?: string },
    blob: Blob,
): Promise<OfflineTrack> {
    const key = String(meta.key || meta.mediaId)
    const record: OfflineTrack = {
        ...meta,
        key,
        mediaId: String(meta.mediaId || key),
        size: blob.size,
        mime: blob.type || meta.mime,
        createTime: Date.now(),
    }
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_TRACKS, STORE_BLOBS], 'readwrite')
        tx.objectStore(STORE_TRACKS).put(record)
        tx.objectStore(STORE_BLOBS).put({key, blob})
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error || new Error('写入离线缓存失败'))
    })
    return record
}

/** 按缓存时间倒序列出全部离线音频 */
export async function listOfflineTracks(): Promise<OfflineTrack[]> {
    const rows = await runRequest<OfflineTrack[]>(STORE_TRACKS, 'readonly', (store) => store.getAll())
    return (rows || []).sort((a, b) => b.createTime - a.createTime)
}

/** 取某一条的音频 Blob，不存在返回 null */
export async function getOfflineBlob(mediaId: string | number): Promise<Blob | null> {
    const row = await runRequest<{ key: string; blob: Blob } | undefined>(STORE_BLOBS, 'readonly', (store) => store.get(String(mediaId)))
    return row?.blob || null
}

/** 取可直接喂给 <audio> 的 objectURL，调用方负责 revokeObjectURL */
export async function getOfflineObjectUrl(mediaId: string | number): Promise<string | null> {
    const blob = await getOfflineBlob(mediaId)
    return blob ? URL.createObjectURL(blob) : null
}

/** 删除一条离线缓存（元数据 + Blob 一起删） */
export async function removeOfflineTrack(mediaId: string | number): Promise<void> {
    const key = String(mediaId)
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_TRACKS, STORE_BLOBS], 'readwrite')
        tx.objectStore(STORE_TRACKS).delete(key)
        tx.objectStore(STORE_BLOBS).delete(key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error || new Error('删除离线缓存失败'))
    })
}

/** 清空全部离线缓存 */
export async function clearOfflineTracks(): Promise<void> {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_TRACKS, STORE_BLOBS], 'readwrite')
        tx.objectStore(STORE_TRACKS).clear()
        tx.objectStore(STORE_BLOBS).clear()
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error || new Error('清空离线缓存失败'))
    })
}

/** 已缓存条数：会员中心列表角标用，失败时按 0 处理不打扰用户 */
export async function countOfflineTracks(): Promise<number> {
    try {
        const db = await openDb()
        return await new Promise<number>((resolve, reject) => {
            const tx = db.transaction(STORE_TRACKS, 'readonly')
            const request = tx.objectStore(STORE_TRACKS).count()
            request.onsuccess = () => resolve(Number(request.result || 0))
            request.onerror = () => reject(request.error)
        })
    } catch (e) {
        return 0
    }
}

/**
 * 下载音频并写入离线缓存。
 *
 * 直接 fetch 音源地址取二进制；跨域被拒或网络失败会把错误抛给调用方，
 * 由页面决定是提示还是回退成普通下载。
 *
 * @param meta 元数据（mediaId/title/cover/creator 等）
 * @param url  音频直链（MinIO 原始地址，不能用 HLS m3u8）
 * @param onProgress 进度回调（0~1，拿不到 content-length 时不回调）
 */
export async function cacheAudioFromUrl(
    meta: Omit<OfflineTrack, 'size' | 'createTime' | 'key'>,
    url: string,
    onProgress?: (ratio: number) => void,
): Promise<OfflineTrack> {
    const response = await fetch(url, {mode: 'cors'})
    if (!response.ok) {
        throw new Error(`音频下载失败（HTTP ${response.status}）`)
    }
    // 大文件读流算进度：没有 content-length 时退化成一次性 blob
    const total = Number(response.headers.get('content-length') || 0)
    let blob: Blob
    if (total > 0 && response.body && onProgress) {
        const reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        let received = 0
        // 顺序读流，边读边回报进度
        for (; ;) {
            const {done, value} = await reader.read()
            if (done) break
            if (value) {
                chunks.push(value)
                received += value.length
                onProgress(Math.min(1, received / total))
            }
        }
        // Uint8Array 在部分 TS 版本里与 BlobPart 判定不兼容，这里显式中转一次
        blob = new Blob(chunks as unknown as BlobPart[], {type: response.headers.get('content-type') || 'audio/mpeg'})
    } else {
        blob = await response.blob()
    }
    if (!blob.size) {
        throw new Error('音源为空，无法缓存')
    }
    return saveOfflineTrack(meta, blob)
}

/** 字节数格式化：B / KB / MB，保留一位小数 */
export function formatSize(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

/** 秒数格式化为 mm:ss（超过 1 小时用 h:mm:ss） */
export function formatDuration(seconds?: number): string {
    const total = Math.floor(Number(seconds) || 0)
    if (total <= 0) return ''
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
