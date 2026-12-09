<template>
  <div class="album-page">
    <!--发布入口：音频/视频统一走发布面板-->
    <button type="button" class="album-publish" @click="openPublish">
      <span class="album-publish__badge"><van-icon name="plus"/></span>
      <span class="album-publish__text">
        <b>发布作品</b>
        <i>上传、录音、朗读、小记，都能发到专辑</i>
      </span>
      <span class="album-publish__cta">立即发布<van-icon name="arrow"/></span>
    </button>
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
              :fee-type="item.feeType"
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

    <!--发布类型选择-->
    <van-popup v-model:show="showUploadType" position="bottom" round :style="{background: 'transparent'}">
      <div class="publish-pop">
        <header class="publish-pop__head">
          <div class="publish-pop__titles">
            <b>发布作品</b>
            <span>{{ publishTitle }}</span>
          </div>
          <van-icon name="cross" class="publish-pop__close" @click="showUploadType = false"/>
        </header>

        <PublishModes variant="panel" @select="onSelectMode"/>

        <!-- 一键成片：套模板把已有声音/视频重新加工成片 -->
        <button type="button" class="publish-pop__template" @click="goTemplate">
          <span class="publish-pop__template-icon"><van-icon name="play-circle-o"/></span>
          <span class="publish-pop__template-text">
            <b>一键成片</b>
            <i>套模板自动出片，选一段声音或视频就能生成</i>
          </span>
          <span class="publish-pop__template-cta">去创作<van-icon name="arrow"/></span>
        </button>

        <p class="publish-pop__tip">发布前请确认内容版权，通过审核后自动上架</p>
      </div>
    </van-popup>
  </div>
</template>
<script setup lang="ts">
import {computed, ref} from "vue";
import {showConfirmDialog, showToast} from "vant";
import {useAlbumStore} from "@/stores/album_store.ts";
import {Album} from "@/models/album.ts";
import {useRouter} from "vue-router";
import {Pages} from "@/router/pages";
import AlbumItem from "@/views/creation/album/components/AlbumItem.vue";
import PublishModes, {type PublishModeKey} from "@/views/creation/components/PublishModes.vue";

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
  {name: '上传作品', key: 'upload'},
  {name: '编辑专辑', key: 'edit'},
  {name: '分享专辑', key: 'share'},
  {name: '删除专辑', key: 'delete', color: '#d23931'},
];

// 发布面板：音频/视频二选一，发布到当前操作的专辑（顶部入口则用上次使用的专辑）
const showUploadType = ref(false);
const publishTitle = computed(() => activeAlbum.value
    ? `发布到「${activeAlbum.value.name}」`
    : '发布到上次使用的专辑');

const openPublish = () => {
  activeAlbum.value = null;
  showUploadType.value = true;
};

const goUpload = (type: 'audio' | 'video', album?: Album | null) => {
  const query: Record<string, string> = {type};
  if (album?.id) {
    query.albumId = String(album.id);
  }
  router.push({name: Pages.quickUpload, query});
};

// 一键成片：跳到创作中心的模板广场，套模板生成后可再发布到专辑
const goTemplate = () => {
  showUploadType.value = false;
  router.push('/creative/center/myTemplate');
};

const onSelectMode = (mode: PublishModeKey) => {
  showUploadType.value = false;
  if (mode === 'audio' || mode === 'video') {
    goUpload(mode, activeAlbum.value);
    return;
  }
  const query: Record<string, string> = {mode};
  if (activeAlbum.value?.id) {
    query.albumId = String(activeAlbum.value.id);
  }
  router.push({name: Pages.voiceCreate, query});
};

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
  if (action.key === 'upload') {
    showUploadType.value = true;
    return;
  }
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
.album-publish {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  box-sizing: border-box;
  margin: 0.25rem 0 0.35rem;
  padding: 0.65rem 0.7rem;
  border: 1px solid #e3ebfa;
  border-radius: 0.9rem;
  background: linear-gradient(135deg, #f5f9ff 0%, #ecf3ff 100%);
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 6px rgba(47, 111, 224, 0.12);
  }

  &__badge {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 0.62rem;
    font-size: 0.95rem;
    color: #fff;
    background: linear-gradient(140deg, #6fa6ff 0%, #2f6fe0 100%);
  }

  &__text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;

    b {
      font-size: 0.85rem;
      font-weight: 600;
      color: #1f2b3d;
      line-height: 1.2;
    }

    i {
      font-style: normal;
      font-size: 0.66rem;
      color: #7b8798;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__cta {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0.3rem 0.62rem;
    border-radius: 999px;
    font-size: 0.7rem;
    font-weight: 600;
    color: #fff;
    background: linear-gradient(135deg, #4f92ff 0%, #2f6fe0 100%);
    box-shadow: 0 2px 6px rgba(47, 111, 224, 0.22);
  }
}

.album-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0 1rem;
}

.publish-pop {
  box-sizing: border-box;
  padding: 0.9rem 0.9rem 1.4rem;
  background: #f6f8fb;
  border-radius: 1rem 1rem 0 0;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 0 0.1rem 0.7rem;
  }

  &__titles {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;

    b {
      font-size: 0.98rem;
      font-weight: 700;
      color: #1f2b3d;
      line-height: 1.25;
    }

    span {
      font-size: 0.7rem;
      color: #7b8798;
      line-height: 1.3;
    }
  }

  &__close {
    padding: 0.15rem;
    font-size: 1rem;
    color: #98a2b3;
  }

  &__tip {
    margin: 0.7rem 0 0;
    text-align: center;
    font-size: 0.66rem;
    color: #939dac;
  }

  /* 一键成片入口：主推，用渐变实底和上面的白底模式卡区分 */
  &__template {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    margin-top: 0.55rem;
    padding: 0.55rem 0.6rem;
    border: 0;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #4aa3f5, #1f6fd0);
    text-align: left;
    font-family: inherit;
    cursor: pointer;
    box-shadow: 0 0.2rem 0.55rem rgba(31, 111, 208, 0.28);

    &:active {
      opacity: 0.9;
    }
  }

  &__template-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.7rem;
    height: 1.7rem;
    flex: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.22);
    color: #fff;
    font-size: 0.95rem;
  }

  &__template-text {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    flex: 1;
    min-width: 0;

    b {
      font-size: 0.8rem;
      font-weight: 700;
      color: #fff;
    }

    i {
      font-style: normal;
      font-size: 0.62rem;
      color: rgba(255, 255, 255, 0.86);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__template-cta {
    display: inline-flex;
    align-items: center;
    gap: 0.08rem;
    flex: none;
    padding: 0.14rem 0.45rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 0.62rem;
  }
}
</style>
