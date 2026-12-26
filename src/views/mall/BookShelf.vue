<template>
  <div class="book-shelf">
    <HeaderTop go-back="true" head-title="我的书架" go-back-fallback="/member"/>

    <div class="scroll-content">
      <div class="tabs">
        <button
            v-for="tab in tabs"
            :key="tab.code"
            type="button"
            class="tab"
            :class="{ active: activeTab === tab.code }"
            @click="selectTab(tab.code)"
        >
          {{ tab.name }}
        </button>
        <!-- 书架客服入口：这里进来多半是「书看不到 / 纸质书没收到」，
             带上 entry-source=ebook_reader，后端加载电子书技能，先分流电子书与纸质书 -->
        <button type="button" class="tab-service" @click="showChat = true">
          <van-icon name="service-o"/>
          <span>客服</span>
        </button>
      </div>

      <div v-if="loading" class="loading-block">
        <van-loading size="20">加载中…</van-loading>
      </div>

      <div v-else-if="loadError" class="state-block">
        <van-icon name="warning-o" class="state-icon"/>
        <p class="state-text">{{ loadError }}</p>
        <button type="button" class="state-btn" @click="refresh">重新加载</button>
      </div>

      <van-empty v-else-if="!items.length" :description="emptyText"/>

      <div v-else class="shelf-list">
        <article
            v-for="item in items"
            :key="String(item.id)"
            class="shelf-item"
            @click="openItem(item)"
        >
          <div class="cover-box">
            <BookCover :title="item.productName" :category="item.category" :cover-url="item.coverUrl"/>
          </div>
          <div class="item-main">
            <p class="item-name">{{ item.productName }}</p>
            <p class="item-meta">
              <span class="format-tag" :class="item.bookFormat === 'PAPER' ? 'paper' : 'ebook'">
                {{ item.bookFormatName || (item.bookFormat === 'PAPER' ? '纸质书' : '电子书') }}
              </span>
              <span class="author">{{ item.author || '佚名' }}</span>
            </p>
            <!-- 电子书=可读状态；纸质书=发货进度，两者文案完全不同，不能共用一句"已购买" -->
            <p v-if="item.bookFormat === 'PAPER'" class="item-status">
              {{ deliveryText(item) }}
              <span v-if="item.logisticsNo" class="logistics">{{ item.logisticsCompany }} {{ item.logisticsNo }}</span>
            </p>
            <p v-else class="item-status ready">已拥有 · 可阅读</p>
            <p class="item-time">购于 {{ formatTime(item.createTime) }}</p>
          </div>
          <van-icon name="arrow" class="arrow"/>
        </article>
      </div>

      <div v-if="items.length && hasMore" class="load-more" @click="loadMore">
        {{ loadingMore ? '加载中…' : '加载更多' }}
      </div>
    </div>

    <!-- 客服弹层：书架是最容易发现「买过却看不到」的地方，进线来源 ebook_reader -->
    <CustomerChatPopup v-model:show="showChat" entry-source="ebook_reader"/>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import BookCover from '@/views/mall/components/BookCover.vue'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'
import { useBookEntitlements } from '@/api/mall/book_api.ts'
import type { BookEntitlement } from '@/models/book.ts'
import { isOk } from '@/utils/result.ts'

const router = useRouter()

/** 客服弹层显隐 */
const showChat = ref(false)

const PAGE_SIZE = 20

const tabs = [
  { code: '', name: '全部' },
  { code: 'EBOOK', name: '电子书' },
  { code: 'PAPER', name: '纸质书' },
]

