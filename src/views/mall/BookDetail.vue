<template>
  <div class="book-detail">
    <HeaderTop go-back="true" head-title="书籍详情"/>

    <div class="scroll-content">
      <div v-if="loading" class="loading-block">
        <van-loading size="20">加载中…</van-loading>
      </div>

      <div v-else-if="loadError || !book" class="state-block">
        <van-icon name="warning-o" class="state-icon"/>
        <p class="state-text">{{ loadError || '书籍不存在或已下架' }}</p>
        <button type="button" class="state-btn" @click="load">重新加载</button>
      </div>

      <template v-else>
        <!-- 商品图集：没有配置图集时至少展示一张封面，避免详情页顶部空着 -->
        <section class="gallery">
          <van-swipe :autoplay="0" class="gallery-swipe" lazy-render @change="onGalleryChange">
            <van-swipe-item v-for="(img, idx) in gallery" :key="idx">
              <img :src="img" class="gallery-img" alt="" @click="previewGallery(idx)"/>
            </van-swipe-item>
          </van-swipe>
          <span v-if="gallery.length > 1" class="gallery-index">{{ galleryIndex + 1 }} / {{ gallery.length }}</span>
        </section>

        <!-- 主信息：书名/作者/评分/价格 -->
        <section class="book-head">
          <p class="book-title">{{ book.productName }}</p>
          <p class="book-meta">
            {{ book.author || '佚名' }}<span v-if="book.publisher"> · {{ book.publisher }}</span>
          </p>

          <div class="tag-row">
            <span v-if="book.categoryName" class="cat-tag">{{ book.categoryName }}</span>
            <span v-if="book.purchased" class="cat-tag owned">已购</span>
            <span v-if="hasPaper && !isPaper" class="cat-tag paper">可买纸质书</span>
          </div>

          <div class="price-line">
            <div class="price-block">
              <span class="price-label">会员价</span>
              <span class="price-now"><em>¥</em>{{ money(activeSku?.price) }}</span>
              <span v-if="hasDiscount" class="price-origin">定价 ¥{{ money(activeSku?.originPrice) }}</span>
            </div>
            <button v-if="reviewSummary.total > 0" type="button" class="score-entry" @click="scrollToReviews">
              <span class="score-num">{{ reviewSummary.avgScore }}</span>
              <van-icon name="star" class="score-star"/>
              <span class="score-text">{{ reviewSummary.total }} 条评价</span>
              <van-icon name="arrow" class="score-arrow"/>
            </button>
          </div>
        </section>

        <!-- 卖点：运营配置的短语，一条也没配就不占位 -->
        <section v-if="highlights.length" class="block">
          <h2 class="block-title">这本书讲什么</h2>
          <div class="highlight-row">
            <span v-for="(item, idx) in highlights" :key="idx" class="highlight-chip">{{ item }}</span>
          </div>
        </section>

        <!-- 形态切换：电子书 / 纸质书。价格与下单 SKU 一起切换 -->
        <section v-if="skus.length > 1" class="block">
          <h2 class="block-title">选择版本</h2>
          <div class="format-row">
            <button
                v-for="sku in skus"
                :key="String(sku.skuId)"
                type="button"
                class="format-chip"
                :class="{ active: sku.bookFormat === activeFormat }"
                @click="selectFormat(sku.bookFormat as BookFormat)"
            >
              <span class="chip-name">{{ sku.bookFormatName || sku.skuName }}</span>
              <span class="chip-price">¥{{ money(sku.price) }}</span>
            </button>
          </div>
          <p class="format-tip">{{ formatTip }}</p>
        </section>

        <!-- 内容简介：长文默认折叠，避免一屏全是字 -->
        <section v-if="introText" class="block">
          <h2 class="block-title">内容简介</h2>
          <p class="block-text" :class="{ collapsed: !introExpanded && introText.length > 90 }">
            {{ introText }}
          </p>
          <button v-if="introText.length > 90" type="button" class="expand-btn" @click="introExpanded = !introExpanded">
            {{ introExpanded ? '收起' : '展开全部' }}
            <van-icon :name="introExpanded ? 'arrow-up' : 'arrow-down'" size="10"/>
          </button>
        </section>

        <!-- 目录：默认只给前 6 条，剩下的折叠 -->
        <section v-if="catalog.length" class="block">
          <h2 class="block-title">目录</h2>
          <ul class="catalog-list">
            <li v-for="(item, idx) in visibleCatalog" :key="idx">{{ item }}</li>
          </ul>
          <button v-if="catalog.length > 6" type="button" class="expand-btn" @click="catalogExpanded = !catalogExpanded">
            {{ catalogExpanded ? '收起目录' : `查看全部 ${catalog.length} 章` }}
            <van-icon :name="catalogExpanded ? 'arrow-up' : 'arrow-down'" size="10"/>
          </button>
        </section>

        <section v-if="book.profile?.authorIntro" class="block">
          <h2 class="block-title">作者简介</h2>
          <p class="block-text">{{ book.profile.authorIntro }}</p>
        </section>

        <!-- 图书信息：能查实的字段才渲染，未知的不摆空值 -->
        <section v-if="bookInfo.length" class="block">
          <h2 class="block-title">图书信息</h2>
          <div class="info-grid">
            <div v-for="item in bookInfo" :key="item.label" class="info-item">
              <span class="info-label">{{ item.label }}</span>
              <span class="info-value">{{ item.value }}</span>
            </div>
          </div>
        </section>

        <!-- 购买说明：把"买到什么、多久到"讲清楚，减少客服咨询 -->
        <section class="block">
          <h2 class="block-title">购买说明</h2>
          <ul class="notice-list">
            <template v-if="isPaper">
              <li>下单需填写收货地址，支付成功后进入待发货</li>
              <li>预计 3–5 天发货，可在「我的书架 → 纸质书」查看物流</li>
              <li>纸质书支持 7 天无理由退换（需保持塑封完好）</li>
            </template>
            <template v-else>
              <li>支付成功后立即加入「我的书架」，无需收货地址</li>
              <li>电子书与有声内容为虚拟商品，开通后不支持退款</li>
            </template>
            <li v-if="soldOut" class="warn">该版本暂时缺货</li>
          </ul>
        </section>

        <!-- 书友评价 -->
        <section ref="reviewRef" class="block">
          <div class="review-head">
            <h2 class="block-title no-margin">书友评价</h2>
            <span v-if="reviewSummary.total > 0" class="review-summary">
              {{ reviewSummary.avgScore }} 分 · 好评率 {{ reviewSummary.goodRate }}%
            </span>
          </div>

          <div v-if="reviewLoading && !reviews.length" class="review-loading">
            <van-loading size="16">评价加载中…</van-loading>
          </div>

          <p v-else-if="!reviews.length" class="review-empty">还没有书友评价，买一本写下第一条吧</p>

          <ul v-else class="review-list">
            <li v-for="item in reviews" :key="String(item.id)" class="review-item">
              <div class="review-top">
                <!-- 头像：有真实头像用真实头像，没有就用昵称首字生成字母头像，避免一排灰底空图 -->
                <img v-if="item.avatarUrl" :src="item.avatarUrl" class="review-avatar" alt=""/>
                <span v-else class="review-avatar letter">{{ (item.memberLabel || '书')[0] }}</span>
                <span class="review-user">{{ item.memberLabel }}</span>
                <span class="review-stars">
                  <van-icon v-for="n in 5" :key="n" name="star"
                            :class="{ on: n <= item.score, off: n > item.score }"/>
                </span>
                <span class="review-date">{{ item.createTime }}</span>
              </div>
              <p class="review-content">{{ item.content }}</p>
              <div v-if="item.images?.length" class="review-images">
                <img v-for="(img, i) in item.images" :key="i" :src="img" alt=""/>
              </div>
              <p v-if="item.replyContent" class="review-reply">官方回复：{{ item.replyContent }}</p>
            </li>
          </ul>

          <button v-if="hasMoreReviews" type="button" class="more-btn" :disabled="reviewLoading" @click="loadReviews(++reviewPageNum)">
            {{ reviewLoading ? '加载中…' : '查看全部评价' }}
          </button>
        </section>

        <!-- 同类推荐：详情页内容少时补足信息量，也给出"再逛一本"的出口 -->
        <section v-if="recommends.length" class="block">
          <h2 class="block-title">同类好书</h2>
          <div class="rec-grid">
            <article
                v-for="item in recommends"
                :key="item.productId"
                class="rec-item"
                @click="openBook(item.productId)"
            >
              <BookCover :title="item.productName" :category="item.category" :cover-url="item.coverUrl"/>
              <p class="rec-name">{{ item.productName }}</p>
              <p class="rec-price">¥{{ money(item.price) }}</p>
            </article>
          </div>
        </section>
      </template>
    </div>

    <!-- 底部购买栏：支付入口始终存在；已购时额外给"我的书架"快捷入口 -->
    <div v-if="book" class="buy-bar">
      <!-- 客服入口：书籍的「买了打不开 / 看不见 / 纸质书没发货」是这类商品最高频的问题，
           进线带上 entry-source=ebook_detail，后端据此加载电子书技能（先分电子书还是纸质书再作答） -->
      <button type="button" class="buy-service" @click="showChat = true">
        <van-icon name="service-o" class="buy-service__icon"/>
        <span class="buy-service__text">客服</span>
      </button>
      <div class="buy-price">
        <span class="buy-label">{{ activeSku?.bookFormatName || '会员价' }}</span>
        <span class="buy-amount"><em>¥</em>{{ money(activeSku?.price) }}</span>
      </div>
      <button v-if="book.purchased" type="button" class="buy-btn ghost" @click="goShelf">我的书架</button>
      <button
          type="button"
          class="buy-btn"
          :class="{ disabled: soldOut }"
          :disabled="soldOut"
          @click="goConfirm"
      >
        {{ soldOut ? '暂时缺货' : (book.purchased ? '再买一本' : (isPaper ? '立即购买 · 纸质书' : '立即购买 · 电子书')) }}
      </button>
    </div>

    <!-- 客服弹层：带上书籍名与形态，客服一进来就知道在问哪本书、买的是电子书还是纸质书 -->
    <CustomerChatPopup
        v-model:show="showChat"
        entry-source="ebook_detail"
        :product-name="book?.productName"
        :product-img-url="book?.coverUrl"
        order-type="BOOK"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showImagePreview, showToast } from 'vant'

