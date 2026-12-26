<template>
  <div class="my-likes">
    <HeaderTop go-back="true" head-title="获赞明细" go-back-fallback="/creative/center/myVideo"/>

    <!-- 汇总 -->
    <section class="likes-summary">
      <p class="likes-summary__label">累计获赞</p>
      <p class="likes-summary__value">{{ useNumberFormat(totalPraised) }}</p>
      <p class="likes-summary__tip">按单条作品的获赞数从高到低排序</p>
    </section>

    <van-list
        v-model:loading="loading"
        :finished="finished"
        :finished-text="hasMoreThanLoaded ? '仅展示获赞最高的作品' : '没有更多了'"
        :immediate-check="false"
        @load="load"
    >
      <div v-if="rows.length" class="likes-list">
        <article
            v-for="(item, index) in rows"
            :key="item.id"
            class="like-row"
            @click="goPlay(item)"
        >
          <span class="like-row__rank" :class="`is-top${index < 3 ? index + 1 : ''}`">{{ index + 1 }}</span>
          <div class="like-row__cover">
            <van-image :src="item.coverUrl" :alt="item.title" fit="cover"/>
          </div>
          <div class="like-row__main">
            <h3 class="like-row__title">{{ item.title || '未命名作品' }}</h3>
            <p class="like-row__meta">
              播放 {{ useNumberFormat(item.playCount || 0) }} · 评论 {{ item.commentCount || 0 }}
            </p>
          </div>
          <div class="like-row__praised">
            <b>{{ useNumberFormat(item.praisedCount || 0) }}</b>
            <span>获赞</span>
          </div>
        </article>
      </div>
      <van-empty v-else-if="!loading" description="还没有作品，发布后就能看到获赞情况啦"/>
    </van-list>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useProfileStore} from "@/stores/member_store.ts";
import {useMemberWorks} from "@/api/creation/video_api.ts";
import type {VideoData} from "@/models/video.ts";
import {useNumberFormat} from "@/utils/number.ts";

const router = useRouter();
const {memberInfo, getLikesCount} = storeToRefs(useProfileStore());

const PAGE_SIZE = 20;
const MAX_PAGES = 10;

const rows = ref<VideoData[]>([]);
const loading = ref(false);
const finished = ref(false);
const pageNum = ref(1);
const hasMoreThanLoaded = ref(false);
// van-list 在触发 @load 前会先把 loading 置为 true，所以这里用独立标记防止重复请求
const inFlight = ref(false);

const totalPraised = computed(() => Number(getLikesCount.value ?? 0));

const load = async () => {
  if (inFlight.value || finished.value) {
    return;
  }
  const memberId = String(memberInfo.value?.id ?? '');
  if (!memberId) {
    finished.value = true;
    loading.value = false;
    return;
  }
  inFlight.value = true;
  loading.value = true;
  try {
    // 后端一次返回一页，这里按页聚合并按获赞数排序，最多取 MAX_PAGES 页，避免一次拉全量
    const collected: VideoData[] = rows.value.slice();
    let page = pageNum.value;
    let hasNext = true;
    while (page <= MAX_PAGES && hasNext) {
      const res = await useMemberWorks(page, PAGE_SIZE, memberId);
      const list = res?.data?.list ?? [];
      collected.push(...list);
      hasNext = list.length >= PAGE_SIZE;
      page += 1;
    }
    pageNum.value = page;
    hasMoreThanLoaded.value = hasNext;
    rows.value = collected.sort((a, b) => (b.praisedCount || 0) - (a.praisedCount || 0));
    finished.value = true;
  } catch (e) {
    finished.value = true;
    showToast('加载失败，请稍后重试');
  } finally {
    loading.value = false;
    inFlight.value = false;
  }
};

const goPlay = (item: VideoData) => {
  // 与作品详情跳转口径一致：mediaType=0 视频走视频详情，其余（1-音频）走音频详情
  const path = Number(item.mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail'
  router.push({
    path,
    query: {
      albumId: String(item.albumId ?? ''),
      mediaId: String(item.id),
      creatorMemberId: String(item.creatorMemberId ?? memberInfo.value?.id ?? ''),
    },
  });
};

onMounted(load);
</script>

<style lang="scss" scoped>
.my-likes {
  min-height: 100vh;
  background: var(--body-bg, #f7f8fa);
  padding-bottom: 1rem;

  .likes-summary {
    margin: 0.6rem 0.5rem;
    padding: 0.9rem 0.8rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
    color: #fff;

    &__label {
      font-size: 0.68rem;
      opacity: 0.9;
    }

    &__value {
      margin: 0.15rem 0 0;
      font-size: 1.6rem;
      font-weight: 700;
      line-height: 1.2;
    }

    &__tip {
      margin-top: 0.2rem;
      font-size: 0.6rem;
      opacity: 0.85;
    }
  }

  .likes-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0 0.5rem;
  }

  .like-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem;
    border-radius: 0.7rem;
    background: #fff;
    box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);
    cursor: pointer;

    &:active {
      transform: scale(0.99);
    }

    &__rank {
      flex: none;
      width: 1.2rem;
      text-align: center;
      font-size: 0.75rem;
      font-weight: 700;
      color: #b3b7c7;

      &.is-top1 {
        color: #f5a623;
      }

      &.is-top2 {
        color: #ff8a3d;
      }

      &.is-top3 {
        color: #ffb81c;
      }
    }

    &__cover {
      flex: none;
      width: 3.6rem;
      height: 3.6rem;
      border-radius: 0.45rem;
      overflow: hidden;
      background: #f0f0f0;

      :deep(img) {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    &__main {
      flex: 1;
      min-width: 0;
    }

    &__title {
      margin: 0;
      font-size: 0.8rem;
      font-weight: 600;
      color: #242424;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__meta {
      margin-top: 0.25rem;
      font-size: 0.62rem;
      color: #969799;
    }

    &__praised {
      flex: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 2.6rem;

      b {
        font-size: 0.9rem;
        font-weight: 700;
        color: #ee5b3f;
      }

      span {
        font-size: 0.55rem;
        color: #b3b7c7;
      }
    }
  }
}
</style>