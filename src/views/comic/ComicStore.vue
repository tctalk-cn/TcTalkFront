<template>
  <div class="comic-store">
    <!-- 多入口页（我的 / 限时福利 / 首页活动位等）：返回回真实来源，深链直开才回「我的」 -->
    <HeaderTop go-back="true" head-title="漫画" go-back-fallback="/member"/>

    <!-- 搜索：书架的书不多，搜索直接打书名/作者/标签 -->
    <section class="comic-store__search">
      <van-search
          v-model="keyword"
          shape="round"
          background="transparent"
          placeholder="搜索书名、作者或标签"
          @search="onSearch"
          @clear="onSearch"
      />
    </section>

    <!-- 我的已购：按书聚合买过的话，和书架同级入口 -->
    <div class="quick-entry">
      <button type="button" class="quick-entry__item" @click="router.push({name: 'comicPurchased'})">
        <van-icon name="gold-coin-o" size="16"/>
        <span>我的已购</span>
        <van-icon name="arrow" size="12"/>
      </button>
    </div>

    <div class="comic-store__body">
      <!-- 继续阅读：只有存在阅读进度时才出现，直接跳到上次那一话 -->
      <section v-if="resumeBook" class="resume-card" @click="openReader(resumeBook)">
        <img class="resume-card__cover" :src="resumeBook.coverUrl" :alt="resumeBook.title"/>
        <div class="resume-card__info">
          <p class="resume-card__tip">继续阅读</p>
          <p class="resume-card__title">{{ resumeBook.title }}</p>
          <p class="resume-card__meta">读到 {{ chapterLabel(resumeBook.lastChapterNo) }} · {{ resumeBook.author }}</p>
        </div>
        <span class="resume-card__btn">接着看</span>
      </section>

      <!-- 分类 -->
      <div class="category-bar">
        <button
            v-for="item in categoryList"
            :key="item"
            type="button"
            class="category-bar__item"
            :class="{'is-active': item === activeCategory}"
            @click="switchCategory(item)"
        >{{ item }}</button>
      </div>

      <!-- 书架 -->
      <van-loading v-if="loading && !books.length" class="comic-store__loading" size="24"/>
      <van-empty v-else-if="!books.length" description="这个书架还空着，换个关键词试试"/>

      <div v-else class="book-grid">
        <div v-for="book in books" :key="book.id" class="book-card" @click="openDetail(book)">
          <div class="book-card__cover">
            <img :src="book.coverUrl" :alt="book.title" loading="lazy"/>
            <span v-if="book.status === 2" class="book-card__badge">完结</span>
            <span v-else class="book-card__badge book-card__badge--serial">连载中</span>
            <!-- 收藏按钮：stop 掉冒泡，避免点收藏就进了详情 -->
            <button type="button" class="book-card__fav" @click.stop="onToggleFavorite(book)">
              <van-icon :name="book.favorited ? 'star' : 'star-o'" size="16"
                        :color="book.favorited ? '#ffb400' : '#ffffff'"/>
            </button>
          </div>
          <p class="book-card__title">{{ book.title }}</p>
          <p class="book-card__meta">{{ book.author }} · {{ book.chapterCount }}话</p>
        </div>
      </div>

      <button v-if="hasMore && books.length" type="button" class="load-more" @click="loadMore">
        {{ loading ? '加载中…' : '加载更多' }}
      </button>
      <p v-else-if="books.length" class="list-end">已经到底啦 · 共 {{ total }} 本</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  fetchComicCategories,
  fetchComicList,
  toggleComicFavorite,
  type ComicBook,
} from "@/api/creation/comic_api.ts";

const router = useRouter();

const PAGE_SIZE = 12;

const keyword = ref('');
const activeCategory = ref('全部');
const books = ref<ComicBook[]>([]);
const categories = ref<string[]>([]);
const loading = ref(false);
const pageNum = ref(1);
const total = ref(0);

/** 分类 chips：后端返回的分类去重后前面补一个"全部" */
const categoryList = computed(() => ['全部', ...categories.value]);

/** 是否还有下一页 */
const hasMore = computed(() => books.value.length < total.value);

/** 续读卡取书架里第一本有进度的书，不额外发请求 */
const resumeBook = computed(() => books.value.find(item => item.hasProgress && item.lastChapterId) || null);

onMounted(async () => {
  await Promise.all([loadCategories(), reload()]);
});

async function loadCategories() {
  try {
    const res = await fetchComicCategories();
    categories.value = res?.data ?? [];
  } catch (e) {
    // 分类拿不到不影响书架，用"全部"兜底即可
    categories.value = [];
  }
}

/** 首屏/切换条件时重查，重置分页 */
async function reload() {
  pageNum.value = 1;
  books.value = [];
  await loadPage(1);
}

/** 拉一页并追加 */
async function loadPage(page: number) {
  if (loading.value) {
    return;
  }
  loading.value = true;
  try {
    const res = await fetchComicList({
      category: activeCategory.value === '全部' ? '' : activeCategory.value,
      keyword: keyword.value.trim(),
      pageNum: page,
      pageSize: PAGE_SIZE,
    });
    const data = res?.data;
    const list = data?.list ?? [];
    books.value = page === 1 ? list : [...books.value, ...list];
    total.value = Number(data?.total ?? 0);
    pageNum.value = page;
  } catch (e) {
    showToast('书架加载失败，请稍后再试');
  } finally {
    loading.value = false;
  }
}

