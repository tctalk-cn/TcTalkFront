<template>
  <div class="comic-detail">
    <HeaderTop go-back="true" head-title="作品详情" variant="light"/>

    <van-loading v-if="loading" class="comic-detail__loading" size="24"/>
    <van-empty v-else-if="!detail" description="这本漫画已下架"/>

    <template v-else>
      <!-- 头部：封面做极淡的水洗底（白色蒙层压住），前景放清晰封面卡；整体走浅色，避免深色遮罩压得整页发闷 -->
      <section class="hero">
        <div class="hero__bg">
          <img :src="detail.book.bannerUrl || detail.book.coverUrl" alt=""/>
        </div>
        <div class="hero__content">
          <img class="hero__cover" :src="detail.book.coverUrl" :alt="detail.book.title"/>
          <div class="hero__meta">
            <h1 class="hero__title">{{ detail.book.title }}</h1>
            <p class="hero__author">{{ detail.book.author }}</p>
            <div class="hero__tags">
              <span class="hero__tag hero__tag--main">{{ detail.book.category }}</span>
              <span class="hero__tag">{{ detail.book.status === 2 ? '已完结' : '连载中' }}</span>
              <span class="hero__tag">{{ detail.chapterCount }}话</span>
              <!-- 有付费话先打标，读者心里有数，不至于读到一半才发现要解锁 -->
              <span v-if="paidCount" class="hero__tag hero__tag--paid">{{ paidCount }}话付费</span>
            </div>
            <p class="hero__stat">
              <van-icon name="eye-o" size="12"/> {{ formatCount(detail.book.viewCount) }}
              <span class="hero__dot">·</span>
              <van-icon name="star-o" size="12"/> {{ formatCount(detail.book.favoriteCount) }}
            </p>
          </div>
        </div>
      </section>

      <section class="intro-card">
        <p class="intro-card__title">简介</p>
        <p class="intro-card__text" :class="{'is-collapsed': !introExpanded}" @click="introExpanded = !introExpanded">
          {{ detail.book.intro || '作者还没写简介。' }}
        </p>
        <p v-if="detail.book.tags" class="intro-card__tags">标签：{{ detail.book.tags.split(',').join(' / ') }}</p>
      </section>

      <section class="chapter-card">
        <div class="chapter-card__head">
          <p class="chapter-card__title">章节目录</p>
          <span class="chapter-card__sub">共 {{ detail.chapterCount }} 话 · 已读 {{ readCount }} 话</span>
        </div>

        <div v-if="detail.chapters.length" class="chapter-list">
          <button
              v-for="chapter in detail.chapters"
              :key="chapter.id"
              type="button"
              class="chapter-item"
              :class="{'is-read': chapter.read, 'is-current': isCurrentChapter(chapter)}"
              @click="openChapter(chapter)"
          >
            <span class="chapter-item__no">{{ chapter.chapterNo }}</span>
            <span class="chapter-item__title">{{ stripNoPrefix(chapter.title) }}</span>
            <!-- 已解锁的付费话标"已购"，未解锁的标价格，一眼区分免费/付费/已买 -->
            <span v-if="chapter.unlocked === false" class="chapter-item__flag chapter-item__flag--paid">
              ¥{{ centToYuan(chapter.price) }}
            </span>
            <span v-else-if="chapter.chargeType === 1" class="chapter-item__flag chapter-item__flag--owned">已购</span>
            <span v-else-if="chapter.read" class="chapter-item__flag">已读</span>
            <span v-else class="chapter-item__flag">免费</span>
          </button>
        </div>
        <van-empty v-else description="作者还没有上传内容"/>
      </section>

      <!-- 底部操作条：收藏 + 阅读，滚动时始终可见 -->
      <div class="action-bar">
        <button type="button" class="action-bar__fav" @click="onToggleFavorite">
          <van-icon :name="detail.book.favorited ? 'star' : 'star-o'" size="20"
                    :color="detail.book.favorited ? '#ffb400' : '#6b7280'"/>
          <span>{{ detail.book.favorited ? '已收藏' : '收藏' }}</span>
        </button>
        <button type="button" class="action-bar__read" @click="onRead">
          <van-icon name="play-circle-o" size="16"/>
          {{ primaryText }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  fetchComicDetail,
  toggleComicFavorite,
  type ComicChapter,
  type ComicDetail,
} from "@/api/creation/comic_api.ts";

const route = useRoute();
const router = useRouter();

const bookId = String(route.params.bookId || '');
const detail = ref<ComicDetail | null>(null);
const loading = ref(false);
const introExpanded = ref(false);