import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import BookCover from '@/views/mall/components/BookCover.vue'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'
import { useBookDetail, useBookList, useBookReviews } from '@/api/mall/book_api.ts'
import type { BookFormat, BookReview, BookSku, BookSpu } from '@/models/book.ts'
import { isOk } from '@/utils/result.ts'

const route = useRoute()
const router = useRouter()

const book = ref<BookSpu | null>(null)
const loading = ref(true)
const loadError = ref('')
const recommends = ref<BookSpu[]>([])

/**
 * 客服弹层：入口在底部栏，进线来源固定 ebook_detail。
 * 书籍同时有电子书与纸质书，后端按来源加载「电子书技能」，先分流再查权益或物流，
 * 比从订单页进线（订单售后口径）问「书看不到」更容易一次问清。
 */
const showChat = ref(false)

/** 当前选中的形态，默认电子书（没有电子书则纸质书） */
const activeFormat = ref<BookFormat>('EBOOK')

/** 长文展开态：默认折叠，避免首屏被大段文字淹没 */
const introExpanded = ref(false)
const catalogExpanded = ref(false)

const galleryIndex = ref(0)

const money = (value?: number | string | null) => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

const skus = computed<BookSku[]>(() => book.value?.skus?.length ? book.value.skus : [])

/** 当前形态对应的可售规格；形态缺失时回落到第一个规格，避免价格区展示空 */
const activeSku = computed<BookSku | null>(() => {
  if (!skus.value.length) {
    return book.value as unknown as BookSku
  }
  return skus.value.find((sku) => sku.bookFormat === activeFormat.value) || skus.value[0]
})

