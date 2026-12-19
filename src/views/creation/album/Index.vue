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
      <!-- 审核提醒：有审核中/被驳回的专辑时置顶说明，避免作者以为发布失败 -->
      <div v-if="auditTip" class="album-audit-tip" :class="`album-audit-tip--${auditTip.tone}`">
        <van-icon :name="auditTip.tone === 'reject' ? 'warning-o' : 'clock-o'"/>
        <span>{{ auditTip.text }}</span>
      </div>
      <div v-if="focusMissing" class="album-focus-missing">
        <van-icon name="info-o"/>
        <span>消息对应的专辑已不在当前列表中（可能已被删除），请确认后再处理</span>
        <van-icon name="cross" class="album-focus-missing__close" @click="focusMissing = false"/>
      </div>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadAlbumData('load')"
      >
        <div class="album-list">
          <div
              v-for="item in albumList"
              :key="item.id"
              class="album-list__row"
              :class="{'is-focus': isFocusAlbum(item.id)}"
          >
            <AlbumItem
                :id="item.id"
                :name="item.name"
                :cover-url="item.coverUrl"
                :album-creator-member-id="item.creatorMemberId"
                :creator-nickname="item.creatorNickname"
                :fee-type="item.feeType"
                :audit-status="item.auditStatus"
                :frozen-reason="item.frozenReason"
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
import {computed, nextTick, ref, watch} from "vue";
import {showConfirmDialog, showToast} from "vant";
import {useAlbumStore} from "@/stores/album_store.ts";
import {Album} from "@/models/album.ts";
import {useRoute, useRouter} from "vue-router";
import {Pages} from "@/router/pages";
import AlbumItem from "@/views/creation/album/components/AlbumItem.vue";
import PublishModes, {type PublishModeKey} from "@/views/creation/components/PublishModes.vue";

const router = useRouter();
const route = useRoute();
const {loadAlbums, deleteAlbum} = useAlbumStore();

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  beginAlbumId: "0",
  pageSize: 6,
};
const albumList = ref<Album[]>([]);

/** 审核状态提示：驳回优先提醒，其次提示还有几个在审核中 */
const auditTip = computed(() => {
  const rejected = albumList.value.filter(a => Number(a.auditStatus) === 2).length;
  const pending = albumList.value.filter(a => Number(a.auditStatus) === 0).length;
  if (rejected > 0) {
    return { tone: 'reject', text: `${rejected} 个专辑审核未通过，修改后可重新提交` };
  }
  if (pending > 0) {
    return { tone: 'pending', text: `${pending} 个专辑审核中，通过后才会出现在搜索和推荐里` };
  }
  return null;
});
/**
 * 从审核消息进来时带 ?focusAlbumId=xxx：把被处理的那张专辑滚到屏幕中间并高亮，
 * 作者点消息的诉求就是"改哪张"，不该让他自己在一堆专辑里翻。
 */
const focusAlbumId = computed(() => String(route.query.focusAlbumId || ""));
const isFocusAlbum = (id: string | number) => !!focusAlbumId.value && String(id) === focusAlbumId.value;
const focusScrolled = ref(false);
/** 目标专辑翻到底都没找到（多半已被删除）：给一句说明，不能让用户以为点了没反应 */
const focusMissing = ref(false);
/** 为定位目标专辑自动往后翻页的次数上限，防止列表异常时无限请求 */
const focusLoadPages = ref(0);

const scrollToFocusAlbum = async () => {
  if (!focusAlbumId.value || focusScrolled.value) return;
  if (!albumList.value.some(item => String(item.id) === focusAlbumId.value)) {
    // 列表是分页的，目标专辑可能在后面几页：自动续拉，最多 10 页
    if (!finished.value && focusLoadPages.value < 10) {
      focusLoadPages.value += 1;
      loading.value = true;
      loadAlbumData('load');
      return;
    }
    focusMissing.value = true;
    return;
  }
  focusMissing.value = false;
  await nextTick();
  const el = document.querySelector(".album-list__row.is-focus");
  if (el && typeof (el as HTMLElement).scrollIntoView === "function") {
    (el as HTMLElement).scrollIntoView({block: "center", behavior: "smooth"});
    focusScrolled.value = true;
  }
};

// 已经在页内时再点另一条审核消息，路由复用同一组件、不会重新加载，这里补一次定位
watch(focusAlbumId, () => {
  focusScrolled.value = false;
  focusMissing.value = false;
  focusLoadPages.value = 0;
  scrollToFocusAlbum();
});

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
  // 首屏加载完再定位：此时 DOM 才渲染出目标专辑
  scrollToFocusAlbum();
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  focusScrolled.value = false;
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
  {name: '删除专辑', key: 'delete', color: '#ee5b3f'},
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
        confirmButtonColor: '#ee5b3f',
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
  border: 1px solid $brand-100;
  border-radius: 0.9rem;
  background: $brand-gradient-soft;
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 6px rgba(238, 91, 63, 0.14);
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
    background: $brand-gradient;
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
      color: $ink-900;
      line-height: 1.2;
    }

    i {
      font-style: normal;
      font-size: 0.66rem;
      color: $ink-500;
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
    background: $brand-gradient;
    box-shadow: 0 2px 6px rgba(238, 91, 63, 0.24);
  }
}

/* 目标专辑找不到时的说明条：语气中性，不当作错误弹窗 */
.album-focus-missing {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0.5rem 0 0;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  background: #eef4ff;
  color: #3b6fd4;
  font-size: 0.75rem;
  line-height: 1.5;

  &__close {
    margin-left: auto;
    opacity: 0.6;
  }
}

.album-audit-tip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0.5rem 0 0;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  font-size: 0.75rem;
  line-height: 1.5;

  :deep(svg) {
    flex-shrink: 0;
  }

  &--pending {
    background: #fff8ec;
    color: #b7791f;
  }

  &--reject {
    background: #fdeceb;
    color: #c0392b;
  }
}

.album-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0 1rem;

  /* 消息定位到的那张专辑：淡橙描边 + 轻微底色，比纯滚动更能说明"就是这张" */
  &__row {
    border-radius: 0.8rem;
    transition: box-shadow 0.25s ease;

    &.is-focus {
      box-shadow: 0 0 0 2px rgba(238, 91, 63, 0.55);
      background: #fff7f4;
    }
  }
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
    background: $brand-gradient;
    text-align: left;
    font-family: inherit;
    cursor: pointer;
    box-shadow: 0 0.2rem 0.55rem rgba(238, 91, 63, 0.26);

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