const readCount = computed(() => (detail.value?.chapters || []).filter(item => item.read).length);

/** 付费话数量：来自书籍维度的 paidChapterCount，用于头部角标 */
const paidCount = computed(() => Number(detail.value?.book?.paidChapterCount || 0));

/** 分转元，与阅读器保持同一套文案规则 */
function centToYuan(cent?: number) {
  return (Number(cent || 0) / 100).toFixed(2).replace(/\.00$/, '');
}

/** 主按钮文案：有进度就是"继续阅读 第N话"，否则"开始阅读" */
const primaryText = computed(() => {
  const d = detail.value;
  if (!d) {
    return '开始阅读';
  }
  const lastNo = d.book.lastChapterNo;
  return d.resume && lastNo ? `继续阅读 第${lastNo}话` : '开始阅读';
});

onMounted(load);

async function load() {
  if (!bookId) {
    return;
  }
  loading.value = true;
  try {
    const res = await fetchComicDetail(bookId);
    detail.value = res?.data ?? null;
  } catch (e) {
    showToast('作品加载失败');
  } finally {
    loading.value = false;
  }
}

/** 当前读到的这一话在目录里高亮，避免用户找不到上次位置 */
function isCurrentChapter(chapter: ComicChapter) {
  const lastNo = detail.value?.book?.lastChapterNo;
  return !!lastNo && chapter.chapterNo === lastNo;
}

function stripNoPrefix(title: string) {
  // 目录里已经有话数角标，标题里的"第N话 "重复展示反而挤，去掉前缀只留副标题
  return (title || '').replace(/^第\s*\d+\s*话\s*/, '');
}

function openChapter(chapter: ComicChapter) {
  router.push({
    name: 'comicReader',
    params: {bookId, chapterId: String(chapter.id)},
  });
}

function onRead() {
  const d = detail.value;
  if (!d) {
    return;
  }
  router.push({
    name: 'comicReader',
    params: {bookId, chapterId: String(d.startChapterId || '')},
  });
}

async function onToggleFavorite() {
  const d = detail.value;
  if (!d) {
    return;
  }
  const next = !d.book.favorited;
  d.book.favorited = next;
  d.book.favoriteCount = Math.max(0, Number(d.book.favoriteCount || 0) + (next ? 1 : -1));
  try {
    await toggleComicFavorite(bookId, next);
    showToast(next ? '已加入书架收藏' : '已取消收藏');
  } catch (e: any) {
    d.book.favorited = !next;
    d.book.favoriteCount = Math.max(0, Number(d.book.favoriteCount || 0) + (next ? -1 : 1));
    showToast(e?.message || '操作失败，请先登录');
  }
}

