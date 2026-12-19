<template>
  <div class="comic-reader">
    <!-- 顶栏：半透明悬浮，不挤压画面 -->
    <header class="reader-bar">
      <van-icon name="arrow-left" size="20" color="#fff" @click="goBack"/>
      <div class="reader-bar__title">
        <p class="reader-bar__book">{{ reader?.bookTitle || '漫画' }}</p>
        <p class="reader-bar__chapter">{{ reader?.chapterTitle || '' }}</p>
      </div>
      <!-- 作者预览：不提供收藏，改成明显的预览标识，避免误以为已在书架可见 -->
      <span v-if="previewMode" class="reader-bar__preview">预览</span>
      <van-icon
          v-else
          :name="reader?.favorited ? 'star' : 'star-o'"
          size="20"
          :color="reader?.favorited ? '#ffb400' : '#ffffff'"
          @click="onToggleFavorite"
      />
    </header>

    <van-loading v-if="loading && !reader" class="comic-reader__loading" color="#fff" size="24"/>
    <div v-else-if="!reader" class="comic-reader__empty">
      <p>这一话暂时看不了</p>
      <span @click="goBack">返回详情</span>
    </div>

    <template v-else>
      <!-- 条漫：一话一条长图，纵向滚动；宽高来自后端，先占位避免图片加载时页面乱跳 -->
      <div ref="scrollRef" class="reader-scroll">
        <div
            v-for="(page, index) in reader.pages"
            :key="page.id"
            class="reader-page"
            :data-index="index + 1"
            :style="pageStyle(page)"
        >
          <img :src="page.imageUrl" :alt="`第${page.pageNo}页`" loading="lazy"/>
        </div>

        <!-- 试读结束：付费话未解锁时只下发前几页，这里承接解锁入口 -->
        <div v-if="reader.locked" class="unlock-card">
          <div class="unlock-card__lock"><van-icon name="lock"/></div>
          <p class="unlock-card__title">试读已结束</p>
          <p class="unlock-card__desc">
            本话共 {{ reader.totalPageCount || reader.pageCount }} 页，解锁后可永久阅读
          </p>
          <button type="button" class="unlock-card__btn" :disabled="buying" @click="onUnlock">
            {{ buying ? '正在下单...' : `解锁本话 ¥${priceText}` }}
          </button>
          <p class="unlock-card__hint">虚拟内容，解锁后不支持退款</p>
        </div>

        <!-- 本章结尾：直接给下一话入口，避免用户退出去再找 -->
        <div v-else class="chapter-end">
          <p class="chapter-end__tip">{{ reader.nextChapterId ? '本话完' : '已经是最新一话' }}</p>
          <button v-if="reader.nextChapterId" type="button" class="chapter-end__btn" @click="goChapter(reader.nextChapterId)">
            看下一话
          </button>
          <button v-else type="button" class="chapter-end__btn chapter-end__btn--ghost" @click="openCatalog">
            回目录看看
          </button>
        </div>
      </div>

      <!-- 底部工具栏：上一话 / 目录 / 下一话 -->
      <footer class="reader-toolbar">
        <button
            type="button"
            class="reader-toolbar__item"
            :class="{'is-disabled': !reader.prevChapterId}"
            @click="goChapter(reader.prevChapterId)"
        >上一话</button>
        <button type="button" class="reader-toolbar__item reader-toolbar__item--main" @click="openCatalog">
          目录 · {{ reader.chapterNo }}/{{ reader.chapterCount }}
        </button>
        <button
            type="button"
            class="reader-toolbar__item"
            :class="{'is-disabled': !reader.nextChapterId}"
            @click="goChapter(reader.nextChapterId)"
        >下一话</button>
      </footer>

      <!-- 目录面板 -->
      <van-popup v-model:show="catalogVisible" position="bottom" round :style="{maxHeight: '70%'}">
        <div class="catalog">
          <div class="catalog__head">
            <span>目录 · 共 {{ reader.chapterCount }} 话</span>
            <van-icon name="cross" size="16" @click="catalogVisible = false"/>
          </div>
          <div class="catalog__grid">
            <button
                v-for="chapter in reader.chapters"
                :key="chapter.id"
                type="button"
                class="catalog__item"
                :class="{'is-active': String(chapter.id) === String(reader.chapterId)}"
                @click="onPickChapter(chapter.id)"
            >
              <span class="catalog__no">{{ chapter.chapterNo }}</span>
              <span class="catalog__title">{{ chapter.title.replace(/^第\s*\d+\s*话\s*/, '') }}</span>
              <!-- 目录里先标出"这一话要解锁"，读者不用点进去才发现 -->
              <span v-if="chapter.unlocked === false" class="catalog__lock">
                <van-icon name="lock"/> ¥{{ centToYuan(chapter.price) }}
              </span>
            </button>
          </div>
        </div>
      </van-popup>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {
  fetchComicAuthorPreview,
  fetchComicRead,
  saveComicProgress,
  toggleComicFavorite,
  type ComicPageImage,
  type ComicReaderData,
} from "@/api/creation/comic_api.ts";
import {useComicSku, useCreateComicOrder} from "@/api/order/order_api.ts";
import {usePayStore} from "@/stores/pay_store.ts";
import {openCashier, watchPaymentReturn} from "@/utils/pay.ts";

