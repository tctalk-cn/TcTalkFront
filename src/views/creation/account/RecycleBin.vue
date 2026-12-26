<template>
  <div class="recycle-bin">
    <!-- 入口统一在创作中心页头，返回就回创作中心，不用再猜用户是从哪个 Tab 进来的 -->
    <HeaderTop go-back="true" head-title="回收站" go-back-fallback="/creative/center/myAlbum" variant="light"/>

    <div class="recycle-bin__tip">
      <van-icon name="clock-o"/>
      <span>删除的内容会在这里保留 7 天，期间可随时恢复；到期后自动彻底删除，无法找回。</span>
    </div>

    <!-- 一个页面装下所有可删除的内容：作品、专辑、笔记、漫画、动态
         选项卡多了要能横向滑动，所以统一 scrollable -->
    <van-tabs v-model:active="activeTab" class="recycle-bin__tabs" shrink scrollable>
      <van-tab title="全部" name="all"/>
      <van-tab title="作品" name="media"/>
      <van-tab title="专辑" name="album"/>
      <van-tab title="笔记" name="note"/>
      <van-tab title="漫画" name="comic"/>
      <van-tab title="动态" name="dynamic"/>
    </van-tabs>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="recycle-bin__body">
        <van-loading v-if="loading && !currentList.length" class="recycle-bin__loading" size="20px">加载中</van-loading>

        <template v-else-if="currentList.length">
          <article v-for="row in currentList" :key="row.key" class="recycle-card">
            <div class="recycle-card__thumb">
              <van-image v-if="row.coverUrl" :src="row.coverUrl" fit="cover"/>
              <van-icon v-else :name="row.fallbackIcon"/>
            </div>

            <div class="recycle-card__main">
              <h3 class="recycle-card__title">{{ row.title || '未命名' }}</h3>
              <p class="recycle-card__meta">
                <span class="recycle-card__tag">{{ row.typeText }}</span>
                <span>{{ formatDate(row.deleteTime) }} 删除</span>
              </p>
              <p class="recycle-card__countdown" :class="{'is-urgent': row.remainDays <= 1}">
                {{ row.remainDays > 0 ? `${row.remainDays} 天后自动彻底删除` : '今天到期，即将彻底删除' }}
              </p>
            </div>

            <div class="recycle-card__actions">
              <button type="button" class="recycle-card__btn recycle-card__btn--primary" @click="onRestore(row)">
                恢复
              </button>
              <button type="button" class="recycle-card__btn" @click="onPurge(row)">彻底删除</button>
            </div>
          </article>
        </template>

        <van-empty v-else description="回收站是空的，删过的作品、专辑、笔记、漫画和动态会出现在这里"/>
      </div>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {useRoute} from 'vue-router'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  useMediaRecycleList,
  usePurgeRecycleMedia,
  useRestoreRecycleMedia,
} from '@/api/creation/video_api.ts'
import {
  useAlbumRecycleList,
  usePurgeRecycleAlbum,
  useRestoreRecycleAlbum,
} from '@/api/creation/album_api.ts'
import {
  useRecycleList,
  useRecyclePurge,
  useRecycleRestore,
  type RecycleContentType,
} from '@/api/creation/recycle_api.ts'

/** 回收站保留天数，与后端 recycle.retention-days 保持一致 */
const RETENTION_DAYS = 7

/**
 * 回收站 Tab：全部之外再按内容类型分。
 * 类型集合与后端保持一致——凡是能删的都要能在这里找回，否则「删除」就是不可逆操作。
 */
type RecycleTab = 'all' | 'media' | 'album' | 'note' | 'comic' | 'dynamic'

/** 内容类型（媒体/专辑沿用原接口，其余走统一 recycle 接口） */
type RecycleKind = 'media' | 'album' | RecycleContentType

interface RecycleRow {
  key: string
  id: string
  kind: RecycleKind
  title?: string
  coverUrl?: string
  typeText: string
  /** 卡片没有封面时的占位图标 */
  fallbackIcon: string
  deleteTime?: string
  remainDays: number
}

const route = useRoute()
// 支持 /creativeRecycle?tab=album：从别处带类型进来时直接落在对应 Tab
const queryTab = String(route.query.tab || '')
const activeTab = ref<RecycleTab>(
    (['media', 'album', 'note', 'comic', 'dynamic'].includes(queryTab) ? queryTab : 'all') as RecycleTab
)

/** 各类型的行数据；key 与 Tab 对齐，方便「全部」直接合并 */
const rows = ref<Record<string, RecycleRow[]>>({
  media: [],
  album: [],
  note: [],
  comic: [],
  dynamic: [],
})

const loading = ref(false)
const refreshing = ref(false)

/** 已加载过的类型：切 Tab 时按需拉取，避免一进页面把五个接口全打一遍 */
const loaded = ref<Record<string, boolean>>({})

