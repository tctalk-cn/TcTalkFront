<template>
  <div class="show-list-container">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="media-list-header">
        <p>共 {{ totalCount + draftList.length }} 个节目</p>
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
             :key="item._draft ? `draft-${item.id}` : `media-${item.id}`"
             :title="item.name">
          <Show
              :title="item.title"
              :description="item.description"
              :cover-url="item.coverUrl"
              show-comment-count
              :comment-count="item.commentCount || 0"
              :play-count="item.playCount || 0"
              showPlayCount
              :media-type="item.mediaType"
              :create-time="item.createTime"
              :duration-in-ms="item.durationInMs"
              :pin2-top="!item._draft && item.position===1"
              :status-badge="item._draft ? statusText(item.status) : ''"
              :status-badge-cls="item.status===3 ? 'chip--uploading' : 'chip--draft'"
              :hide-pin="!!item._draft"
              :on-play="() => item._draft ? continueEdit(item) : goPlay(item)"
              :on-pin2-top="() => {if(!item._draft) pin2Top(route.query.albumId as string,item.id)}"
              :on-edit="()=> item._draft ? continueEdit(item) : router.push({path:'/creative/videoUpload',query:{mediaId:item.id,creatorMemberId:item.creatorMemberId}})"
              :on-delete="() => item._draft ? deleteDraft(item) : deletePublished(item)"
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
import {showToast} from "vant";
import Show from "@/components/common/Show.vue";
import {useVideoStore} from "@/stores/video_store.ts";
import {
  useDeleteMemberManuscript,
  useLoadManuscriptDraftsByAlbum,
} from "@/api/creation/media_api.ts";
import type {MemberManuscript} from "@/api/creation/media_api.ts";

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

// 媒体数据列表（已发布作品）
const mediaList = ref([]);
// 本专辑下当前登录人的草稿/上传中（后端按 memberId 隔离，访客为空）
const draftList = ref<MemberManuscript[]>([]);
// 总数量（已发布作品数，草稿单独叠加展示）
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
    // 草稿/上传中只在首屏或下拉刷新时拉一次，翻页不必重复请求；后端按当前登录人隔离
    if (type === 'refresh') {
      await loadDrafts();
    }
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
  // 草稿/上传中置顶展示（本人私有），已发布作品沿用原置顶+id 排序
  const drafts = draftList.value.map((item) => ({...item, _draft: true}));
  const published = mediaList.value.slice().sort((a, b) => {
    if (a.position !== b.position) {
      return b.position - a.position;
    }
    return isAscending.value ? a.id - b.id : b.id - a.id;
  });
  return [...drafts, ...published];
});

// 草稿状态角标文案
const statusText = (status: number) => Number(status) === 3 ? '上传中' : '草稿';

// 加载本专辑下当前登录人的草稿/上传中；失败不影响已发布列表展示
const loadDrafts = async () => {
  try {
    const res = await useLoadManuscriptDraftsByAlbum(route.query.albumId as string);
    draftList.value = Array.isArray(res?.data) ? res.data : [];
  } catch (err) {
    draftList.value = [];
  }
};

// 草稿没有可播放的正式作品，点进去直接续编辑
const continueEdit = (item: MemberManuscript) => {
  const target = Number(item.mediaType) === 0 ? 'video' : 'audio';
  router.push({
    name: 'quickUpload',
    query: {type: target, manuscriptId: String(item.id)},
  });
};

// 删除草稿：走稿件软删，成功后从本地列表移除
const deleteDraft = async (item: MemberManuscript) => {
  try {
    const res = await useDeleteMemberManuscript(String(item.id));
    if (res?.data) {
      draftList.value = draftList.value.filter((d) => String(d.id) !== String(item.id));
      showToast('草稿已删除');
    } else {
      showToast('删除失败，请稍后重试');
    }
  } catch (err) {
    showToast('删除失败，请稍后重试');
  }
};

// 删除已发布作品：沿用原作品删除，成功后刷新
const deletePublished = async (id: number | string) => {
  await deleteMediaById(String(id));
  await loadMediaData('refresh');
};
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
      color: #ee5b3f;
      font-size: 0.65rem;
      cursor: pointer;

      &:active {
        opacity: 0.7;
      }
    }
  }
}
</style>