const route = useRoute();
const router = useRouter();

/**
 * 作者预览模式：/comic/read/:bookId/:chapterId?preview=1
 * 走 author/preview 接口（不受审核/上架/购买限制），并屏蔽收藏、解锁、进度上报，
 * 免得作者试看把自己的续读位置和收藏记录弄脏。
 */
const previewMode = computed(() => route.query.preview === '1');

const reader = ref<ComicReaderData | null>(null);
const loading = ref(false);
const catalogVisible = ref(false);
const scrollRef = ref<HTMLElement | null>(null);
/** 解锁下单中，防止连点生成多笔订单 */
const buying = ref(false);

const {generateRequestId, createAndPay} = usePayStore();

/** 价格文案：分 → 元，去掉多余的 .00 */
const priceText = computed(() => centToYuan(reader.value?.price));

/** 分转元（列表/文案统一用这个，避免各页面各写一套除法） */
function centToYuan(cent?: number) {
  const value = Number(cent || 0) / 100;
  return value.toFixed(2).replace(/\.00$/, '');
}

/** 当前读到的页序，用于进度上报 */
const currentPage = ref(1);
/** 上一次真正落库的页序 + 节流时间，避免滚动时每帧都打接口 */
let lastSavedPage = 0;
let lastSaveAt = 0;
let observer: IntersectionObserver | null = null;

const bookId = () => String(route.params.bookId || '');
const chapterId = () => (route.params.chapterId ? String(route.params.chapterId) : undefined);

onMounted(load);
watch(() => route.params.chapterId, () => {
  // 上一话/下一话是 replace 到同一路由不同章节，需要重新拉数据并回到顶部
  load();
});
onBeforeUnmount(() => {
  flushProgress(true);
  if (observer) {
    observer.disconnect();
    observer = null;
  }
});

async function load() {
  if (!bookId()) {
    return;
  }
  loading.value = true;
  try {
    const res = previewMode.value
        ? await fetchComicAuthorPreview(bookId(), chapterId())
        : await fetchComicRead(bookId(), chapterId());
    reader.value = res?.data ?? null;
    currentPage.value = reader.value?.lastPageNo || 1;
    lastSavedPage = 0;
    lastSaveAt = 0;
    await nextTick();
    resetScroll();
    bindObserver();
    // 进入即视为"读到这一页"，即使没滚动也把续读位置挪到本话（预览不写进度）
    if (!previewMode.value) {
      flushProgress(true);
    }
  } catch (e) {
    showToast('加载失败，请稍后再试');
  } finally {
    loading.value = false;
  }
}

/**
 * 回到顶部
 *
 * 站点的滚动容器是 Root.vue 里的 .main（overflow:auto），不是 window，
 * 所以翻话后要用容器的 scrollTop 归零，window.scrollTo 在这里是空操作。
 */
function resetScroll() {
  const main = document.querySelector('.main') as HTMLElement | null;
  if (main) {
    main.scrollTop = 0;
    return;
  }
  window.scrollTo({top: 0});
}

/** 用 IntersectionObserver 判断"当前屏幕主要是第几页"，比监听 scroll 计算更省 */
function bindObserver() {
  if (observer) {
    observer.disconnect();
  }
  const container = scrollRef.value;
  if (!container || typeof IntersectionObserver === 'undefined') {
    return;
  }
  observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const index = Number((entry.target as HTMLElement).dataset.index || 0);
        if (index && index !== currentPage.value) {
          currentPage.value = index;
          flushProgress(false);
        }
      }
    });
  }, {rootMargin: '-45% 0px -45% 0px', threshold: 0});

  container.querySelectorAll('.reader-page').forEach(el => observer!.observe(el));
}

/**
 * 进度上报
 *
 * @param force 退出/切话时强制写一次，忽略节流
 */
