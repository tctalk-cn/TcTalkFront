<template>
  <div class="hot-board">
    <div v-if="searchHot.length" class="hot-board__card">
      <button
          v-for="(item, index) in searchHot"
          :key="item.id || index"
          type="button"
          class="hot-row"
          @click="hotClick(item.keywords)"
      >
        <span class="hot-row__rank" :class="rankClass(index)">{{ index + 1 }}</span>
        <span class="hot-row__word">{{ item.keywords }}</span>
        <span class="hot-row__count" v-if="Number(item.searchCount) > 0">
          <van-icon name="fire-o"/>{{ formatCount(item.searchCount) }}
        </span>
        <van-icon name="arrow" class="hot-row__arrow"/>
      </button>
    </div>

    <div v-else-if="loaded" class="hot-empty">
      <van-icon name="fire-o"/>
      <p>暂时没有热搜内容</p>
    </div>

    <div v-else class="hot-loading">
      <van-loading size="0.9rem">加载中…</van-loading>
    </div>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import {SearchHotDetail} from "@/models/search_hot_detail.ts";
import {useSearchStore} from "@/stores/search_store.ts";
import {useRouter} from "vue-router";
import {Pages} from "@/router/pages.ts";

const {searchHotDetail} = useSearchStore();
const searchHot = ref<SearchHotDetail[]>([])
const loaded = ref(false);
onMounted(async () => {
  try {
    searchHot.value = (await searchHotDetail("", "")) || [];
  } catch {
    searchHot.value = [];
  } finally {
    loaded.value = true;
  }
});

const router = useRouter();
const hotClick = (keywords: string) => {
  if (keywords) router.push({name: Pages.hotSearch, query: {keyword: keywords}});
}

// 前三名用主题色区分，其余统一弱化
const rankClass = (index: number) => {
  if (index === 0) return 'is-top1';
  if (index === 1) return 'is-top2';
  if (index === 2) return 'is-top3';
  return '';
};

const formatCount = (count: number): string => {
  const value = Number(count) || 0;
  if (value >= 10000) return `${(value / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(value);
};
</script>

<style lang="scss" scoped>
.hot-board {
  /* 榜单卡片的底色/圆角由外层 section 提供，这里只负责行 */
  &__card {
    margin-top: -0.1rem;
  }
}

.hot-row {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  width: 100%;
  padding: 0.68rem 0.8rem;
  border: 0;
  border-bottom: 1px solid #f4f6f9;
  background: transparent;
  text-align: left;
  font-size: 0.78rem;
  color: #2f3a4b;

  &:last-child {
    border-bottom: none;
  }

  &:active {
    background: #fafbfd;
  }

  &__rank {
    flex: none;
    width: 1.1rem;
    text-align: center;
    font-size: 0.72rem;
    font-weight: 700;
    color: #c3cad6;
    font-variant-numeric: tabular-nums;

    &.is-top1,
    &.is-top2,
    &.is-top3 {
      color: #fff;
      line-height: 1.1rem;
      border-radius: 0.35rem;
    }

    &.is-top1 {
      background: linear-gradient(135deg, #ff8b4a 0%, #ff4d2d 100%);
    }

    &.is-top2 {
      background: linear-gradient(135deg, #ffb86b 0%, #ff8f2e 100%);
    }

    &.is-top3 {
      background: linear-gradient(135deg, #ffd08a 0%, #ffab42 100%);
    }
  }

  &__word {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__count {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.12rem;
    font-size: 0.64rem;
    color: #b6bfcc;

    .van-icon {
      font-size: 0.7rem;
      color: #ffb27a;
    }
  }

  &__arrow {
    flex: none;
    font-size: 0.66rem;
    color: #dfe4ec;
  }
}

.hot-empty,
.hot-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 1.4rem 0;
  font-size: 0.72rem;
  color: #9aa4b2;

  .van-icon {
    font-size: 1.3rem;
    color: #dfe4ec;
  }

  p {
    margin: 0;
  }
}

.hot-loading {
  background: transparent;
}
</style>