const isPaper = computed(() => activeSku.value?.bookFormat === 'PAPER')

/** 这本书是否有纸质版本：详情页给一个"可买实体书"提示，列表页已有角标 */
const hasPaper = computed(() => {
  const formats = String(book.value?.bookFormats || '')
  return formats.split(',').includes('PAPER')
})

const soldOut = computed(() => Number(activeSku.value?.stock ?? 1) <= 0)

const hasDiscount = computed(
    () => Number(activeSku.value?.originPrice || 0) > Number(activeSku.value?.price || 0),
)

const formatTip = computed(() =>
    isPaper.value
        ? '纸质书需填写收货地址，支付后由仓库发货'
        : '电子书支付成功立即生效，可在「我的书架」阅读',
)

/** 图集：优先用运营配置的图集，缺失时回落到封面，两者都空则用占位色卡（BookCover 之外的兜底） */
const gallery = computed<string[]>(() => {
  const list = book.value?.profile?.gallery || []
  if (list.length) return list
  const cover = book.value?.coverUrl
  return cover ? [cover] : []
})

const highlights = computed<string[]>(() => book.value?.profile?.highlights || [])

/** 简介：详情页优先展示长简介，没有再回落 SPU 的短描述 */
const introText = computed(() => book.value?.profile?.introLong || book.value?.description || '')

