<template>
  <div class="category-page">
    <HeaderTop
        go-back="true"
        variant="brand"
        :accent="categoryConfig?.accent || '#1a9bf5'"
        :head-title="title"
        go-back-url="/home/recommend"
    />

    <!-- 分类头部 -->
    <section class="category-hero" :style="heroStyle">
      <span class="category-hero__blob"/>
      <van-icon class="category-hero__watermark" :name="categoryConfig?.icon || 'apps-o'" size="4.8rem"/>
      <div class="category-hero__main">
        <div class="category-hero__icon" :style="{background: categoryConfig?.bg || 'linear-gradient(135deg,#4facfe,#00c6ff)'}">
          <van-icon :name="categoryConfig?.icon || 'apps-o'" size="1.1rem" color="#fff"/>
        </div>
        <div class="category-hero__text">
          <h2>{{ title }}</h2>
          <p>{{ categoryConfig?.desc || '按分类浏览全部专辑' }}</p>
        </div>
      </div>
      <div class="category-hero__meta">
        <span class="hero-pill">
          <van-icon name="apps-o" size="10"/>
          {{ chips.length > 1 ? `${chips.length - 1} 个子分类` : '全部分类' }}
        </span>
        <span v-if="total" class="hero-pill">
          <van-icon name="bar-chart-o" size="10"/>
          {{ numberFormat(total) }} 张专辑
        </span>
      </div>
    </section>

    <!-- 子分类 + 排序（吸顶） -->
    <div class="category-bar">
      <div v-if="chips.length > 1" class="category-chips">
        <button
            v-for="chip in chips"
            :key="chip.id || 'all'"
            type="button"
            class="category-chips__item"
            :class="{'is-active': activeChip === chip.id}"
            @click="activeChip = chip.id"
        >
          {{ chip.name }}
        </button>
      </div>

      <!-- 选中子分类时按分类返回，不提供排序，避免给出无效参数 -->
      <div v-if="!activeChip && channelId" class="category-sort">
        <button
            v-for="item in SORTS"
            :key="item.key"
            type="button"
            class="category-sort__item"
            :class="{'is-active': sortKey === item.key}"
            @click="sortKey = item.key"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- 广告位：分类列表顶部横幅（用 strip 版式，一条固定高度，不抢首屏） -->
    <div class="category-ad">
      <AdSlot slot-code="category_list_banner" layout="strip"/>
    </div>

    <!-- 专辑列表 -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="load()"
      >
        <div class="list-head">
          <span class="list-head__title">全部专辑</span>
          <span class="list-head__sub">
            {{ total ? `共 ${numberFormat(total)} 张` : '持续上新中' }}
          </span>
        </div>

        <div v-if="albums.length" class="album-grid">
          <article v-for="item in albums" :key="item.id" class="album-item" @click="goDetail(item)">
            <div class="album-item__cover">
              <van-image :src="item.coverUrl" :alt="item.name" fit="cover"/>
              <span v-if="item.badge" class="album-item__badge">{{ item.badge }}</span>
              <span class="album-item__plays">
                <van-icon name="play" size="10"/>
                {{ numberFormat(item.viewsCount) }}
              </span>
            </div>
            <h3 class="album-item__title">{{ item.name || '未命名专辑' }}</h3>
            <p class="album-item__anchor">
              <van-icon name="user-o" size="10"/>
              <span>{{ item.creatorNickname || '同辰主播' }}</span>
            </p>
          </article>
        </div>

        <!-- 首屏骨架：避免初次加载时页面一片空白 -->
        <div v-else-if="loading" class="album-grid">
          <article v-for="n in 6" :key="`sk-${n}`" class="album-item album-item--skeleton">
            <div class="album-item__cover"/>
            <span class="sk-line"/>
            <span class="sk-line sk-line--short"/>
          </article>
        </div>

        <van-empty
            v-else
            :description="channelId ? '该分类下暂无内容，换个分类看看吧' : '该分类暂未开放'"
        />
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue'
import {storeToRefs} from 'pinia'
import {useRoute, useRouter} from 'vue-router'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import AdSlot from '@/components/ad/AdSlot.vue'
import {useChannelStore} from '@/stores/channel_store.ts'
import {useGetAllChildrenCategoryByChannel} from '@/api/category/category_api.ts'
import {
  useAlbumsRecommendByCategory,
  useLatestHotRecommendAlbums,
  useMostPositiveReviewsWithChannelRecommendAlbums,
  usePopularRecommendAlbums,
} from '@/api/recommend/recommend_api.ts'
import {findCategoryByCode} from '@/constants/home_categories.ts'
import {useNumberFormat} from '@/utils/number.ts'

