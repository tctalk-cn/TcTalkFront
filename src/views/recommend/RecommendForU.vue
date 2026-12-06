<template>
  <div class="guess-you-like-container">
    <Title :title="category ? `${category}推荐` : '猜你喜欢'"/>
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="已经到底啦，去听听别的吧"
          @load="loadRecommendAlbumData('load')"
      >
        <div v-for="(item, index) in filteredAlbums" :key="item.id"
             v-exposure="{album: item, position: index + 1}" class="feed-item">
          <router-link class="guess-content"
                       :to='{path: "/album/albumDetail", query: {albumId: item.id,albumCreatorMemberId:item.creatorMemberId}}'
                       @click="reportClick(item, index + 1)">
            <div class="guess-image-container">
              <van-image :src="item.coverUrl" :alt="item.name"/>
              <button class="feed-play" @click.prevent.stop="play(item, index + 1)" :aria-label="`播放 ${item.name}`">
                <van-icon name="play" size="0.8rem"/>
              </button>
            </div>
            <div class="guess-album-info-wrapper">
              <p class="feed-title">{{ item.name }}</p>
              <p class="guess-category-wrapper">{{ item.categoryLevel1Name || category || item.feeType || '有声节目' }}</p>
              <div class="count-info">
                <span class="icon-play"/>
                <span class="play-count">{{ formatCount(item.viewsCount || 0) }}</span>
                <span v-if="item.commentCount != null" class="icon-barrage"/>
                <span v-if="item.commentCount != null" class="barrage-count">{{ formatCount(item.commentCount) }} 评论</span>
              </div>
              <div class="guess-owner-wrapper">
                <span class="guess-icon-up"/>
                <span class="owner">{{ item.creatorNickname || 'TcTalk 主播' }}</span>
              </div>
            </div>
          </router-link>
          <button class="feed-more" @click="openMore(item)">···</button>
          <van-divider/>
        </div>
        <div v-if="!loading && !filteredAlbums.length" class="section-empty">
          <van-icon name="audio" size="1.4rem"/>
          <span>暂无推荐内容，下拉刷新试试</span>
        </div>
      </van-list>
    </van-pull-refresh>

    <van-action-sheet v-model:show="showMore" :actions="moreActions" @select="onMoreSelect" cancel-text="取消"/>
  </div>
</template>
<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {useRecommendStore} from "@/stores/recommend_store.ts";
import {useChannelStore} from "@/stores/channel_store.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {useGuessYouLikeChildrenRecommendAlbums} from "@/api/recommend/recommend_api.ts";
import {computed, onMounted, ref, watch} from "vue";
import {storeToRefs} from "pinia";
import type {Album} from "@/models/album.ts";
import {observeExposure, trackClick} from "@/utils/behavior_tracking.ts";

const props = defineProps<{ category?: string; albums?: Album[] }>();
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const showMore = ref(false);
const searchParam = {pageNum: 0, pageSize: 6};
const moreActions = [{name: '不感兴趣'}, {name: '加入稍后听'}];
const hiddenIds = ref<string[]>([]);
const currentAlbum = ref<Album | null>(null);

const {guessYouLikeRecommendAlbums} = useRecommendStore();
const {realChannels} = storeToRefs(useChannelStore());
const player = useAudioPlayerStore();
const albums = ref<Album[]>([]);

// 首页快捷入口的分类名 -> 后台频道名，用于按频道分页拉取
const CATEGORY_CHANNEL_MAP: Record<string, string> = {
  '有声小说': '小说',
  '经典文学': '小说',
  '儿童故事': '儿童',
  '知识科普': '科技人文',
  '相声评书': '相声评书',
  '人文历史': '历史',
};

const channelId = computed(() => {
  const channelName = props.category ? CATEGORY_CHANNEL_MAP[props.category] : '';
  if (!channelName) return '';
  const matched = realChannels.value.find((c: any) => c.name === channelName);
  return matched ? String(matched.id) : '';
});

// 后端召回接口返回的是 EsAlbumResp（albumId/albumTitle），这里统一成 Album（id/name）结构
const normalizedAlbums = computed<Album[]>(() =>
  albums.value.map((raw: any) => ({
    ...raw,
    id: raw.id ?? raw.albumId,
    name: raw.name ?? raw.albumTitle,
  }))
);

const filteredAlbums = computed(() => normalizedAlbums.value.filter((item) =>
  !hiddenIds.value.includes(item.id) &&
  (!props.category || !!channelId.value || item.categoryLevel1Name === props.category || item.channelName === props.category)
));

const formatCount = (count: number) => count >= 10000 ? `${(count / 10000).toFixed(1)}万` : String(count);

const loadRecommendAlbumData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.pageNum = 1;
  } else {
    searchParam.pageNum++;
  }
  try {
    let list: Album[] = [];
    if (props.category && channelId.value) {
      // 分类页：按频道分页取数据，保证有足够条数
      const {data} = await useGuessYouLikeChildrenRecommendAlbums(
        channelId.value, searchParam.pageNum, searchParam.pageSize, 1, 0, 0, 0, 0, 0, 0);
      list = data.list || [];
    } else {
      list = (await guessYouLikeRecommendAlbums(searchParam.pageNum, searchParam.pageSize)) || [];
    }
    if (type === 'refresh') {
      albums.value = list;
      finished.value = list.length === 0;
    } else if (list.length > 0) {
      albums.value = albums.value.concat(list);
    } else {
      searchParam.pageNum--;
      finished.value = true;
    }
  } catch (e) {
    finished.value = true;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
};