const catalog = computed<string[]>(() => book.value?.profile?.catalog || [])
const visibleCatalog = computed(() => (catalogExpanded.value ? catalog.value : catalog.value.slice(0, 6)))

/** 图书信息：只有有值的字段才出现，避免"页数 0 页"这种脏展示 */
const bookInfo = computed(() => {
  const profile = book.value?.profile
  if (!profile) return []
  const rows: Array<{ label: string; value: string }> = []
  if (profile.binding) rows.push({ label: '装帧', value: profile.binding })
  if (profile.pages && profile.pages > 0) rows.push({ label: '页数', value: `${profile.pages} 页` })
  if (profile.publishDate) rows.push({ label: '出版时间', value: profile.publishDate })
  if (book.value?.publisher) rows.push({ label: '出版社', value: book.value.publisher })
  if (profile.isbn) rows.push({ label: 'ISBN', value: profile.isbn })
  if (book.value?.categoryName) rows.push({ label: '分类', value: book.value.categoryName })
  return rows
})

// ================== 评价 ===================
const reviewRef = ref<HTMLElement | null>(null)
const reviews = ref<BookReview[]>([])
const reviewPageNum = ref(1)
const reviewLoading = ref(false)
const reviewSummary = ref({ total: 0, avgScore: '0.0', goodRate: 0, totalPage: 0 })

const hasMoreReviews = computed(() => reviewPageNum.value < reviewSummary.value.totalPage)

/**
 * 拉评价：pageNum=1 时重置列表，其余追加。
 *
 * 失败只提示不抛错——评价是详情页的附属内容，不能因为它把整页打成错误态。
 */
async function loadReviews(pageNum = 1) {
  const productId = route.params.productId as string
  if (!productId || reviewLoading.value) return
  reviewLoading.value = true
  try {
    const res = await useBookReviews({ productId, pageNum, pageSize: 5 })
    if (!isOk(res) || !res.data) {
      if (pageNum === 1) reviewSummary.value = { total: 0, avgScore: '0.0', goodRate: 0, totalPage: 0 }
      return
    }
    const data = res.data
    const list = data.list || []
    reviews.value = pageNum === 1 ? list : [...reviews.value, ...list]
    reviewSummary.value = {
      total: Number(data.total || 0),
      avgScore: Number(data.avgScore || 0).toFixed(1),
      goodRate: Number(data.goodRate || 0),
      totalPage: Number(data.totalPage || 0),
    }
  } catch (e) {
    if (pageNum === 1) reviewSummary.value = { total: 0, avgScore: '0.0', goodRate: 0, totalPage: 0 }
  } finally {
    reviewLoading.value = false
  }
}

