<template>
  <div class="streamer-section">
    <Title title="人气主播" :showArrow="true"/>
    <div v-if="loading" class="streamer-loading">正在召集主播…</div>
    <van-empty v-else-if="!streamers.length" description="暂无主播" image-size="60"/>
    <div v-else class="streamer-scroll">
      <div
          v-for="item in streamers"
          :key="item.memberId"
          class="streamer-card"
          @click="openStreamer(item.memberId)"
      >
        <div class="streamer-card__avatar">
          <van-image round width="3.6rem" height="3.6rem" fit="cover" :src="item.coverUrl">
            <template #error>
              <div class="streamer-card__fallback">{{ item.nickname.slice(0, 1) }}</div>
            </template>
          </van-image>
          <span class="streamer-card__badge">{{ item.albumCount }} 部</span>
        </div>
        <span class="streamer-card__name">{{ item.nickname }}</span>
        <span class="streamer-card__meta">{{ formatViews(item.viewsCount) }} 播放</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {Pages} from "@/router/pages.ts";
import {useLoadStreamerProfile, useLoadStreamerSourceAlbums} from "@/api/creation/streamer_api.ts";
import {
  aggregateStreamers,
  fillStreamerAvatars,
  formatViews,
  StreamerSummary,
} from "@/utils/streamer.ts";

const router = useRouter();
const streamers = ref<StreamerSummary[]>([]);
const loading = ref(true);

const openStreamer = (memberId: string) => {
  router.push({name: Pages.streamerDetail, query: {memberId: memberId}});
};

onMounted(async () => {
  try {
    // 用最新一批专辑聚合出主播，再补上真实头像
    const {data} = await useLoadStreamerSourceAlbums(120);
    const list = aggregateStreamers(data || [], 10);
    if (list.length) {
      streamers.value = await fillStreamerAvatars(list, async (memberId) => {
        const {data: profile} = await useLoadStreamerProfile(memberId);
        return profile;
      });
    }
  } catch (e) {
    console.warn("load streamers failed", e);
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped lang="scss">
.streamer-section {
  padding: 0.4rem 0.2rem 0.6rem;
  background: #fff;
  border-radius: 0.8rem;

  .streamer-loading {
    padding: 1.2rem 0;
    text-align: center;
    font-size: 0.75rem;
    color: #999;
  }

  .streamer-scroll {
    display: flex;
    gap: 0.75rem;
    padding: 0.2rem 0.4rem 0.3rem;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .streamer-card {
    flex: 0 0 auto;
    width: 4rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    cursor: pointer;

    &__avatar {
      position: relative;
      width: 3.6rem;
      height: 3.6rem;
    }

    &__fallback {
      width: 3.6rem;
      height: 3.6rem;
      border-radius: 50%;
      background: linear-gradient(135deg, #4aa3f5, #1f6fd0);
      color: #fff;
      font-size: 1.2rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    &__badge {
      position: absolute;
      right: -0.1rem;
      bottom: -0.1rem;
      padding: 0.02rem 0.24rem;
      font-size: 0.55rem;
      color: #fff;
      background: #ff5a3c;
      border-radius: 0.5rem;
      line-height: 1.3;
      white-space: nowrap;
    }

    &__name {
      margin-top: 0.35rem;
      width: 4rem;
      font-size: 0.72rem;
      font-weight: 600;
      color: #333;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__meta {
      margin-top: 0.1rem;
      font-size: 0.6rem;
      color: #999;
    }
  }
}
</style>