watch(() => props.albums, (list) => {
  if (props.category || !list) return;
  albums.value = list;
  finished.value = list.length < searchParam.pageSize;
}, {immediate: true});

// 分类页：等频道数据就绪后按频道拉取分页列表
watch([() => props.category, channelId], ([category, cid], [oldCategory]) => {
  if (!category || !cid) return;
  if (category === oldCategory && searchParam.pageNum > 0) return;
  searchParam.pageNum = 0;
  albums.value = [];
  finished.value = false;
  hiddenIds.value = [];
  loadRecommendAlbumData('refresh');
}, {immediate: true});

onMounted(async () => {
  if (!props.albums && !props.category) await loadRecommendAlbumData('refresh');
});

const onRefresh = () => {
  finished.value = false;
  hiddenIds.value = [];
  refreshing.value = true;
  loadRecommendAlbumData('refresh');
};

const albumIdOf = (album: any) => String(album?.id || album?.albumId || '');
const exposureStops = new WeakMap<HTMLElement, () => void>();
const vExposure = {
  mounted(el: HTMLElement, binding: any) {
    const album = binding.value.album;
    const stop = observeExposure(
        el,
        albumIdOf(album),
        "home",
        binding.value.position || 1,
        undefined,
        album?.creatorMemberId,
    );
    exposureStops.set(el, stop);
  },
  unmounted(el: HTMLElement) {
    exposureStops.get(el)?.();
    exposureStops.delete(el);
  },
};
const reportClick = (album: Album, position: number) => trackClick({
  event: "MEMBER_CLICK_EVENT",
  albumId: albumIdOf(album),
  creatorMemberId: album.creatorMemberId,
  scene: "home",
  position,
});

const play = (item: Album, position = 1) => {
  reportClick(item, position);
  player.setPlaylist(normalizedAlbums.value.map(a => ({
    id: a.id,
    title: a.name,
    cover: a.coverUrl,
    creator: a.creatorNickname,
  })));
  player.playAlbum({
    albumId: item.id,
    creatorMemberId: item.creatorMemberId,
    title: item.name,
    cover: item.coverUrl,
    creator: item.creatorNickname,
  });
};

const openMore = (item: Album) => {
  currentAlbum.value = item;
  showMore.value = true;
};
const onMoreSelect = (action: { name: string }) => {
  showMore.value = false;
  if (action.name === '不感兴趣' && currentAlbum.value) {
    hiddenIds.value = [...hiddenIds.value, currentAlbum.value.id];
  } else if (action.name === '加入稍后听' && currentAlbum.value) {
    player.setPlaylist([...player.playlist, {
      id: currentAlbum.value.id,
      title: currentAlbum.value.name,
      cover: currentAlbum.value.coverUrl,
      creator: currentAlbum.value.creatorNickname,
    }]);
  }
};
</script>

<style lang="scss" scoped>
.guess-you-like-container {
  background-color: #fff;
  border-radius: 0.8rem;
  overflow: hidden;

  .feed-item {
    position: relative;
  }

  .guess-content {
    display: flex;
    align-items: center;
    padding: 0.4rem 0.5rem;
    gap: 0.6rem;
  }

  .guess-image-container {
    position: relative;
    width: 5rem;
    height: 5rem;
    border-radius: 0.6rem;
    overflow: hidden;
    background-color: #e7e7e7;
    flex-shrink: 0;

    img {
      filter: saturate(1) contrast(1);
    }
  }

  .feed-play {
    position: absolute;
    right: 0.25rem;
    bottom: 0.25rem;
    width: 1.4rem;
    height: 1.4rem;
    border: 0;
    border-radius: 50%;
    background: rgba(79, 79, 74, 0.86);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .guess-album-info-wrapper {
    flex: 1;
    min-width: 0;

    p {
      margin: 0;
      line-height: 1.45;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .feed-title {
      font-size: 0.9rem;
      font-weight: 600;
      color: #212121;
    }

    .guess-category-wrapper {
      font-size: 0.75rem;
      color: #999;
    }

    .count-info {
      margin-top: 0.15rem;
      color: #999;
      font-size: 0;
      display: flex;
      align-items: center;
      white-space: nowrap;

      .icon-play {
        width: 0.8rem;
        height: 0.7rem;
        background-size: 100% 100%;
        background-image: url("@/assets/images/ico-play.png");
      }

      .icon-barrage {
        width: 0.8rem;
        height: 0.7rem;
        margin-left: 0.5rem;
        background-size: 100% 100%;
        background-image: url("@/assets/images/ico-danmu.png");
      }

      .play-count, .barrage-count {
        margin-left: 0.2rem;
        font-size: 0.68rem;
        white-space: nowrap;
      }
    }

    .guess-owner-wrapper {
      display: flex;
      align-items: center;
      margin-top: 0.15rem;

      .guess-icon-up {
        width: 0.75rem;
        height: 0.75rem;
        background-image: url("@/assets/images/ico-up.png");
        background-size: 100% 100%;
      }

      .owner {
        font-size: 0.72rem;
        color: #999;
        margin-left: 0.3rem;
      }
    }
  }

  .feed-more {
    position: absolute;
    right: 0.6rem;
    top: 0.4rem;
    border: 0;
    background: transparent;
    color: #999;
    font-size: 1rem;
  }

  .section-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    height: 6rem;
    color: #999;
    font-size: 0.8rem;
  }
}

.van-divider {
  margin: 0 0.5rem;
}
</style>
