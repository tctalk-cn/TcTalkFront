<template>
  <div class="subscriber">
    <div class="subscriber__header">
      <div class="subscriber__title">我的订阅</div>
      <div class="subscriber__sub">已订阅 {{ list.length }} 个专辑</div>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div v-if="loading && !list.length" class="subscriber__loading">
        <van-loading size="1.2rem" vertical>加载中…</van-loading>
      </div>

      <van-empty v-else-if="!list.length" image="search" description="还没有订阅任何专辑">
        <van-button type="primary" round size="small" @click="goDiscover">去发现好专辑</van-button>
      </van-empty>

      <div v-else class="subscriber__list">
        <div v-for="item in list" :key="item.id" class="sub-item" @click="goDetail(item)">
          <div class="sub-item__cover">
            <van-image :src="item.subscribedAlbumCoverUrl" fit="cover" width="100%" height="100%">
              <template #error>
                <div class="sub-item__cover-fallback"><van-icon name="music-o"/></div>
              </template>
            </van-image>
            <button class="sub-item__play" @click.stop="play(item)">
              <van-icon name="play" size="0.7rem"/>
            </button>
          </div>
          <div class="sub-item__info">
            <div class="sub-item__name">{{ item.subscribedAlbumName || '未命名专辑' }}</div>
            <div class="sub-item__meta">
              <van-icon name="clock-o"/>
              <span>订阅于 {{ formatDate(item.subscriptionDate || item.createTime) }}</span>
            </div>
            <div class="sub-item__actions">
              <van-button class="act act--play" round icon="play" @click.stop="play(item)">播放</van-button>
              <van-button class="act act--more" round icon="ellipsis" @click.stop="openActions(item)">更多</van-button>
            </div>
          </div>
        </div>
      </div>
    </van-pull-refresh>

    <van-action-sheet v-model:show="showActions" :actions="actions" cancel-text="取消" @select="onSelect"/>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {showConfirmDialog, showToast} from "vant";
import {
  useCancelAlbumSubscription,
  useListMemberAlbumSubscriptions,
} from "@/api/creation/album_subscription_api.ts";
import type {AlbumSubscription} from "@/models/album_subscription.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";

const router = useRouter();
const player = useAudioPlayerStore();

const list = ref<AlbumSubscription[]>([]);
const loading = ref(false);
const refreshing = ref(false);
const showActions = ref(false);
const current = ref<AlbumSubscription | null>(null);
const actions = [{name: "查看专辑"}, {name: "取消订阅", color: "#d9432c"}];

const formatDate = (value?: string) => {
  if (!value) return "—";
  return String(value).replace("T", " ").slice(0, 10);
};

const loadList = async () => {
  loading.value = true;
  try {
    const {data} = await useListMemberAlbumSubscriptions(1, 50);
    // 接口可能返回 CommonPage({list})，也可能直接返回数组
    const payload: any = data;
    list.value = Array.isArray(payload) ? payload : (payload?.list ?? []);
  } catch (e) {
    list.value = [];
    showToast("订阅列表加载失败");
  } finally {
    loading.value = false;
  }
};

const onRefresh = async () => {
  await loadList();
  refreshing.value = false;
};

const goDiscover = () => router.push({name: "discover"});

const goDetail = (item: AlbumSubscription) => {
  router.push({
    path: "/album/albumDetail",
    query: {albumId: item.subscribedAlbumId, albumCreatorMemberId: item.subscribedCreatorMemberId},
  });
};

const play = (item: AlbumSubscription) => {
  void player.playAlbum({
    albumId: String(item.subscribedAlbumId),
    creatorMemberId: item.subscribedCreatorMemberId ? String(item.subscribedCreatorMemberId) : undefined,
    title: item.subscribedAlbumName || "未知专辑",
    cover: item.subscribedAlbumCoverUrl || "",
  });
  showToast(`开始播放：${item.subscribedAlbumName || "未知专辑"}`);
};

const openActions = (item: AlbumSubscription) => {
  current.value = item;
  showActions.value = true;
};