const TAB_ORDER: RecycleTab[] = ['media', 'album', 'note', 'comic', 'dynamic']

/**
 * 当前展示列表：
 * 「全部」按删除时间倒序混排，其余只展示对应类型。
 */
const currentList = computed<RecycleRow[]>(() => {
  if (activeTab.value === 'all') {
    return TAB_ORDER.flatMap((kind) => rows.value[kind] ?? [])
        .sort((a, b) => new Date(b.deleteTime || 0).getTime() - new Date(a.deleteTime || 0).getTime())
  }
  return rows.value[activeTab.value] ?? []
})

/**
 * 剩余天数：后端已算好 remainDays 就用后端的（口径统一），
 * 旧接口没给时用 deleteTime 本地兜底，避免前端出现"NaN 天后删除"。
 */
const calcRemainDays = (remainDays?: number | string, deleteTime?: string) => {
  const fromServer = Number(remainDays)
  if (Number.isFinite(fromServer) && fromServer >= 0) return fromServer
  if (!deleteTime) return RETENTION_DAYS
  const ts = new Date(deleteTime).getTime()
  if (isNaN(ts)) return RETENTION_DAYS
  const elapsedDays = (Date.now() - ts) / 86400000
  return Math.max(0, Math.ceil(RETENTION_DAYS - elapsedDays))
}