/** 阅读数/收藏数用万为单位压缩，列表里不出现 10234 这种长串 */
function formatCount(value?: number | string) {
  const num = Number(value || 0);
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)}万`;
  }
  return String(num);
}
</script>

<style lang="scss" scoped>
.comic-detail {
  min-height: 100vh;
  background: #f6f7f9;
  /* 预留底部操作条高度（按钮 + 内边距 + 安全区），避免最后一项被遮住 */
  padding-bottom: calc(1.9rem + env(safe-area-inset-bottom));

  &__loading {
    display: flex;
    justify-content: center;
    padding: 2rem 0;
  }
}

.hero {
  position: relative;
  overflow: hidden;
  margin: 0 0.5rem;
  padding: 0.7rem;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 6px 18px rgba(20, 40, 70, 0.06);

  &__bg {
    position: absolute;
    inset: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      filter: blur(26px) saturate(1.4);
      transform: scale(1.3);
      opacity: 0.22;
    }

    /* 白色水洗层：封面颜色只作为极淡的底色，正文用深色字，比深色遮罩清爽很多 */
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.86) 0%, rgba(255, 247, 244, 0.94) 100%);
    }
  }

  &__content {
    position: relative;
    display: flex;
    gap: 0.6rem;
    z-index: 1;
  }

  &__cover {
    width: 3rem;
    height: 4.3rem;
    border-radius: 0.4rem;
    object-fit: cover;
    flex-shrink: 0;
    background: #f2f4f7;
    box-shadow: 0 8px 18px rgba(120, 60, 30, 0.18);
  }

  &__meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    color: #1f2430;
  }

  &__title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.3;
    color: #1f2430;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  &__author {
    margin: 0.14rem 0 0.34rem;
    font-size: 0.62rem;
    color: #8a92a3;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.18rem;
  }

  &__tag {
    padding: 0.04rem 0.28rem;
    border-radius: 999px;
    background: #f2f4f8;
    font-size: 0.52rem;
    color: #5b6270;

    &--main {
      background: $brand-50;
      color: $brand-500;
      font-weight: 600;
    }

    /* 付费标记：金色，与"分类"红、"连载/话数"灰区分 */
    &--paid {
      background: #fff8e8;
      color: #b7791f;
      font-weight: 600;
    }
  }

  &__stat {
    margin: 0.36rem 0 0;
    display: flex;
    align-items: center;
    gap: 0.1rem;
    font-size: 0.56rem;
    color: #9aa2af;
  }

  &__dot {
    margin: 0 0.14rem;
  }
}

.intro-card {
  margin: 0.5rem 0.5rem 0;
  position: relative;
  z-index: 2;
  padding: 0.6rem 0.7rem;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 4px 14px rgba(20, 40, 70, 0.05);

  &__title {
    position: relative;
    margin: 0 0 0.28rem;
    padding-left: 0.42rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: #1f2430;

    /* 左侧主色竖条：让"标题-正文"的层级一眼可见 */
    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0.1rem;
      bottom: 0.1rem;
      width: 3px;
      border-radius: 2px;
      background: $brand-500;
    }
  }

  &__text {
    margin: 0;
    font-size: 0.63rem;
    line-height: 1.7;
    color: #5b6270;
    white-space: pre-wrap;

    &.is-collapsed {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      overflow: hidden;
    }
  }

  &__tags {
    margin: 0.28rem 0 0;
    font-size: 0.56rem;
    color: #9aa2af;
  }
}

.chapter-card {
  margin: 0.5rem 0.5rem 0;
  padding: 0.6rem 0.7rem 0.7rem;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 4px 14px rgba(20, 40, 70, 0.05);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.4rem;
  }

  &__title {
    position: relative;
    margin: 0;
    padding-left: 0.42rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: #1f2430;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0.1rem;
      bottom: 0.1rem;
      width: 3px;
      border-radius: 2px;
      background: $brand-500;
    }
  }

  &__sub {
    font-size: 0.56rem;
    color: #9aa2af;
  }
}

/* 目录改成单列行式：两三个字的话名不会被三列网格挤到换行/遮挡标签 */
.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 0.36rem;
}

.chapter-item {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.48rem 0.55rem;
  border: 1px solid #eef1f5;
  border-radius: 0.5rem;
  background: #fafbfc;
  text-align: left;
  transition: background 0.15s ease, border-color 0.15s ease;

  &__no {
    flex: none;
    min-width: 1.15rem;
    height: 1.15rem;
    padding: 0 0.16rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    background: #eef1f5;
    font-size: 0.55rem;
    font-weight: 600;
    color: #7a8290;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: 0.66rem;
    color: #2b3140;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__flag {
    flex: none;
    font-size: 0.52rem;
    color: #b6bcc6;

    &--paid {
      color: #c8912f;
      font-weight: 600;
    }

    /* 已购：绿色，读者能确认自己买过 */
    &--owned {
      color: #2f9e6b;
    }
  }

  &:active {
    opacity: 0.85;
  }

  &.is-read {
    background: #fff;
  }

  &.is-current {
    border-color: $brand-300;
    background: $brand-50;

    .chapter-item__no {
      background: $brand-500;
      color: #fff;
    }

    .chapter-item__title {
      color: $brand-500;
      font-weight: 600;
    }
  }
}

.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.6rem calc(0.4rem + env(safe-area-inset-bottom));
  background: #fff;
  border-top: 1px solid #f0f2f5;
  box-shadow: 0 -6px 18px rgba(20, 40, 70, 0.06);
  z-index: 20;

  &__fav {
    flex: none;
    width: 2.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.06rem;
    border: none;
    background: transparent;
    color: #6b7280;
    font-size: 0.5rem;
    padding: 0;

    &:active {
      opacity: 0.7;
    }
  }

  /* 主按钮：高度与收藏区对齐，圆角胶囊 + 主色渐变，配图标让"继续阅读"更明确 */
  &__read {
    flex: 1;
    height: 0.92rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.16rem;
    border: none;
    border-radius: 999px;
    background: $brand-gradient;
    color: #fff;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.02rem;
    box-shadow: 0 6px 14px rgba(238, 91, 63, 0.28);
    transition: transform 0.12s ease, opacity 0.12s ease;

    &:active {
      transform: translateY(1px);
      opacity: 0.92;
    }
  }
}
</style>