const activeTab = ref('')
const items = ref<BookEntitlement[]>([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const loadError = ref('')

const hasMore = computed(() => items.value.length < total.value)

const emptyText = computed(() => {
  if (activeTab.value === 'EBOOK') return '还没有购买过电子书'
  if (activeTab.value === 'PAPER') return '还没有购买过纸质书'
  return '书架还是空的，去书城逛逛吧'
})

const DELIVERY_TEXT: Record<number, string> = {
  0: '待发货',
  1: '已发货',
  2: '已签收',
}

function deliveryText(item: BookEntitlement) {
  return DELIVERY_TEXT[Number(item.deliveryStatus ?? 0)] || '待发货'
}

function formatTime(value?: string) {
  if (!value) return ''
  const date = new Date(value.replace(/-/g, '/'))
  if (Number.isNaN(date.getTime())) return value
  const pad = (num: number) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * 拉书架。
 *
 * @param reset true 表示重新查第一页（切 tab / 重试），false 表示追加下一页
 */
async function fetchItems(reset: boolean) {
  if (reset) {
    pageNum.value = 1
    loading.value = true
    loadError.value = ''
  } else {
    loadingMore.value = true
  }
  try {
    const targetPage = reset ? 1 : pageNum.value + 1
    const res = await useBookEntitlements({
      format: activeTab.value || undefined,
      pageNum: targetPage,
      pageSize: PAGE_SIZE,
    })
    if (!isOk(res) || !res.data) {
      if (reset) {
        loadError.value = res?.message || '书架加载失败，请稍后重试'
        items.value = []
        total.value = 0
      }
      return
    }
    const list = res.data.list || []
    items.value = reset ? list : [...items.value, ...list]
    total.value = Number(res.data.total || 0)
    pageNum.value = targetPage
  } catch (e: any) {
    if (reset) {
      loadError.value = e?.message || '网络异常，请稍后重试'
      items.value = []
      total.value = 0
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

function refresh() {
  fetchItems(true)
}

function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  fetchItems(false)
}

function selectTab(code: string) {
  if (activeTab.value === code) return
  activeTab.value = code
  refresh()
}

/** 纸质书看物流去订单详情；电子书回书籍详情（内容接入后在这里打开阅读器） */
function openItem(item: BookEntitlement) {
  if (item.bookFormat === 'PAPER') {
    router.push(`/orderCenter/orderDetail?orderId=${item.orderId}`)
    return
  }
  router.push(`/msite/book/${item.productId}`)
}

onMounted(() => fetchItems(true))
</script>

<style scoped lang="scss">
.book-shelf {
  min-height: 100vh;
  background: $page-bg;
  display: flex;
  flex-direction: column;

  .scroll-content {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px calc(24px + env(safe-area-inset-bottom));
    -webkit-overflow-scrolling: touch;
  }
}

.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;

  .tab {
    flex: none;
    padding: 6px 16px;
    border: 1px solid $line;
    border-radius: 999px;
    background: $surface;
    font-size: 13px;
    color: $ink-600;

    &.active {
      border-color: transparent;
      background: $brand-gradient;
      color: #fff;
      font-weight: 600;
      box-shadow: 0 4px 10px rgba(238, 91, 63, 0.22);
    }
  }

  /* 客服入口：靠右，弱化为文字+图标，不抢电子书/纸质书切换的主位 */
  .tab-service {
    flex: none;
    display: flex;
    align-items: center;
    gap: 3px;
    margin-left: auto;
    padding: 6px 4px;
    border: none;
    background: transparent;
    font-size: 12.5px;
    color: $ink-500;
    cursor: pointer;
  }
}

.shelf-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.shelf-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 14px;

  &:active {
    background: $surface-sunken;
  }

  .cover-box {
    flex: none;
    width: 58px;
  }

  .item-main {
    flex: 1;
    min-width: 0;
  }

  .item-name {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: $ink-900;
    line-height: 1.4;

    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    overflow: hidden;
  }

  .item-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 5px 0 0;
    font-size: 11.5px;
    color: $ink-500;

    .format-tag {
      padding: 0 6px;
      border-radius: 4px;
      line-height: 1.7;
      font-size: 10.5px;

      &.ebook {
        color: $brand-600;
        background: $brand-50;
        border: 1px solid $brand-100;
      }

      &.paper {
        color: $ink-700;
        background: $surface-sunken;
        border: 1px solid $line-strong;
      }
    }

    .author {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }

  .item-status {
    margin: 6px 0 0;
    font-size: 12px;
    color: $warning;

    &.ready {
      color: $success;
    }

    .logistics {
      margin-left: 4px;
      color: $ink-500;
      font-variant-numeric: tabular-nums;
    }
  }

  .item-time {
    margin: 4px 0 0;
    font-size: 11px;
    color: $ink-400;
  }

  .arrow {
    flex: none;
    align-self: center;
    color: $ink-400;
  }
}

.load-more {
  margin: 14px 0 4px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid $line;
  background: $surface;
  text-align: center;
  font-size: 13px;
  color: $ink-600;
}

.loading-block,
.state-block {
  padding: 48px 20px;
  text-align: center;

  .state-icon {
    font-size: 32px;
    color: $ink-300;
  }

  .state-text {
    margin: 10px 0 14px;
    font-size: 13px;
    color: $ink-500;
  }

  .state-btn {
    padding: 8px 22px;
    border: 1px solid $brand-200;
    border-radius: 999px;
    background: $brand-50;
    color: $brand-600;
    font-size: 13px;
    font-weight: 600;
  }
}
</style>