function scrollToReviews() {
  reviewRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onGalleryChange(index: number) {
  galleryIndex.value = index
}

function previewGallery(index: number) {
  if (!gallery.value.length) return
  showImagePreview({ images: gallery.value, startPosition: index })
}

/** 拉详情：productId 来自路由参数，刷新/直链进页面也能正常加载 */
async function load() {
  const productId = route.params.productId as string
  if (!productId) {
    loadError.value = '缺少书籍标识'
    loading.value = false
    return
  }
  loading.value = true
  loadError.value = ''
  introExpanded.value = false
  catalogExpanded.value = false
  galleryIndex.value = 0
  reviews.value = []
  reviewPageNum.value = 1
  try {
    const res = await useBookDetail(productId)
    if (!isOk(res) || !res.data) {
      loadError.value = res?.message || '书籍不存在或已下架'
      book.value = null
      return
    }
    book.value = res.data
    // 默认优先电子书：多数场景用户先看电子版，纸质书作为可选项
    const list = res.data.skus || []
    activeFormat.value = list.some((sku) => sku.bookFormat === 'EBOOK')
        ? 'EBOOK'
        : (list[0]?.bookFormat || 'EBOOK')
    loadRecommends(res.data)
    loadReviews(1)
  } catch (e: any) {
    loadError.value = e?.message || '网络异常，请稍后重试'
    book.value = null
  } finally {
    loading.value = false
  }
}

/**
 * 同类推荐：品类内取 6 本、去掉当前这本取 4 本。
 *
 * 失败静默忽略——推荐位是锦上添花，不能因为它把整页打成错误态。
 */
async function loadRecommends(current: BookSpu) {
  recommends.value = []
  if (!current.category) return
  try {
    const res = await useBookList({ category: current.category, pageNum: 1, pageSize: 6 })
    if (!isOk(res) || !res.data) return
    recommends.value = (res.data.list || [])
        .filter((item) => String(item.productId) !== String(current.productId))
        .slice(0, 4)
  } catch (e) {
    recommends.value = []
  }
}

/** 切到另一本书：同一路由不同参数复用组件，用 replace 避免详情页层层堆栈 */
function openBook(productId: number | string) {
  router.replace(`/msite/book/${productId}`)
}

function selectFormat(format?: BookFormat) {
  if (!format || format === activeFormat.value) return
  activeFormat.value = format
}

function goConfirm() {
  if (!book.value || !activeSku.value || soldOut.value) return
  router.push({
    path: '/msite/confirm',
    query: {
      productId: String(book.value.productId),
      skuId: String(activeSku.value.skuId),
    },
  })
}

function goShelf() {
  router.push('/msite/shelf')
}

onMounted(load)

// 同类推荐里换书时走的是同一路由（只改参数），组件被复用不会重新 mounted，需要自己监听
watch(() => route.params.productId, () => load())
</script>

<style scoped lang="scss">
.book-detail {
  min-height: 100vh;
  background: $page-bg;
  display: flex;
  flex-direction: column;

  .scroll-content {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px calc(88px + env(safe-area-inset-bottom));
    -webkit-overflow-scrolling: touch;
  }
}

/* 图集：定高容器 + 图片 contain。
   书封是竖版，用 1:1 容器会空出大片留白；定高 340px 既不会一屏只剩封面，
   又能保证不同比例的图片都不被裁切（左右留白用浅色背景吃掉）。 */
.gallery {
  position: relative;
  height: 380px;
  margin-bottom: 12px;
  border-radius: 16px;
  overflow: hidden;
  background: $surface-sunken;
  border: 1px solid $line;

  .gallery-swipe {
    width: 100%;
    height: 100%;
  }

  .gallery-img {
    display: block;
    width: 100%;
    height: 380px;
    object-fit: contain;
  }

  .gallery-index {
    position: absolute;
    right: 10px;
    bottom: 10px;
    padding: 1px 8px;
    border-radius: 999px;
    background: rgba(31, 35, 41, 0.55);
    color: #fff;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
}

.book-head {
  padding: 14px;
  margin-bottom: 12px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .book-title {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    line-height: 1.4;
    color: $ink-900;
  }

  .book-meta {
    margin: 6px 0 0;
    font-size: 12.5px;
    line-height: 1.5;
    color: $ink-500;
  }

  .tag-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }

  .cat-tag {
    padding: 1px 8px;
    border-radius: 999px;
    font-size: 11px;
    line-height: 1.7;
    color: $brand-600;
    background: $brand-50;
    border: 1px solid $brand-100;

    &.owned {
      color: $success;
      background: rgba(18, 183, 106, 0.08);
      border-color: rgba(18, 183, 106, 0.24);
    }

    &.paper {
      color: $ink-600;
      background: $surface-sunken;
      border-color: $line;
    }
  }

  .price-line {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 10px;
    margin-top: 12px;
  }

  .price-block {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 6px;

    .price-label {
      padding: 0 5px;
      border-radius: 4px;
      font-size: 10px;
      line-height: 1.7;
      color: #fff;
      background: $brand-gradient;
    }

    .price-now {
      font-size: 24px;
      font-weight: 700;
      color: $brand-600;
      font-variant-numeric: tabular-nums;

      em {
        font-style: normal;
        margin-right: 1px;
        font-size: 14px;
      }
    }

    .price-origin {
      font-size: 12px;
      color: $ink-400;
      text-decoration: line-through;
      font-variant-numeric: tabular-nums;
    }
  }

  /* 评分入口：价格右侧，点击滚到评价区 */
  .score-entry {
    flex: none;
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 4px 8px;
    border: 1px solid $line;
    border-radius: 999px;
    background: $surface-sunken;
    font-size: 11.5px;
    color: $ink-600;

    .score-num {
      font-weight: 700;
      color: $warning;
      font-variant-numeric: tabular-nums;
    }

    .score-star {
      color: $warning;
      font-size: 11px;
    }

    .score-arrow {
      font-size: 10px;
      color: $ink-300;
    }
  }
}

.block {
  padding: 14px;
  margin-bottom: 12px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .block-title {
    margin: 0 0 8px;
    font-size: 14px;
    font-weight: 600;
    color: $ink-900;

    &.no-margin {
      margin: 0;
    }
  }

  .block-text {
    margin: 0;
    font-size: 13px;
    line-height: 1.75;
    color: $ink-700;
    white-space: pre-wrap;

    &.collapsed {
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }

  .expand-btn {
    display: flex;
    align-items: center;
    gap: 2px;
    margin-top: 8px;
    padding: 0;
    border: none;
    background: transparent;
    font-size: 12px;
    font-weight: 600;
    color: $brand-600;
  }

  .highlight-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;

    .highlight-chip {
      padding: 5px 10px;
      border-radius: 10px;
      background: $brand-50;
      border: 1px solid $brand-100;
      font-size: 12px;
      color: $brand-600;
    }
  }

  .format-row {
    display: flex;
    gap: 10px;
  }

  .format-chip {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 10px 12px;
    border: 1px solid $line;
    border-radius: 12px;
    background: $surface-sunken;
    text-align: left;
    transition: all 0.18s ease;

    .chip-name {
      font-size: 13px;
      font-weight: 600;
      color: $ink-800;
    }

    .chip-price {
      font-size: 13px;
      font-weight: 700;
      color: $ink-500;
      font-variant-numeric: tabular-nums;
    }

    &.active {
      border-color: $brand-300;
      background: $brand-50;

      .chip-name,
      .chip-price {
        color: $brand-600;
      }
    }
  }

  .format-tip {
    margin: 8px 0 0;
    font-size: 11.5px;
    line-height: 1.6;
    color: $ink-500;
  }

  .catalog-list {
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      padding: 7px 0;
      font-size: 12.5px;
      line-height: 1.5;
      color: $ink-700;
      border-bottom: 1px dashed $line;

      &:last-child {
        border-bottom: none;
      }
    }
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 12px;

    .info-item {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .info-label {
      font-size: 11.5px;
      color: $ink-400;
    }

    .info-value {
      font-size: 12.5px;
      color: $ink-800;
      word-break: break-all;
    }
  }

  .notice-list {
    margin: 0;
    padding-left: 0;
    list-style: none;
    font-size: 12.5px;
    line-height: 1.8;
    color: $ink-600;

    li {
      position: relative;
      padding-left: 12px;

      // 全局样式把 li 的默认圆点清掉了，这里用伪元素补回来，保证"多条说明"有节奏
      &::before {
        content: '';
        position: absolute;
        left: 2px;
        top: 0.72em;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: $ink-300;
      }
    }

    .warn {
      color: $warning;

      &::before {
        background: $warning;
      }
    }
  }

  .review-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;

    .review-summary {
      font-size: 11.5px;
      color: $ink-500;
      font-variant-numeric: tabular-nums;
    }
  }

  .review-loading,
  .review-empty {
    padding: 10px 0;
    text-align: center;
    font-size: 12px;
    color: $ink-400;
  }

  .review-list {
    margin: 0;
    padding: 0;
    list-style: none;

    .review-item {
      padding: 10px 0;
      border-bottom: 1px solid $line;

      &:first-child {
        padding-top: 0;
      }

      &:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
    }

    .review-top {
      display: flex;
      align-items: center;
      gap: 8px;

      .review-avatar {
        flex: none;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        object-fit: cover;
        background: $surface-sunken;

        // 字母头像：无头像时用昵称首字，比空白圆更像"人"
        &.letter {
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 600;
          color: $brand-600;
          background: $brand-50;
        }
      }

      .review-user {
        flex: none;
        max-width: 96px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12.5px;
        font-weight: 600;
        color: $ink-800;
      }

      .review-stars {
        display: flex;
        gap: 1px;

        .van-icon {
          font-size: 11px;

          &.on {
            color: $warning;
          }

          &.off {
            color: $line-strong;
          }
        }
      }

      .review-date {
        margin-left: auto;
        font-size: 11px;
        color: $ink-400;
        font-variant-numeric: tabular-nums;
      }
    }

    .review-content {
      margin: 6px 0 0;
      font-size: 12.5px;
      line-height: 1.7;
      color: $ink-700;
      word-break: break-word;
    }

    .review-images {
      display: flex;
      gap: 6px;
      margin-top: 8px;

      img {
        width: 64px;
        height: 64px;
        border-radius: 8px;
        object-fit: cover;
        background: $surface-sunken;
      }
    }

    .review-reply {
      margin: 8px 0 0;
      padding: 8px 10px;
      border-radius: 8px;
      background: $surface-sunken;
      font-size: 12px;
      line-height: 1.6;
      color: $ink-600;
    }
  }

  .more-btn {
    width: 100%;
    margin-top: 12px;
    padding: 9px 0;
    border: 1px solid $line;
    border-radius: 10px;
    background: $surface;
    font-size: 12.5px;
    font-weight: 600;
    color: $ink-600;
  }

  .rec-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 4px;

    .rec-item {
      min-width: 0;

      &:active {
        opacity: 0.85;
      }
    }

    .rec-name {
      margin: 6px 0 0;
      font-size: 12.5px;
      font-weight: 600;
      color: $ink-900;
      line-height: 1.4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .rec-price {
      margin: 2px 0 0;
      font-size: 12.5px;
      font-weight: 700;
      color: $brand-600;
      font-variant-numeric: tabular-nums;
    }
  }
}