function flushProgress(force: boolean) {
  const data = reader.value;
  if (!data || previewMode.value) {
    return;
  }
  const page = Math.max(1, currentPage.value);
  const now = Date.now();
  if (!force && (page === lastSavedPage || now - lastSaveAt < 3000)) {
    return;
  }
  lastSavedPage = page;
  lastSaveAt = now;
  // 进度只是体验增强，失败不打扰用户（未登录时后端会直接拒绝）
  saveComicProgress({bookId: data.bookId, chapterId: data.chapterId, pageNo: page}).catch(() => void 0);
}

function pageStyle(page: ComicPageImage) {
  // 用后端给的宽高比预留高度，图片没下载完也不会整页跳动
  const ratio = page.width && page.height ? `${page.width} / ${page.height}` : '886 / 2660';
  return {aspectRatio: ratio};
}

function goChapter(id?: number | string) {
  if (!id) {
    return;
  }
  router.replace({
    name: 'comicReader',
    params: {bookId: bookId(), chapterId: String(id)},
    // 预览模式下翻话要保持 preview=1，否则一翻话就掉回 C 端接口（未上架会读不到）
    query: previewMode.value ? {preview: '1'} : {},
  });
}

function openCatalog() {
  catalogVisible.value = true;
}

function onPickChapter(id: number | string) {
  catalogVisible.value = false;
  if (String(id) === String(reader.value?.chapterId)) {
    return;
  }
  goChapter(id);
}

function goBack() {
  if (previewMode.value) {
    // 预览是从作者作品页进来的，退出回作品管理而不是读者详情页
    router.replace({name: 'comicAuthorEdit', params: {bookId: bookId()}});
    return;
  }
  if (window.history.state && window.history.state.back) {
    router.back();
    return;
  }
  router.replace({name: 'comicDetail', params: {bookId: bookId()}});
}

/**
 * 解锁本话：取 SKU → 下单 → 生成支付请求 → 发起支付
 *
 * <p>价格只认后端（xious 章节配置），前端只把 chapterId 传下去；
 * 支付成功后重新拉一次阅读数据，锁就会解开（解锁由支付回调写入创作中心）。</p>
 */
async function onUnlock() {
  const data = reader.value;
  if (!data || buying.value) {
    return;
  }
  buying.value = true;
  try {
    // 1. 取该话 SKU（首次购买时订单域会按章节价格初始化商品）
    const skuRes = await useComicSku(data.chapterId);
    if (String(skuRes?.code) !== '200' || !skuRes?.data?.skuId) {
      showToast((skuRes as any)?.message || '该话暂不支持购买');
      return;
    }
    // 2. 下单（订单类型 CONTENT_BUY，与专辑共用支付与分账链路）
    const orderRes = await useCreateComicOrder({skuId: String(skuRes.data.skuId), orderSource: 'DIRECT'});
    if (String(orderRes?.code) !== '200' || !orderRes?.data?.id) {
      showToast((orderRes as any)?.message || '下单失败，请稍后再试');
      return;
    }
    const order = orderRes.data;
    // 3. 生成支付请求
    const reqRes = await generateRequestId({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: 'WECHAT',
      bizType: 'PAY',
    });
    if (String(reqRes?.code) !== '200') {
      showToast((reqRes as any)?.message || '生成支付请求失败');
      return;
    }
    // 4. 发起支付
    const payRes = await createAndPay({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: 'WECHAT',
      requestId: reqRes.data,
      clientType: 'H5',
      bizType: 'PAY',
    });
    if (String(payRes?.code) !== '200') {
      showToast((payRes as any)?.message || '发起支付失败');
      return;
    }
    const pay = payRes.data;
    if (pay?.internalPaySuccess) {
      showToast('解锁成功');
      await load();
      return;
    }
    if (pay?.payUrl && !openCashier(pay.payUrl)) {
      showToast('支付页面未能自动打开，请检查浏览器设置');
      return;
    }
    showToast('支付完成后回到本页即可解锁');
    // 从收银台回到本页时补查支付结果：成功后刷新这一话
    watchPaymentReturn(String(pay?.paymentRecordId || ''), async () => {
      showToast('解锁成功');
      await load();
    });
  } catch (e: any) {
    console.error('漫画解锁失败:', e);
    showToast(e?.message || '下单失败，请稍后再试');
  } finally {
    buying.value = false;
  }
}

async function onToggleFavorite() {
  const data = reader.value;
  if (!data || previewMode.value) {
    return;
  }
  const next = !data.favorited;
  data.favorited = next;
  try {
    await toggleComicFavorite(data.bookId, next);
    showToast(next ? '已加入书架收藏' : '已取消收藏');
  } catch (e: any) {
    data.favorited = !next;
    showToast(e?.message || '操作失败，请先登录');
  }
}
</script>

