<template>
  <div class="album-page">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadAlbumData('load')"
      >
        <div class="album-list">
          <AlbumItem
              v-for="item in albumList"
              :key="item.id"
              :id="item.id"
              :name="item.name"
              :cover-url="item.coverUrl"
              :album-creator-member-id="item.creatorMemberId"
              :creator-nickname="item.creatorNickname"
              :show-play-count="true"
              :play-count="item.viewsCount"
              :show-comment-count="true"
              :comment-count="item.commentCount"
              :show-like-count="true"
              :like-count="item.recommendCount"
              :show-subscription-count="true"
              :subscription-count="item.subscriptionCount"
              :update-time="item.updateTime"
              :on-view-data="() => {router.push({path:'/creative/albumStatistic',query: {albumId: item.id,albumCreatorMemberId:item.creatorMemberId}})}"
              :on-edit="() => goEdit(item)"
              :on-share="() => openShare(item)"
              :on-more="() => openMore(item)"
          />
        </div>
      </van-list>
    </van-pull-refresh>

    <!--分享面板-->
    <van-share-sheet
        v-model:show="showShare"
        title="分享至"
        :options="shareOptions"
        @select="onShareSelect"
    />

    <!--更多操作-->
    <van-action-sheet
        v-model:show="showMore"
        :actions="moreActions"
        cancel-text="取消"
        close-on-click-action
        @select="onMoreSelect"
    />
  </div>
</template>
<script setup lang="ts">
import {ref} from "vue";
import {showConfirmDialog, showToast} from "vant";
import {useAlbumStore} from "@/stores/album_store.ts";
import {Album} from "@/models/album.ts";
import {useRouter} from "vue-router";
import {Pages} from "@/router/pages";
import AlbumItem from "@/views/creation/album/components/AlbumItem.vue";

const router = useRouter();
const {loadAlbums, deleteAlbum} = useAlbumStore();

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  beginAlbumId: "0",
  pageSize: 6,
};
const albumList = ref<Album[]>([]);
// 加载专辑数据
const loadAlbumData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.beginAlbumId = "0";
    refreshing.value = false;
    finished.value = false;  // 确保刷新时重新开始加载
  }
  const albums = await loadAlbums(searchParam.beginAlbumId, searchParam.pageSize);

  if (!albums || albums.length === 0) {
    finished.value = true;  // 确保没有数据时停止加载
    loading.value = false;
    return;
  }

  if (type === 'refresh') {
    albumList.value = albums;
  } else {
    albumList.value = albumList.value.concat(albums);
  }

  searchParam.beginAlbumId = albums[albums.length - 1].id;
  if (albums.length < searchParam.pageSize) {
    finished.value = true;
  }
  loading.value = false;
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadAlbumData();
}

// 当前操作的专辑
const activeAlbum = ref<Album | null>(null);
const showShare = ref(false);
const showMore = ref(false);

const shareOptions = [
  {name: '微信', icon: 'wechat'},
  {name: '朋友圈', icon: 'wechat-moments'},
  {name: '复制链接', icon: 'link'},
];

const moreActions = [
  {name: '编辑专辑', key: 'edit'},
  {name: '分享专辑', key: 'share'},
  {name: '删除专辑', key: 'delete', color: '#d23931'},
];

// 专辑详情链接（与卡片点击跳转保持一致）
const albumDetailUrl = (album: Album) => {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/creative/albumCreativeDetail?albumId=${album.id}&albumCreatorMemberId=${album.creatorMemberId}`;
};

const copyText = async (text: string) => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    // 忽略，走兜底方案
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch (e) {
    return false;
  }
};

// 编辑：进入创建页的编辑模式（携带 albumId 与创建者ID）
const goEdit = (album: Album) => {
  router.push({
    name: Pages.albumCreate,
    query: {albumId: album.id, albumCreatorMemberId: album.creatorMemberId},
  });
};

const openShare = (album: Album) => {
  activeAlbum.value = album;
  showShare.value = true;
};

const onShareSelect = async (option: { name: string }) => {
  showShare.value = false;
  const album = activeAlbum.value;
  if (!album) return;
  if (option.name === '复制链接') {
    const ok = await copyText(albumDetailUrl(album));
    showToast(ok ? '链接已复制' : '复制失败，请稍后重试');
    return;
  }
  // 端内分享渠道暂未接入 SDK，给出可用替代方案
  showToast('请使用「复制链接」分享给好友');
};

const openMore = (album: Album) => {
  activeAlbum.value = album;
  showMore.value = true;
};

const onMoreSelect = async (action: { key: string }) => {
  const album = activeAlbum.value;
  if (!album) return;
  if (action.key === 'edit') {
    goEdit(album);
    return;
  }
  if (action.key === 'share') {
    openShare(album);
    return;
  }
  if (action.key === 'delete') {
    try {
      await showConfirmDialog({
        title: '删除专辑',
        message: `确定删除「${album.name}」吗？删除后不可恢复。`,
        confirmButtonColor: '#d23931',
      });
    } catch (e) {
      return; // 用户取消
    }
    try {
      await deleteAlbum(album.id);
      showToast('已删除');
      albumList.value = albumList.value.filter((item) => item.id !== album.id);
    } catch (e) {
      showToast('删除失败，请稍后重试');
    }
  }
};

</script>

<style lang="scss" scoped>
.album-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0 1rem;
}
</style>