.buy-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(8px);
  border-top: 1px solid $line;

  /* 客服入口：竖排图标+文字，占位固定，不与价格、购买按钮抢宽度 */
  .buy-service {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    width: 40px;
    padding: 0;
    border: none;
    background: transparent;
    color: $ink-500;
    cursor: pointer;

    &__icon {
      font-size: 19px;
    }

    &__text {
      font-size: 10px;
      line-height: 1.2;
    }
  }

  .buy-price {
    flex: 1;
    display: flex;
    align-items: baseline;
    gap: 6px;

    .buy-label {
      font-size: 11px;
      color: $ink-500;
    }

    .buy-amount {
      font-size: 20px;
      font-weight: 700;
      color: $brand-600;
      font-variant-numeric: tabular-nums;

      em {
        font-style: normal;
        margin-right: 1px;
        font-size: 13px;
      }
    }
  }

  .buy-btn {
    flex: none;
    min-width: 132px;
    height: 44px;
    padding: 0 16px;
    border: none;
    border-radius: 12px;
    background: $brand-gradient;
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    box-shadow: 0 6px 16px rgba(238, 91, 63, 0.24);

    &.disabled {
      background: $ink-300;
      box-shadow: none;
    }

    // 已购时左侧"我的书架"：白底描边，和右侧主按钮有明显主次
    &.ghost {
      min-width: 96px;
      background: $surface;
      border: 1px solid $brand-200;
      color: $brand-600;
      box-shadow: none;
    }
  }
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