const onSelect = async (action: { name: string }) => {
  showActions.value = false;
  const item = current.value;
  if (!item) return;
  if (action.name === "查看专辑") {
    goDetail(item);
    return;
  }
  try {
    await showConfirmDialog({
      title: "取消订阅",
      message: `确定取消订阅「${item.subscribedAlbumName || "该专辑"}」吗？`,
    });
  } catch {
    return;
  }
  try {
    await useCancelAlbumSubscription({
      subscribedAlbumId: String(item.subscribedAlbumId),
      subscribedCreatorMemberId: String(item.subscribedCreatorMemberId),
    });
    list.value = list.value.filter((it) => it.id !== item.id);
    showToast("已取消订阅");
  } catch (e) {
    showToast("取消订阅失败");
  }
};

onMounted(() => {
  void loadList();
});
</script>

<style lang="scss" scoped>
.subscriber {
  min-height: 100%;
  padding: 0.6rem 0.6rem 1rem;
  box-sizing: border-box;
  background: #f7f7f8;

  &__header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 0.2rem 0.5rem;
  }

  &__title {
    font-size: 1.1rem;
    font-weight: 700;
    color: #222;
  }

  &__sub {
    font-size: 0.7rem;
    color: #999;
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 3rem 0;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
}

.sub-item {
  display: flex;
  gap: 0.6rem;
  padding: 0.6rem;
  background: #fff;
  border-radius: 0.7rem;
  box-shadow: 0 0.1rem 0.3rem rgba(0, 0, 0, 0.05);

  &__cover {
    position: relative;
    width: 4.6rem;
    height: 4.6rem;
    border-radius: 0.5rem;
    overflow: hidden;
    flex-shrink: 0;
    background: #f0f0f0;
  }

  &__cover-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #ccc;
    font-size: 1.4rem;
  }

  &__play {
    position: absolute;
    right: 0.25rem;
    bottom: 0.25rem;
    width: 1.4rem;
    height: 1.4rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: linear-gradient(135deg, rgba(255, 138, 92, 0.95) 0%, rgba(238, 91, 63, 0.95) 100%);
    backdrop-filter: blur(2px);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0.15rem 0.35rem rgba(238, 91, 63, 0.35);
    transition: transform 0.15s ease;

    &:active {
      transform: scale(0.92);
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  &__name {
    font-size: 0.9rem;
    font-weight: 600;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    font-size: 0.68rem;
    color: #999;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.4rem;
  }
}

/**
 * 列表操作按钮：
 * 原来是两颗 mini、plain 的白底描边小按钮，主次不分、高度被压到约 24px，夹在封面右侧显得廉价。
 * 现在统一成「实心主色胶囊 + 透明描边胶囊」，尺寸对齐项目里专辑卡片的操作按钮
 * （height 1.75rem / font 0.75rem / radius 999），保证两颗并排时主次分明、视觉重量均衡。
 */
.act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 1.75rem;
  padding: 0 0.8rem;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1;
  border-radius: 999px;
  transition: transform 0.15s ease, opacity 0.15s ease, background 0.15s ease;

  /* 关掉 Vant 的 1px 伪元素描边，避免和自定义描边叠成双线 */
  &::after {
    content: none;
    border: 0;
  }

  :deep(.van-button__icon) {
    font-size: 0.8rem;
    margin-right: 0.2rem;
    line-height: 1;
  }

  &--play {
    border: 0;
    color: #fff;
    background: var(--primary, #ee5b3f);
    box-shadow: 0 0.15rem 0.35rem rgba(238, 91, 63, 0.24);

    &:active {
      transform: scale(0.97);
      opacity: 0.92;
      box-shadow: 0 0.08rem 0.2rem rgba(238, 91, 63, 0.2);
    }
  }

  /* 次操作：更多，透明底细描边，压低视觉重量 */
  &--more {
    border: 1px solid rgba(15, 18, 24, 0.12);
    color: #6b7076;
    background: transparent;

    &:active {
      transform: scale(0.97);
      background: rgba(15, 18, 24, 0.04);
    }
  }
}
</style>