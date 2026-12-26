<template>
  <div class="member-mall">
    <!-- 多入口页（我的 / 限时福利等）：返回回真实来源，深链直开才回「我的」 -->
    <HeaderTop go-back="true" head-title="会员购中心" go-back-fallback="/member"/>

    <div class="scroll-content">
      <!-- 会员购头图：只做氛围，不放运营位，避免首屏把书单挤到折叠线以下 -->
      <section class="mall-hero">
        <div class="hero-text">
          <p class="hero-title">会员价 · 直降到底</p>
          <p class="hero-sub">精选好书与有声剧，会员下单即读</p>
        </div>
        <van-icon name="shop-collect-o" class="hero-icon"/>
      </section>

      <van-search
          v-model="keyword"
          class="mall-search"
          shape="round"
          placeholder="搜书名或作者"
          @search="onSearch"
          @clear="onSearch"
      />

      <!-- 品类：全部 + 后端下发的品类，横向可滚 -->
      <div class="category-bar">
        <button
            type="button"
            class="cat-chip"
            :class="{ active: activeCategory === '' }"
            @click="selectCategory('')"
        >
          全部
        </button>
        <button
            v-for="item in categories"
            :key="item.code"
            type="button"
            class="cat-chip"
            :class="{ active: activeCategory === item.code }"
            @click="selectCategory(item.code)"
        >
          {{ item.name }}
        </button>
      </div>

      <!-- 首屏骨架 -->
      <div v-if="loading" class="book-grid">
        <div v-for="n in 4" :key="n" class="book-card skeleton">
          <div class="skeleton-cover"/>
          <div class="skeleton-line w80"/>
          <div class="skeleton-line w50"/>
        </div>
      </div>

      <!-- 请求失败：明确给重试，而不是伪装成"没有书籍" -->
      <div v-else-if="loadError" class="state-block">
        <van-icon name="warning-o" class="state-icon"/>
        <p class="state-text">{{ loadError }}</p>
        <button type="button" class="state-btn" @click="refresh">重新加载</button>
      </div>

      <van-empty v-else-if="!books.length" description="没有找到相关书籍"/>

      <div v-else class="book-grid">
        <article
            v-for="book in books"
            :key="book.productId"
            class="book-card"
            @click="openBook(book)"
        >
          <div class="cover-wrap">
            <BookCover :title="book.productName" :category="book.category" :cover-url="book.coverUrl"/>
            <span v-if="hasPaper(book)" class="paper-flag">纸质书</span>
            <span class="vip-flag">会员价</span>
          </div>
          <p class="book-name">{{ book.productName }}</p>
          <p class="book-author">{{ book.author || book.categoryName }}</p>
          <p class="book-price">
            <span class="price-now"><em>¥</em>{{ money(book.price) }}</span>
            <span class="price-origin">¥{{ money(book.originPrice) }}</span>
          </p>
        </article>
      </div>

      <!-- 分页：点"加载更多"而不是无限滚动，用户能明确知道还有没有 -->
      <div v-if="books.length && hasMore" class="load-more" @click="loadMore">
        {{ loadingMore ? '加载中…' : '加载更多' }}
      </div>
      <p v-else-if="books.length" class="no-more">已经到底了</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'

import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import BookCover from '@/views/mall/components/BookCover.vue'
import { useBookCategories, useBookList } from '@/api/mall/book_api.ts'
import type { BookCategory, BookSpu } from '@/models/book.ts'
import { isOk } from '@/utils/result.ts'

const router = useRouter()

const PAGE_SIZE = 10

const categories = ref<BookCategory[]>([])
const activeCategory = ref('')
const keyword = ref('')