interface AlbumItem {
  id: string
  name: string
  coverUrl: string
  creatorNickname: string
  creatorMemberId: string
  viewsCount: number
  badge: string
}

interface Chip {
  id: string
  name: string
}

const PAGE_SIZE = 12

const SORTS: { key: 'recommend' | 'latest' | 'positive'; label: string }[] = [
  {key: 'recommend', label: '推荐'},
  {key: 'latest', label: '最新'},
  {key: 'positive', label: '好评'},
]

const route = useRoute()
const router = useRouter()
const channelStore = useChannelStore()
const {realChannels} = storeToRefs(channelStore)
const numberFormat = useNumberFormat

const code = computed(() => String(route.params.code || ''))
const categoryConfig = computed(() => findCategoryByCode(code.value))
const title = computed(() => categoryConfig.value?.name || '分类')

// 头部配色跟随分类主题色，浅底 + 点缀，避免整块深色渐变压住页面
const hexToRgba = (hex: string, alpha: number) => {
  const value = (hex || '').replace('#', '')
  const r = parseInt(value.slice(0, 2), 16) || 0
  const g = parseInt(value.slice(2, 4), 16) || 0
  const b = parseInt(value.slice(4, 6), 16) || 0
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const heroStyle = computed(() => {
  const accent = categoryConfig.value?.accent || '#1a9bf5'
  return {
    '--accent': accent,
    '--accent-soft': hexToRgba(accent, 0.14),
    '--accent-line': hexToRgba(accent, 0.22),
    '--accent-glow': hexToRgba(accent, 0.34),
  }
})

// 分类 code -> 后端真实频道 id（频道由后端下发，前端只维护名称映射）
const channelId = computed(() => {
  const channelName = categoryConfig.value?.channelName
  if (!channelName) return ''
  const matched = realChannels.value.find((item: any) => item.name === channelName)
  return matched ? String(matched.id) : ''
})

const chips = ref<Chip[]>([{id: '', name: '全部'}])
const activeChip = ref('')
const sortKey = ref<'recommend' | 'latest' | 'positive'>('recommend')

const albums = ref<AlbumItem[]>([])
const total = ref(0)
const pageNum = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

let requestSeq = 0

const badgeOf = (raw: any): string => {
  const feeType = String(raw?.feeType || '')
  if (raw?.paid || feeType.includes('VIP') || feeType.includes('会员')) return 'VIP'
  if (raw?.finished) return '完结'
  return ''
}

const normalize = (raw: any): AlbumItem => ({
  id: String(raw?.id ?? raw?.albumId ?? ''),
  name: raw?.name ?? raw?.albumTitle ?? '',
  coverUrl: raw?.coverUrl ?? '',
  creatorNickname: raw?.creatorNickname ?? '',
  creatorMemberId: String(raw?.creatorMemberId ?? ''),
  viewsCount: Number(raw?.viewsCount ?? 0) || 0,
  badge: badgeOf(raw),
})

/** 子分类：优先取频道下的一级分类，接口只返回一层时整体作为可选项 */
const loadChips = async () => {
  if (!channelId.value) {
    chips.value = [{id: '', name: '全部'}]
    return
  }
  try {
    const {data} = await useGetAllChildrenCategoryByChannel(channelId.value)
    const list = data ?? []
    const topLevel = list.filter((item) => {
      const parent = item.parentCategoryId
      return !parent || String(parent) === '0' || String(parent) === '-1'
    })
    const source = topLevel.length ? topLevel : list
    const seen = new Set<string>()
    const options: Chip[] = []
    source.forEach((item) => {
      const id = String(item.id)
      if (seen.has(id)) return
      seen.add(id)
      options.push({id, name: item.name})
    })
    chips.value = [{id: '', name: '全部'}, ...options]

    // 共用频道的分类（如有声小说/经典文学）默认落到关键词匹配的子分类，避免两页内容完全一样
    const keyword = categoryConfig.value?.chipKeyword
    if (keyword) {
      const hit = options.find((item) => item.name.includes(keyword))
      if (hit) activeChip.value = hit.id
    }
  } catch (e) {
    chips.value = [{id: '', name: '全部'}]
  }
}

const fetchPage = async (page: number) => {
  const cid = channelId.value
  if (!cid) return {list: [] as any[], total: 0}

  // 选中子分类：按类目推荐接口取数（该接口不支持排序参数）
  if (activeChip.value) {
    const {data} = await useAlbumsRecommendByCategory(cid, activeChip.value, page, PAGE_SIZE)
    return {list: data?.list ?? [], total: data?.total ?? 0}
  }

  const api = sortKey.value === 'latest'
      ? useLatestHotRecommendAlbums
      : sortKey.value === 'positive'
          ? useMostPositiveReviewsWithChannelRecommendAlbums
          : usePopularRecommendAlbums
  const {data} = await api(cid, page, PAGE_SIZE)
  return {list: data?.list ?? [], total: data?.total ?? 0}
}

const load = async (reset = false) => {
  if (!channelId.value) {
    loading.value = false
    refreshing.value = false
    finished.value = true
    return
  }
  if (reset) {
    pageNum.value = 1
    finished.value = false
  }
  if (finished.value) {
    loading.value = false
    refreshing.value = false
    return
  }

  const current = ++requestSeq
  loading.value = true
  try {
    const {list, total: totalCount} = await fetchPage(pageNum.value)
    if (current !== requestSeq) return
    const rows = (list ?? []).map(normalize)
    albums.value = reset ? rows : albums.value.concat(rows)
    total.value = totalCount || albums.value.length
    const noMore = rows.length < PAGE_SIZE || albums.value.length >= total.value
    if (noMore) {
      finished.value = true
    } else {
      pageNum.value += 1
    }
  } catch (e) {
    if (current === requestSeq) {
      finished.value = true
    }
  } finally {
    if (current === requestSeq) {
      loading.value = false
      refreshing.value = false
    }
  }
}

const reload = () => {
  requestSeq++
  albums.value = []
  total.value = 0
  loading.value = false
  load(true)
}

const onRefresh = () => {
  refreshing.value = true
  reload()
}

// 频道/子分类/排序变化后重新取数
watch(channelId, () => {
  activeChip.value = ''
  loadChips()
  reload()
})

watch([activeChip, sortKey], () => {
  if (!channelId.value) return
  reload()
})

onMounted(async () => {
  if (!realChannels.value.length) {
    await channelStore.listAllChannel()
  }
  // 频道已存在时 watch 不会触发，这里补一次初始化
  if (!chips.value.length || chips.value.length === 1) {
    await loadChips()
  }
  reload()
})

const goDetail = (item: AlbumItem) => {
  router.push({
    path: '/album/albumDetail',
    query: {albumId: item.id, albumCreatorMemberId: item.creatorMemberId},
  })
}
</script>

<style lang="scss" scoped>
.category-page {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f5f5);
}