function loadMore() {
  if (!hasMore.value) {
    return;
  }
  loadPage(pageNum.value + 1);
}

function onSearch() {
  reload();
}

function switchCategory(item: string) {
  if (activeCategory.value === item) {
    return;
  }
  activeCategory.value = item;
  reload();
}

function openDetail(book: ComicBook) {
  router.push({name: 'comicDetail', params: {bookId: String(book.id)}});
}

function openReader(book: ComicBook) {
  router.push({
    name: 'comicReader',
    params: {bookId: String(book.id), chapterId: String(book.lastChapterId || '')},
  });
}

/** 收藏/取消收藏：先本地翻转给即时反馈，失败再回滚 */
async function onToggleFavorite(book: ComicBook) {
  const next = !book.favorited;
  book.favorited = next;
  try {
    await toggleComicFavorite(book.id, next);
    showToast(next ? '已加入书架收藏' : '已取消收藏');
  } catch (e: any) {
    book.favorited = !next;
    showToast(e?.message || '操作失败，请先登录');
  }
}

/** 话数展示兜底：后端偶尔给 null 时不至于露出 "undefined" */
function chapterLabel(no?: number) {
  return no ? `第${no}话` : '第1话';
}
</script>

<style lang="scss" scoped>
.comic-store {
  min-height: 100vh;
  background: #f6f7f9;
  padding-bottom: 1.2rem;

  &__search {
    background: #f6f7f9;
    position: sticky;
    top: $header-height;
    z-index: 5;
  }

  &__body {
    padding: 0 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 1.6rem 0;
  }
}

.resume-card {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem;
  border-radius: 0.6rem;
  background: $brand-gradient-soft;
  border: 1px solid $brand-100;
  box-shadow: 0 4px 14px rgba(20, 40, 70, 0.06);

  &__cover {
    width: 2.1rem;
    height: 3.15rem;
    border-radius: 0.25rem;
    object-fit: cover;
    flex-shrink: 0;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__tip {
    margin: 0;
    font-size: 0.55rem;
    color: $brand-500;
    letter-spacing: 0.05em;
  }

  &__title {
    margin: 0.05rem 0 0.1rem;
    font-size: 0.82rem;
    font-weight: 600;
    color: #1f2430;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0;
    font-size: 0.6rem;
    color: #8b93a1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__btn {
    flex-shrink: 0;
    padding: 0.16rem 0.42rem;
    border-radius: 999px;
    background: $brand-gradient;
    color: #fff;
    font-size: 0.62rem;
  }
}

.category-bar {
  display: flex;
  gap: 0.3rem;
  overflow-x: auto;
  padding: 0.1rem 0;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex-shrink: 0;
    padding: 0.16rem 0.45rem;
    border: none;
    border-radius: 999px;
    background: #fff;
    color: #5b6270;
    font-size: 0.62rem;
    line-height: 1.4;
    box-shadow: 0 1px 4px rgba(20, 40, 70, 0.05);

    &.is-active {
      background: $brand-500;
      color: #fff;
      box-shadow: 0 2px 8px rgba(238, 91, 63, 0.28);
    }
  }
}

.book-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
  margin-top: 0.15rem;
}

/* 快捷入口：浅色卡片条，和书架卡片同一视觉语言，不抢封面的注意力 */
.quick-entry {
  display: flex;
  gap: 0.4rem;
  padding: 0 0.55rem 0.15rem;

  &__item {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.42rem 0.5rem;
    border: none;
    border-radius: 0.5rem;
    background: #fff;
    color: #3d444f;
    font-size: 0.62rem;
    box-shadow: 0 1px 4px rgba(31, 36, 48, 0.05);

    .van-icon:first-child {
      color: #c8912f;
    }

    .van-icon:last-child {
      margin-left: auto;
      color: #c2c7cf;
    }
  }
}

.book-card {
  display: flex;
  flex-direction: column;

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 2 / 3;
    border-radius: 0.4rem;
    overflow: hidden;
    background: #e9ecf1;
    box-shadow: 0 4px 12px rgba(20, 40, 70, 0.1);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__badge {
    position: absolute;
    left: 0.25rem;
    top: 0.25rem;
    padding: 0.04rem 0.22rem;
    border-radius: 999px;
    background: rgba(20, 24, 32, 0.55);
    color: #fff;
    font-size: 0.5rem;

    &--serial {
      background: rgba(238, 91, 63, 0.85);
    }
  }

  &__fav {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    width: 1.05rem;
    height: 1.05rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: rgba(20, 24, 32, 0.42);
    backdrop-filter: blur(4px);
    padding: 0;
  }

  &__title {
    margin: 0.28rem 0 0.06rem;
    font-size: 0.72rem;
    font-weight: 600;
    color: #1f2430;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0;
    font-size: 0.56rem;
    color: #8b93a1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.load-more {
  margin: 0.7rem auto 0;
  padding: 0.24rem 0.9rem;
  border: 1px solid #e3e7ee;
  border-radius: 999px;
  background: #fff;
  color: #5b6270;
  font-size: 0.64rem;
}

.list-end {
  margin: 0.7rem 0 0;
  text-align: center;
  font-size: 0.56rem;
  color: #a7aeb9;
}
</style>
