<template>
  <div class="category-page">
    <HeaderTop go-back="true" :head-title="title" go-back-url="/home/recommend"/>

    <!-- 分类头部 -->
    <section class="category-hero">
      <h2 class="category-hero__name">{{ title }}</h2>
      <p class="category-hero__desc">{{ categoryConfig?.desc || '按分类浏览全部专辑' }}</p>
      <p class="category-hero__meta">
        <span>{{ chips.length > 1 ? `${chips.length - 1} 个子分类` : '全部分类' }}</span>
        <span v-if="total">· 共 {{ numberFormat(total) }} 张专辑</span>
      </p>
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

    <!-- 专辑列表 -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="load()"
      >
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

        <van-empty
            v-else-if="!loading"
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
  margin: 0.5rem 0.6rem 0;
  padding: 0.8rem 0.85rem;
  border-radius: 0.8rem;
  color: #fff;
  background: linear-gradient(135deg, #4aa3f5 0%, #1f6fd0 100%);

  &__name {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.3;
  }

  &__desc {
    margin: 0.25rem 0 0;
    font-size: 0.6rem;
    line-height: 1.5;
    opacity: 0.9;
  }

  &__meta {
    margin: 0.35rem 0 0;
    font-size: 0.56rem;
    opacity: 0.85;

    span + span {
      margin-left: 0.25rem;
    }
  }
}

.category-bar {
  position: sticky;
  top: 1.95rem;
  z-index: 9;
  background: var(--body-bg, #f5f5f5);
}

.category-chips {
  display: flex;
  gap: 0.4rem;
  overflow-x: auto;
  padding: 0.5rem 0.6rem 0.4rem;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex: none;
    height: 1.65rem;
    padding: 0 0.7rem;
    border: 1px solid transparent;
    border-radius: 999px;
    background: var(--module-bg, #fff);
    color: var(--text-secondary, #555);
    font-size: 0.66rem;
    line-height: 1;
    white-space: nowrap;

    &.is-active {
      border-color: rgba(49, 144, 232, 0.35);
      background: rgba(49, 144, 232, 0.1);
      color: $blue;
      font-weight: 600;
    }
  }
}

.category-sort {
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding: 0.5rem 0.75rem;

  &__item {
    border: none;
    background: transparent;
    padding: 0;
    color: var(--text-secondary, #777);
    font-size: 0.7rem;
    line-height: 1.6;

    &.is-active {
      color: $blue;
      font-weight: 700;

      &::after {
        content: '';
        display: block;
        width: 1rem;
        height: 0.12rem;
        margin: 0.15rem auto 0;
        border-radius: 999px;
        background: $blue;
      }
    }
  }
}

.album-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
  padding: 0.1rem 0.6rem 0.6rem;
}

.album-item {
  min-width: 0;
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 0.6rem;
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
    background: rgba(0, 0, 0, 0.45);
    color: #fff;
    font-size: 0.52rem;
    line-height: 1.6;
  }

  &__title {
    margin: 0.35rem 0 0;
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
    margin: 0.2rem 0 0;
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

:global(#root-body.dark) .category-chips__item {
  border-color: rgba(255, 255, 255, 0.08);
}
</style>