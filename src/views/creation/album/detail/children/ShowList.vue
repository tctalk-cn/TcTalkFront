<template>
  <div class="show-list-container">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="media-list-header">
        <p>共 {{ totalCount }} 个节目</p>
        <div class="sort-toggle" @click="toggleSortOrder">
          <van-icon
              :name="isAscending ? 'ascending' : 'descending'"
              size="14"
          />
          <span>{{ isAscending ? '正序' : '倒序' }}</span>
        </div>
      </div>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadMediaData('load')"
      >
        <div v-for="(item) in sortedList"
             :key="item.id"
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
              :create-time="item.createTime"
              :duration-in-ms="item.durationInMs"
              :pin2-top="item.position===1"
              :on-play="() => goPlay(item)"
              :on-pin2-top="() => {pin2Top(route.query.albumId as string,item.id)}"
              :on-edit="()=>{router.push({path:'/creative/videoUpload',query:{mediaId:item.id,creatorMemberId:item.creatorMemberId}})}"
              :on-delete="() => {deleteMediaById(item.id);loadMediaData('refresh');}"
          />
        </div>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useRoute, useRouter} from "vue-router";
import Show from "@/components/common/Show.vue";
import {useVideoStore} from "@/stores/video_store.ts";

const {listMediaByAlbum, pin2Top} = useAlbumStore();
const {deleteMediaById} = useVideoStore();
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const route = useRoute();
const router = useRouter();
// 防止并发标志
const loadingInProgress = ref(false);

const searchParam = {
  albumId: route.query.albumId as string,
  beginMediaId: "0",
  pageSize: 6,
};

// 媒体数据列表
const mediaList = ref([]);
// 总数量
const totalCount = ref(0);
// 排序状态
const isAscending = ref(false);

// 按 id 去重合并（后端分页游标会重复返回同一批数据，直接 Set 去重无效，因为对象引用不同）
const mergeById = (target: any[], source: any[]) => {
  const map = new Map<string, any>();
  [...target, ...source].forEach((item) => {
    if (item && item.id !== undefined && item.id !== null) {
      map.set(String(item.id), item);
    }
  });
  return [...map.values()];
};

// 取本页最大 id 作为下一页游标
const getMaxId = (list: any[]) => {
  return list.reduce((max, item) => {
    const id = Number(item?.id);
    return Number.isFinite(id) && id > max ? id : max;
  }, 0);
};

// 加载专辑数据
const loadMediaData = async (type = 'refresh') => {
  // 如果有请求正在进行中：刷新请求直接忽略，但要复位下拉状态，避免刷新动画卡住
  if (loadingInProgress.value) {
    if (type === 'refresh') {
      refreshing.value = false;
    }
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
    const medias = await listMediaByAlbum(route.query.albumId as string, searchParam.beginMediaId, searchParam.pageSize, null);
    if (medias.list && medias.list.length > 0) {
      if (type === 'refresh') {
        mediaList.value = mergeById([], medias.list); // 刷新时替换数据
      } else {
        const before = mediaList.value.length;
        mediaList.value = mergeById(mediaList.value, medias.list); // 加载更多时按 id 去重追加
        // 本页没有带来任何新数据，说明后端游标已在重复返回，直接结束，避免重复 key 和无限加载
        if (mediaList.value.length === before) {
          finished.value = true;
          return;
        }
      }

      // 更新 `beginMediaId` 为本页最大 id
      const maxId = getMaxId(medias.list);
      if (maxId > 0) {
        searchParam.beginMediaId = String(maxId);
      }

      // 仅在首次加载或数据变化时更新 `totalCount`
      if (type === 'refresh' || totalCount.value === 0) {
        totalCount.value = medias.total;
      }
    }
    // 判断是否没有更多数据了
    finished.value = !medias.list || medias.list.length < searchParam.pageSize;
  } catch (err) {
    console.error("加载媒体失败：", err);
  } finally {
    // 完成加载操作
    loading.value = false;
    refreshing.value = false;
    loadingInProgress.value = false;
  }
}

// 播放：进作品详情页（mediaType 可能是字符串，统一转数字后再判断）
const goPlay = (item: any) => {
  if (!item?.id) {
    return;
  }
  const isVideo = Number(item.mediaType) === 0;
  router.push({
    path: isVideo ? '/sound/soundDetail' : '/sound/audioDetail',
    query: {
      albumId: route.query.albumId as string,
      mediaId: String(item.id),
      creatorMemberId: String(item.creatorMemberId ?? route.query.albumCreatorMemberId ?? ''),
    },
  }).catch((e) => {
    console.warn('跳转作品详情失败：', e);
  });
};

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
</script>

<style lang="scss" scoped>
.show-list-container {
  margin: 0.4rem 0.2rem;

  .media-list-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.4rem 0.6rem;
    margin-bottom: 0.3rem;
    background: #f7f8fa;
    border-radius: 0.5rem;
    font-size: 0.7rem;

    p {
      margin: 0;
      font-weight: 600;
      color: #1f2329;
    }

    .sort-toggle {
      display: flex;
      align-items: center;
      gap: 0.2rem;
      color: #3190e8;
      font-size: 0.65rem;
      cursor: pointer;

      &:active {
        opacity: 0.7;
      }
    }
  }
}
</style>