<style lang="scss" scoped>
.comic-reader {
  min-height: 100vh;
  background: #0f1114;

  &__loading {
    display: flex;
    justify-content: center;
    padding: 3rem 0;
  }

  &__empty {
    padding: 4rem 0.8rem;
    text-align: center;
    color: rgba(255, 255, 255, 0.7);

    p {
      margin: 0 0 0.4rem;
      font-size: 0.8rem;
    }

    span {
      font-size: 0.68rem;
      color: $brand-300;
    }
  }
}

.reader-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: calc(0.3rem + env(safe-area-inset-top)) 0.5rem 0.3rem;
  background: linear-gradient(180deg, rgba(10, 12, 15, 0.88) 0%, rgba(10, 12, 15, 0) 100%);

  &__title {
    flex: 1;
    min-width: 0;
    text-align: center;
  }

  &__book {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    color: #fff;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__chapter {
    margin: 0.04rem 0 0;
    font-size: 0.55rem;
    color: rgba(255, 255, 255, 0.6);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__preview {
    flex: none;
    padding: 0.12rem 0.34rem;
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.9);
    color: #fff;
    font-size: 0.5rem;
    letter-spacing: 0.02rem;
  }
}

.reader-scroll {
  padding-top: 2.1rem;
  padding-bottom: 3rem;
}

.reader-page {
  width: 100%;
  background: #15181d;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

/* 解锁卡：暗色沉浸页里用低饱和金+深底，和条漫内容区分开但不刺眼 */
.unlock-card {
  margin: 0.6rem 0.7rem 1.2rem;
  padding: 1.1rem 0.9rem 1rem;
  border-radius: 0.7rem;
  background: linear-gradient(160deg, #1d2027, #171a20);
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-align: center;

  &__lock {
    width: 2.4rem;
    height: 2.4rem;
    margin: 0 auto 0.5rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 196, 92, 0.14);
    color: #ffc45c;
    font-size: 1rem;
  }

  &__title {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 600;
    color: #fff;
  }

  &__desc {
    margin: 0.24rem 0 0.7rem;
    font-size: 0.64rem;
    color: rgba(255, 255, 255, 0.55);
  }

  &__btn {
    width: 100%;
    height: 1rem;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ffd08a, #f0a94a);
    color: #3a2708;
    font-size: 0.72rem;
    font-weight: 600;

    &:disabled {
      opacity: 0.6;
    }
  }

  &__hint {
    margin: 0.42rem 0 0;
    font-size: 0.56rem;
    color: rgba(255, 255, 255, 0.32);
  }
}

.chapter-end {
  padding: 0.8rem 0.8rem 1.4rem;
  text-align: center;

  &__tip {
    margin: 0 0 0.5rem;
    font-size: 0.62rem;
    color: rgba(255, 255, 255, 0.45);
    letter-spacing: 0.08em;
  }

  &__btn {
    padding: 0.28rem 1rem;
    border: none;
    border-radius: 999px;
    background: $brand-gradient;
    color: #fff;
    font-size: 0.68rem;

    &--ghost {
      background: rgba(255, 255, 255, 0.1);
      color: rgba(255, 255, 255, 0.85);
    }
  }
}

.reader-toolbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.5rem calc(0.3rem + env(safe-area-inset-bottom));
  background: rgba(10, 12, 15, 0.92);
  backdrop-filter: blur(10px);
  border-top: 1px solid rgba(255, 255, 255, 0.06);

  &__item {
    flex: 1;
    height: 0.92rem;
    border: none;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.9);
    font-size: 0.64rem;

    &--main {
      flex: 1.4;
      background: rgba(255, 255, 255, 0.14);
      font-weight: 600;
    }

    &.is-disabled {
      color: rgba(255, 255, 255, 0.28);
    }
  }
}

.catalog {
  padding: 0.5rem 0.55rem 0.7rem;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.72rem;
    font-weight: 600;
    color: #1f2430;
    margin-bottom: 0.35rem;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.3rem;
    max-height: 55vh;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.06rem;
    padding: 0.3rem 0.32rem;
    border: 1px solid #eef1f5;
    border-radius: 0.32rem;
    background: #fafbfc;
    text-align: left;

    &.is-active {
      border-color: $brand-300;
      background: $brand-50;

      .catalog__no {
        color: $brand-500;
      }
    }
  }

  &__no {
    font-size: 0.54rem;
    color: #9aa2af;
  }

  &__title {
    font-size: 0.62rem;
    color: #2b3140;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }

  /* 未解锁话的价格标：目录里一眼看出哪几话要付费 */
  &__lock {
    display: inline-flex;
    align-items: center;
    gap: 0.06rem;
    font-size: 0.5rem;
    color: #c8912f;
  }
}
</style>