const formatDate = (time?: string) => {
  if (!time) return ''
  const ts = new Date(time).getTime()
  if (isNaN(ts)) return ''
  const d = new Date(ts)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const loadMedia = async () => {
  const {data} = await useMediaRecycleList(1, 50)
  rows.value.media = (data ?? []).map((item: Record<string, any>) => ({
    key: `media-${item.id}`,
    id: String(item.id),
    kind: 'media' as const,
    title: item.title,
    coverUrl: item.coverUrl,
    typeText: Number(item.mediaType) === 0 ? '视频作品' : '声音作品',
    fallbackIcon: 'video-o',
    deleteTime: item.deleteTime,
    remainDays: calcRemainDays(item.remainDays, item.deleteTime),
  }))
  loaded.value.media = true
}

const loadAlbum = async () => {
  const {data} = await useAlbumRecycleList(1, 50)
  rows.value.album = (data ?? []).map((item: Record<string, any>) => ({
    key: `album-${item.id}`,
    id: String(item.id),
    kind: 'album' as const,
    title: item.name ?? item.title,
    coverUrl: item.coverUrl ?? item.cover,
    typeText: '专辑',
    fallbackIcon: 'music-o',
    deleteTime: item.deleteTime,
    remainDays: calcRemainDays(item.remainDays, item.deleteTime),
  }))
  loaded.value.album = true
}

/**
 * 笔记 / 动态 / 漫画：三者共用同一个 recycle 接口，只有 type 和展示文案不同。
 *
 * @param kind 内容类型
 */
const loadContent = async (kind: RecycleContentType) => {
  const {data} = await useRecycleList(kind, kind === 'comic' ? 1 : 0, 50)
  const typeText = kind === 'note' ? '笔记' : kind === 'dynamic' ? '动态' : '漫画'
  const fallbackIcon = kind === 'note' ? 'notes-o' : kind === 'dynamic' ? 'chat-o' : 'photo-o'
  rows.value[kind] = (data ?? []).map((item) => ({
    key: `${kind}-${item.id}`,
    id: String(item.id),
    kind,
    // 动态没有标题，后端已截取正文前 60 字放在 title
    title: item.title,
    coverUrl: item.coverUrl,
    typeText: item.extra ? `${typeText}·${item.extra}` : typeText,
    fallbackIcon,
    deleteTime: item.deleteTime,
    remainDays: calcRemainDays(undefined, item.deleteTime),
  }))
  loaded.value[kind] = true
}

/**
 * 加载某一类型（已是加载态则跳过）。
 *
 * @param kind 内容类型
 */
const loadKind = async (kind: RecycleTab) => {
  if (kind === 'media') return loadMedia()
  if (kind === 'album') return loadAlbum()
  if (kind === 'note' || kind === 'dynamic' || kind === 'comic') return loadContent(kind)
  return Promise.resolve()
}

/**
 * 是否需要为当前 Tab 拉数据：全部 Tab 要补齐所有类型。
 *
 * @param tab 当前 Tab
 * @return 需要加载的类型列表
 */
const pendingKinds = (tab: RecycleTab): RecycleTab[] => {
  if (tab === 'all') return TAB_ORDER.filter((kind) => !loaded.value[kind])
  return loaded.value[tab] ? [] : [tab]
}

const loadCurrent = async () => {
  const kinds = pendingKinds(activeTab.value)
  if (!kinds.length) {
    refreshing.value = false
    return
  }
  loading.value = true
  try {
    // 单类型失败不拖垮整页：其它类型照常展示，失败的类型下次切 Tab 再试
    const results = await Promise.allSettled(kinds.map((kind) => loadKind(kind)))
    if (results.every((r) => r.status === 'rejected')) {
      showToast('加载失败，请稍后重试')
    }
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

/** 下拉刷新：清掉加载标记重新拉当前 Tab 涉及的类型 */
const onRefresh = async () => {
  if (activeTab.value === 'all') {
    TAB_ORDER.forEach((kind) => {
      loaded.value[kind] = false
    })
  } else {
    loaded.value[activeTab.value] = false
  }
  await loadCurrent()
}

watch(activeTab, () => {
  loadCurrent()
}, {immediate: true})

const onRestore = async (row: RecycleRow) => {
  try {
    if (row.kind === 'media') {
      await useRestoreRecycleMedia(row.id)
    } else if (row.kind === 'album') {
      await useRestoreRecycleAlbum(row.id)
    } else {
      await useRecycleRestore(row.kind, row.id)
    }
    showToast(row.kind === 'album' ? '已恢复专辑及其作品' : '已恢复')
    removeRow(row)
  } catch (e) {
    showToast('恢复失败，请稍后重试')
  }
}

const onPurge = async (row: RecycleRow) => {
  try {
    await showConfirmDialog({
      title: '彻底删除',
      message: row.kind === 'album'
        ? `「${row.title || '未命名'}」及其下作品将被永久删除，无法恢复。`
        : `「${row.title || '未命名'}」将被永久删除，无法恢复。`,
      confirmButtonText: '彻底删除',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    if (row.kind === 'media') {
      await usePurgeRecycleMedia(row.id)
    } else if (row.kind === 'album') {
      await usePurgeRecycleAlbum(row.id)
    } else {
      await useRecyclePurge(row.kind, row.id)
    }
    showToast('已彻底删除')
    removeRow(row)
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}

/**
 * 本地移除一行：各类型列表都要扫一遍（「全部」Tab 里同一行只会出现在自己的类型桶里）。
 *
 * @param row 被恢复/删除的行
 */
const removeRow = (row: RecycleRow) => {
  const list = rows.value[row.kind]
  if (!list) return
  rows.value[row.kind] = list.filter((item) => item.key !== row.key)
}
</script>

<style lang="scss" scoped>
.recycle-bin {
  min-height: 100vh;
  background: var(--body-bg, #f7f8fa);

  &__tip {
    display: flex;
    gap: 0.24rem;
    margin: 0.4rem 0.5rem 0;
    padding: 0.4rem 0.5rem;
    border-radius: 0.5rem;
    background: rgba(238, 91, 63, 0.08);
    color: #b8482f;
    font-size: 0.62rem;
    line-height: 1.5;

    :deep(.van-icon) {
      margin-top: 0.06rem;
      font-size: 0.72rem;
      flex: none;
    }
  }

  &__tabs {
    margin-top: 0.3rem;

    :deep(.van-tabs__nav) {
      background: transparent;
    }
  }

  &__body {
    padding: 0.4rem 0.5rem 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  &__loading {
    padding: 1.2rem 0;
    display: flex;
    justify-content: center;
  }
}

.recycle-card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem;
  border-radius: 0.6rem;
  background: var(--module-bg, #fff);
  border: 1px solid rgba(0, 0, 0, 0.04);
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.04);

  &__thumb {
    flex: 0 0 2.6rem;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.4rem;
    overflow: hidden;
    background: var(--body-bg, #f2f3f5);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #c9ccd1;
    font-size: 1.1rem;

    :deep(.van-image),
    :deep(img) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text, #333);
    /* 标题最多两行，避免长标题把卡片撑高 */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    word-break: break-all;
  }

  &__meta {
    margin: 0.16rem 0 0;
    color: var(--text-secondary, #999);
    font-size: 0.6rem;
    display: flex;
    align-items: center;
    gap: 0.24rem;
  }

  /* 混排列表里要能一眼看出这条是专辑还是笔记，所以给类型上小号标签 */
  &__tag {
    flex: none;
    padding: 0 0.24rem;
    border-radius: 0.2rem;
    background: rgba(238, 91, 63, 0.1);
    color: #b8482f;
    font-size: 0.56rem;
    line-height: 1.5;
  }

  &__countdown {
    margin: 0.12rem 0 0;
    font-size: 0.6rem;
    color: #9aa0a8;

    &.is-urgent {
      color: #ee5b3f;
      font-weight: 600;
    }
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 0.28rem;
    flex: none;
  }

  &__btn {
    min-width: 2.6rem;
    height: 1.28rem;
    padding: 0 0.4rem;
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 999px;
    background: transparent;
    color: var(--text-secondary, #666);
    font-size: 0.62rem;
    line-height: 1;

    &:active {
      opacity: 0.7;
    }

    &--primary {
      border-color: $blue;
      background: $blue;
      color: #fff;
    }
  }
}

:global(#root-body.dark) .recycle-card {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: none;
}
</style>