const books = ref<BookSpu[]>([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const loadError = ref('')

const hasMore = computed(() => books.value.length < total.value)

const money = (value?: number | string | null) => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

/**
 * 拉列表。
 *
 * @param reset true 表示重新查第一页（切品类/搜索/重试），false 表示追加下一页
 */
async function fetchBooks(reset: boolean) {
  if (reset) {
    pageNum.value = 1
    loading.value = true
    loadError.value = ''
  } else {
    loadingMore.value = true
  }

  try {
    const targetPage = reset ? 1 : pageNum.value + 1
    const res = await useBookList({
      category: activeCategory.value,
      keyword: keyword.value.trim(),
      pageNum: targetPage,
      pageSize: PAGE_SIZE,
    })
    if (!isOk(res) || !res.data) {
      // 失败要显式暴露：早期版本吞掉异常，接口 500 时页面会显示"没有书籍"，用户以为商品下架了
      if (reset) {
        loadError.value = res?.message || '书籍加载失败，请稍后重试'
        books.value = []
        total.value = 0
      } else {
        showToast(res?.message || '加载更多失败')
      }
      return
    }
    const list = res.data.list || []
    books.value = reset ? list : [...books.value, ...list]
    total.value = Number(res.data.total || 0)
    pageNum.value = targetPage
  } catch (e: any) {
    if (reset) {
      loadError.value = e?.message || '网络异常，请稍后重试'
      books.value = []
      total.value = 0
    } else {
      showToast(e?.message || '网络异常')
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

/** 重新查第一页 */
function refresh() {
  fetchBooks(true)
}

function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  fetchBooks(false)
}

function selectCategory(code: string) {
  if (activeCategory.value === code) return
  activeCategory.value = code
  refresh()
}

function onSearch() {
  refresh()
}

// 输入停顿 300ms 自动搜，省得每次都点键盘上的搜索
let searchTimer: number | undefined
watch(keyword, () => {
  if (searchTimer) window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => refresh(), 300)
})

function openBook(book: BookSpu) {
  router.push(`/msite/book/${book.productId}`)
}

/** 是否有纸质版本：列表卡片右上角打标，让用户知道这本书能买实体书 */
function hasPaper(book: BookSpu) {
  return String(book.bookFormats || '').split(',').includes('PAPER')
}

onMounted(async () => {
  // 品类失败不阻塞书单：tab 没了还能看"全部"的书
  try {
    const res = await useBookCategories()
    if (isOk(res) && res.data) {
      categories.value = res.data
    }
  } catch (e) {
    categories.value = []
  }
  await fetchBooks(true)
})
</script>

<style scoped lang="scss">
.member-mall {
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

.mall-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  margin-bottom: 12px;
  border-radius: 16px;
  background: $brand-gradient-soft;
  border: 1px solid $brand-100;

  .hero-title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: $brand-600;
    letter-spacing: 0.3px;
  }

  .hero-sub {
    margin: 6px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: $ink-500;
  }

  .hero-icon {
    font-size: 30px;
    color: $brand-300;
  }
}

.mall-search {
  padding: 0 0 10px;
  background: transparent;

  :deep(.van-search__content) {
    background: $surface;
    border: 1px solid $line;
    border-radius: 12px;
  }
}

.category-bar {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 12px;
  margin: 0 -14px;
  padding-left: 14px;
  padding-right: 14px;

  // 隐藏横向滚动条，视觉更干净
  &::-webkit-scrollbar {
    display: none;
  }

  .cat-chip {
    flex: none;
    padding: 6px 14px;
    border: 1px solid $line;
    border-radius: 999px;
    background: $surface;
    font-size: 13px;
    color: $ink-600;
    line-height: 1.4;
    transition: all 0.18s ease;

    &.active {
      border-color: transparent;
      background: $brand-gradient;
      color: #fff;
      font-weight: 600;
      box-shadow: 0 4px 10px rgba(238, 91, 63, 0.22);
    }
  }
}

.book-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.book-card {
  padding: 10px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 14px;

  &:active {
    background: $surface-sunken;
  }

  .cover-wrap {
    position: relative;
    margin-bottom: 8px;
  }

  .vip-flag {
    position: absolute;
    left: 0;
    bottom: 0;
    padding: 1px 7px;
    border-radius: 0 8px 0 8px;
    background: rgba(31, 35, 41, 0.72);
    color: #fff;
    font-size: 10px;
    line-height: 1.7;
    letter-spacing: 0.2px;
  }

  // 纸质书角标：白色胶囊 + 圆角，贴在封面右上角内侧 6px，避免直角压住封面圆角
  .paper-flag {
    position: absolute;
    right: 6px;
    top: 6px;
    padding: 1px 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.94);
    color: $ink-700;
    font-size: 10px;
    line-height: 1.7;
    box-shadow: 0 1px 3px rgba(31, 35, 41, 0.08);
  }

  .book-name {
    margin: 0;
    font-size: 13.5px;
    font-weight: 600;
    color: $ink-900;
    line-height: 1.4;

    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  .book-author {
    margin: 3px 0 0;
    font-size: 11.5px;
    color: $ink-500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .book-price {
    display: flex;
    align-items: baseline;
    gap: 5px;
    margin: 6px 0 0;

    .price-now {
      font-size: 16px;
      font-weight: 700;
      color: $brand-600;
      font-variant-numeric: tabular-nums;

      em {
        font-style: normal;
        margin-right: 1px;
        font-size: 11px;
      }
    }

    .price-origin {
      font-size: 11px;
      color: $ink-400;
      text-decoration: line-through;
      font-variant-numeric: tabular-nums;
    }
  }
}

.skeleton {
  .skeleton-cover {
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: 10px;
    background: linear-gradient(90deg, #f2f4f7 25%, #e9edf2 37%, #f2f4f7 63%);
    background-size: 400% 100%;
    animation: shimmer 1.3s ease infinite;
    margin-bottom: 8px;
  }

  .skeleton-line {
    height: 10px;
    border-radius: 5px;
    background: #eef0f3;
    margin-top: 8px;

    &.w80 {
      width: 80%;
    }

    &.w50 {
      width: 50%;
    }
  }
}

@keyframes shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

.state-block {
  padding: 40px 20px;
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

.load-more {
  margin: 16px 0 4px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid $line;
  background: $surface;
  text-align: center;
  font-size: 13px;
  color: $ink-600;
}

.no-more {
  margin: 16px 0 4px;
  text-align: center;
  font-size: 11.5px;
  color: $ink-400;
}
</style>
