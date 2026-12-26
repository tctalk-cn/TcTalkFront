<!--
  我的已购漫画：按书聚合展示"买过话"的作品
  与书架同一套卡片样式，但数据来自 /comic/purchased，只为已购服务
-->
<template>
  <div class="purchased">
    <HeaderTop go-back="true" head-title="我的已购" go-back-fallback="/comic"/>

    <div class="purchased__body">
      <van-loading v-if="loading && !books.length" class="purchased__loading" size="24"/>
      <van-empty v-else-if="!books.length" description="还没有购买过付费话">
        <van-button round type="primary" size="small" @click="router.replace({name: 'comicStore'})">
          去书架逛逛
        </van-button>
      </van-empty>

      <div v-else class="book-grid">
        <div v-for="book in books" :key="book.id" class="book-card" @click="openDetail(book)">
          <div class="book-card__cover">
            <img :src="book.coverUrl" :alt="book.title" loading="lazy"/>
            <span class="book-card__badge book-card__badge--paid">已购</span>
          </div>
          <p class="book-card__title">{{ book.title }}</p>
          <p class="book-card__meta">{{ book.author }} · {{ book.chapterCount }}话</p>
        </div>
      </div>

      <p v-if="books.length && !hasMore" class="list-end">共 {{ total }} 本</p>
      <button v-if="hasMore" type="button" class="load-more" @click="loadMore">
        {{ loading ? '加载中…' : '加载更多' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {fetchComicPurchased, type ComicBook} from "@/api/creation/comic_api.ts";

const router = useRouter();
const PAGE_SIZE = 12;

const books = ref<ComicBook[]>([]);
const loading = ref(false);
const pageNum = ref(1);
const total = ref(0);

/** 已购书目通常很少，仍保留分页，避免重度读者买了几十本时一次拉全 */
const hasMore = computed(() => books.value.length < total.value);

onMounted(() => load(true));

async function load(reset = false) {
  if (loading.value) {
    return;
  }
  loading.value = true;
  try {
    if (reset) {
      pageNum.value = 1;
    }
    const res = await fetchComicPurchased(pageNum.value, PAGE_SIZE);
    const page = res?.data;
    books.value = reset ? (page?.list || []) : [...books.value, ...(page?.list || [])];
    total.value = Number(page?.total || 0);
  } catch (e) {
    // 已购页无数据也要可用，失败时保持空态即可
    console.warn('已购漫画加载失败', e);
  } finally {
    loading.value = false;
  }
}

function loadMore() {
  pageNum.value += 1;
  load(false);
}

function openDetail(book: ComicBook) {
  router.push({name: 'comicDetail', params: {bookId: String(book.id)}});
}
</script>

<style lang="scss" scoped>
.purchased {
  min-height: 100vh;
  background: #f6f7f9;

  &__body {
    padding: 0.5rem 0.55rem 1.4rem;
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 3rem 0;
  }
}

.book-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
}

.book-card {
  background: #fff;
  border-radius: 0.5rem;
  overflow: hidden;

  &__cover {
    position: relative;
    aspect-ratio: 2 / 3;
    background: #eceff3;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__badge {
    position: absolute;
    right: 0.24rem;
    top: 0.24rem;
    padding: 0.02rem 0.22rem;
    border-radius: 999px;
    font-size: 0.48rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.45);

    &--paid {
      color: #3a2708;
      background: linear-gradient(135deg, #ffe1ab, #f4b45f);
      font-weight: 600;
    }
  }

  &__title {
    margin: 0.3rem 0.35rem 0;
    font-size: 0.68rem;
    font-weight: 600;
    color: #1f2430;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0.1rem 0.35rem 0.35rem;
    font-size: 0.56rem;
    color: #9aa2af;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.load-more {
  width: 100%;
  margin-top: 0.6rem;
  padding: 0.3rem 0;
  border: none;
  border-radius: 999px;
  background: #fff;
  color: #5b6270;
  font-size: 0.64rem;
}

.list-end {
  margin: 0.7rem 0 0;
  text-align: center;
  font-size: 0.56rem;
  color: #b6bcc6;
}
</style>