.category-hero {
  position: relative;
  margin: 0.5rem 0.6rem 0;
  padding: 0.78rem 0.72rem 0.62rem;
  border-radius: 0.9rem;
  overflow: hidden;
  background: linear-gradient(135deg, var(--accent-soft, rgba(26, 155, 245, 0.1)) 0%, var(--module-bg, #fff) 62%);
  border: 1px solid var(--accent-line, rgba(26, 155, 245, 0.2));
  box-shadow: 0 0.15rem 0.6rem rgba(0, 0, 0, 0.05);

  &__blob {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6.6rem;
    height: 6.6rem;
    border-radius: 50%;
    background: radial-gradient(circle, var(--accent-glow, rgba(26, 155, 245, 0.3)) 0%, transparent 70%);
    pointer-events: none;
  }

  // 右侧低透明度图标做装饰，填充留白又不抢文字
  &__watermark {
    position: absolute;
    right: 0.1rem;
    bottom: -0.85rem;
    color: var(--accent, #1a9bf5);
    opacity: 0.1;
    transform: rotate(-12deg);
    pointer-events: none;
  }

  &__main {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  &__icon {
    flex: none;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.74rem;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0.2rem 0.5rem var(--accent-line, rgba(26, 155, 245, 0.24));
  }

  &__text {
    flex: 1;
    min-width: 0;

    h2 {
      margin: 0;
      color: var(--text, #1f1f1f);
      font-size: 0.98rem;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: 0.01rem;
    }

    p {
      margin: 0.2rem 0 0;
      color: var(--text-secondary, #8a8a8a);
      font-size: 0.62rem;
      line-height: 1.5;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
  }

  &__meta {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: 0.52rem;
  }
}

.hero-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.16rem;
  height: 1.2rem;
  padding: 0 0.45rem;
  border-radius: 999px;
  border: 1px solid var(--accent-line, rgba(26, 155, 245, 0.22));
  background: rgba(255, 255, 255, 0.72);
  color: var(--accent, #1a9bf5);
  font-size: 0.56rem;
  line-height: 1;

  :deep(.van-icon) {
    color: currentColor;
    opacity: 0.85;
  }
}

:global(#root-body.dark) .hero-pill {
  background: rgba(255, 255, 255, 0.06);
}

.category-bar {
  position: sticky;
  /* 顶栏高度由 HeaderTop 以 --header-h 下发，换样式时吸顶位置自动跟随 */
  top: var(--header-h, 1.95rem);
  z-index: 9;
  background: var(--body-bg, #f5f5f5);
}

.category-chips {
  display: flex;
  gap: 0.38rem;
  overflow-x: auto;
  padding: 0.48rem 0.6rem 0.32rem;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex: none;
    height: 1.56rem;
    padding: 0 0.72rem;
    border: 1px solid var(--line, rgba(17, 24, 39, 0.06));
    border-radius: 999px;
    background: var(--module-bg, #fff);
    color: var(--text-secondary, #555);
    font-size: 0.66rem;
    line-height: 1;
    white-space: nowrap;
    transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;

    // 选中态直接用分类主色实心：比淡蓝底更清楚，也跟顶部 hero 的主色呼应
    &.is-active {
      border-color: transparent;
      background: var(--accent, #1a9bf5);
      color: #fff;
      font-weight: 600;
      box-shadow: 0 0.12rem 0.32rem var(--accent-line, rgba(26, 155, 245, 0.3));
    }
  }
}

.category-sort {
  display: flex;
  align-items: center;
  gap: 1.15rem;
  padding: 0.34rem 0.75rem 0.46rem;

  &__item {
    border: none;
    background: transparent;
    padding: 0;
    color: var(--text-secondary, #777);
    font-size: 0.7rem;
    line-height: 1.6;

    &.is-active {
      color: var(--accent, #1a9bf5);
      font-weight: 700;

      &::after {
        content: '';
        display: block;
        width: 1rem;
        height: 0.12rem;
        margin: 0.12rem auto 0;
        border-radius: 999px;
        background: var(--accent, #1a9bf5);
      }
    }
  }
}

/* 广告位：左右各留 0.6rem，和 hero、列表对齐；上下留白避免和吸顶栏、列表黏在一起 */
.category-ad {
  padding: 0.3rem 0.6rem 0.15rem;
}

/* 列表标题行：给「全部专辑」一个视觉起点，不再让广告直接贴着第一行卡片 */
.list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0.34rem 0.75rem 0.4rem;

  &__title {
    position: relative;
    padding-left: 0.42rem;
    color: var(--text, #1f1f1f);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.01rem;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      width: 0.16rem;
      height: 0.66rem;
      border-radius: 999px;
      background: var(--accent, #1a9bf5);
    }
  }

  &__sub {
    color: var(--text-secondary, #9aa3b0);
    font-size: 0.58rem;
  }
}

.album-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
  padding: 0 0.6rem 0.7rem;
}

/* 卡片化：封面与文案收进同一张白卡里，列表不再是一堆浮在灰底上的图 */
.album-item {
  min-width: 0;
  padding: 0.28rem 0.28rem 0.44rem;
  border-radius: 0.72rem;
  background: var(--module-bg, #fff);
  box-shadow: 0 0.1rem 0.34rem rgba(17, 24, 39, 0.05);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  &:active {
    transform: scale(0.985);
    box-shadow: 0 0.06rem 0.2rem rgba(17, 24, 39, 0.08);
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 0.56rem;
    overflow: hidden;
    background: #e7e7e7 url('@/assets/images/tv.png') no-repeat center / 2.4rem;

    :deep(.van-image),
    :deep(img) {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__badge {
    position: absolute;
    top: 0.3rem;
    left: 0.3rem;
    padding: 0.04rem 0.3rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.45);
    color: #ffd98a;
    font-size: 0.52rem;
    line-height: 1.6;
  }

  &__plays {
    position: absolute;
    right: 0.3rem;
    bottom: 0.3rem;
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0.04rem 0.28rem;
    border-radius: 0.24rem;
    background: rgba(0, 0, 0, 0.42);
    color: #fff;
    font-size: 0.52rem;
    line-height: 1.6;
    backdrop-filter: blur(0.1rem);
  }

  &__title {
    margin: 0.36rem 0.2rem 0;
    color: var(--text, #333);
    font-size: 0.72rem;
    font-weight: 600;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    word-break: break-all;
  }

  &__anchor {
    display: flex;
    align-items: center;
    gap: 0.15rem;
    margin: 0.2rem 0.2rem 0;
    color: var(--text-secondary, #999);
    font-size: 0.56rem;

    span {
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

/* 首屏骨架：尺寸与真实卡片一致，加载完成不会跳动 */
.album-item--skeleton {
  pointer-events: none;
  animation: skPulse 1.2s ease-in-out infinite;

  .album-item__cover {
    border-radius: 0.56rem;
    background: #eceff4;
  }
}

.sk-line {
  display: block;
  height: 0.62rem;
  margin: 0.44rem 0.2rem 0;
  border-radius: 999px;
  background: #eceff4;

  &--short {
    width: 52%;
    height: 0.5rem;
    margin-top: 0.3rem;
  }
}

@keyframes skPulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.55;
  }
}

:global(#root-body.dark) .category-chips__item {
  border-color: rgba(255, 255, 255, 0.08);
}
</style>