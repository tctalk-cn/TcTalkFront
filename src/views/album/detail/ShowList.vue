<template>
  <div class="show-list-container">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="show-list-header">
        <div class="show-list-header__left">
          <span class="show-list-header__title">节目列表</span>
          <span class="show-list-header__count">共 {{ totalCount }} 集</span>
        </div>
        <button type="button" class="show-list-header__sort" @click="toggleSortOrder">
          <van-icon :name="isAscending ? 'ascending' : 'descending'"/>
          <span>{{ isAscending ? '正序' : '倒序' }}</span>
        </button>
      </div>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadMediaData('load')"
      >
        <div v-for="(item, index) in visibleList"
             :key="item.id"
             class="show-list-item"
             :title="item.name">
          <Show
              :title="item.title"
              :description="item.description"
              :cover-url="item.coverUrl"
              show-comment-count
              :comment-count="item.commentCount"
              :play-count="item.playCount"
              showPlayCount
              :media-type="item.mediaType"
              :pay-auth-type="item.payAuthType"
              :create-time="item.createTime"
              :duration-in-ms="item.durationInMs"
              :pin2-top="item.position===1"
              readonly
              layout="list"
              :index="index"
              :active="String(item.id) === currentMediaId"
              :playing="String(item.id) === currentMediaId && isReallyPlaying"
              :status-badge="badgeOf(item)"
              status-badge-cls="chip--last"
              :on-play="() => {router.push({path: item.mediaType === 0 ? '/sound/soundDetail' : '/sound/audioDetail',query:{albumId:route.query.albumId as string,mediaId:item.id,creatorMemberId:item.creatorMemberId}})}"
          />
        </div>
        <p v-if="finished && !visibleList.length" class="show-list-empty">
          本专辑还没有节目，作者发布音频后会出现在这里
        </p>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";
import {useAlbumStore} from "@/stores/album_store.js";
import {useRoute, useRouter} from "vue-router";
import Show from "@/components/common/Show.vue";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {onMounted} from "vue";

const {listMediaByAlbum} = useAlbumStore();
// 播放器里的当前曲目：用来把这一行点亮成「播放中」
const audioPlayer = useAudioPlayerStore();
const currentMediaId = computed(() => String(audioPlayer.track?.mediaId ?? ''));
/** 当前曲目还在播（暂停时整行仍然高亮，只是波形换成暂停图标） */
const isReallyPlaying = computed(() => audioPlayer.playing);

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const route = useRoute();
const router = useRouter();
// 防止并发标志
const loadingInProgress = ref(false);

// 接口里的收听历史（可能比播放器落后一拍）
const historyMediaId = ref('');
onMounted(async () => {
  try {
    const history = await useAlbumStore().lastListenHistory(route.query.albumId as string);
    historyMediaId.value = history?.mediaId ? String(history.mediaId) : '';
  } catch (e) {
    // 历史取不到就不提示，不影响列表
    historyMediaId.value = '';
  }
});

/** 上次听到：播放器里有本专辑的曲子就以它为准，避免"高亮在 B、chip 还挂在 A" */
const lastMediaId = computed(() => {
  const track = audioPlayer.track;
  if (track?.mediaId && String(track.albumId || '') === String(route.query.albumId || '')) {
    return String(track.mediaId);
  }
  return historyMediaId.value;
});

/** 行内状态角标：只标「上次听到」，正在播的那一行由 active 高亮自己说明，不重复打标 */
const badgeOf = (item: any) => {
  if (String(item.id) === currentMediaId.value) return '';
  return String(item.id) === lastMediaId.value ? '上次听到' : '';
};

const searchParam = {
  albumId: route.query.albumId as string,
  beginMediaId: "0",
  pageSize: 6,
};

/** 后端 media_type：0=视频，1=音频。本页只要音频 */
const MEDIA_TYPE_AUDIO = 1;

// 媒体数据列表
const mediaList = ref([]);
// 总数量
const totalCount = ref(0);
// 排序状态
const isAscending = ref(false);
// 加载专辑数据
const loadMediaData = async (type = 'refresh') => {
  // 如果有请求正在进行中，直接返回
  if (loadingInProgress.value) {
    return;
  }
  // 开始加载
  loadingInProgress.value = true;
  if (type === 'refresh') {
    // 刷新时重置所有数据和状态
    mediaList.value = [];
    searchParam.beginMediaId = "0";
    totalCount.value = 0;
    finished.value = false;
    loading.value = false;
  }

  try {
    // 后端按媒体类型过滤：节目 Tab 只要音频（media_type=1），视频统一放到「视频」Tab。
    // 交给后端过滤而不是取全部再前端筛，是为了「共 N 集」和翻页都算得准。
    const medias = await listMediaByAlbum(route.query.albumId as string, searchParam.beginMediaId, searchParam.pageSize, MEDIA_TYPE_AUDIO);
    const list = medias?.list || [];
    if (list.length > 0) {
      if (type === 'refresh') {
        mediaList.value = list; // 刷新时替换数据
      } else {
        const merged = new Map();
        [...mediaList.value, ...list].forEach((m: any) => merged.set(m.id, m));
        mediaList.value = [...merged.values()];
      }

      // 后端按 id 倒序 + id < beginMediaId 分页，下一页起点必须取本页最小 id
      searchParam.beginMediaId = String(Math.min(...list.map((m: any) => m.id)));

      // 仅在首次加载或数据变化时更新 `totalCount`
      if (type === 'refresh' || totalCount.value === 0) {
        totalCount.value = medias?.total || list.length;
      }
    }
    // 判断是否没有更多数据了
    finished.value = list.length < searchParam.pageSize;
  } catch (err) {
    console.error("加载媒体失败：", err);
  } finally {
    // 完成加载操作
    loading.value = false;
    refreshing.value = false;
    loadingInProgress.value = false;
  }
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadMediaData();
}

// 切换排序时重新计算排序列表
const toggleSortOrder = () => {
  isAscending.value = !isAscending.value;
};

const sortedList = computed(() => {
  return mediaList.value.slice().sort((a, b) => {
    if (a.position !== b.position) {
      return b.position - a.position;
    }
    return isAscending.value ? a.id - b.id : b.id - a.id;
  });
});

// 后端已按 media_type=1 过滤，这里只负责排序展示
const visibleList = computed(() => sortedList.value);
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px；列表卡本体在 Show.vue，这里只做页头与间距 */
.show-list-container {
  padding: 0 0 24px;
}

.show-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 12px 12px;

  &__left {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  &__title {
    font-size: 15px;
    font-weight: 700;
    color: #1f2329;
  }

  &__count {
    font-size: 12px;
    color: #9aa0aa;
  }

  &__sort {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    padding: 0 12px;
    border: 1px solid #eceef2;
    border-radius: 999px;
    background: #fff;
    font-size: 12px;
    color: #4e5461;
    cursor: pointer;
    box-shadow: 0 1px 4px rgba(17, 35, 60, 0.05);
    -webkit-tap-highlight-color: transparent;

    .van-icon {
      font-size: 13px;
      color: #ee5b3f;
    }

    &:active {
      background: #f7f8fa;
    }
  }
}

.show-list-empty {
  margin: 8px 12px;
  padding: 28px 16px;
  border-radius: 14px;
  border: 1px dashed #e6e8ec;
  background: #fff;
  text-align: center;
  font-size: 13px;
  line-height: 1.7;
  color: #9aa0aa;
}
</style>
