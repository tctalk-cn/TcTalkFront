<template>
  <div class="sound-detail-container" :class="{'is-immersive': immersive}">
    <HeaderTop v-if="!immersive" go-back="true" variant="dark" head-title="作品详情">
      <template #actions>
        <van-icon class="action-button" name="expand-o" @click="showPlayer"/>
        <van-icon class="action-button" name="share-o" @click="handleShare"/>
      </template>
    </HeaderTop>

    <!-- 加载骨架 -->
    <div v-if="loading" class="detail-skeleton">
      <div class="skeleton-play"/>
      <div class="skeleton-line" style="width: 60%"/>
      <div class="skeleton-line" style="width: 40%"/>
    </div>

    <!-- 作品不可见：作者作品转码完成前仅作者本人可见，其他人进来给明确空态而非黑屏播放器 -->
    <div v-else-if="mediaUnavailable" class="detail-unavailable">
      <van-empty image="default" description="作品不存在或暂不可见"/>
      <van-button size="small" round @click="goBackToAlbum">返回</van-button>
    </div>

    <!-- 单一播放器实例：全屏沉浸 / 信息流详情共用，切换时不会重新加载视频 -->
    <div v-else class="detail-body">
      <div class="player-shell" :class="immersive ? 'immersive-stage' : 'media-play'">
        <VideoPlayer
            :living="false"
            :is-live="false"
            :compact="true"
            :video="playerVideo"
            :show-side-bar="immersive"
            @handle-comment="openCommentComposer"
            @handle-add-attend="toggleFollow"
            @handle-collection="handleCollection"
            @handle-praised="handlePraised"
            @handle-share="handleShare"
            @handle-open-creator="goStreamer"
            @played="onPlayed"
        />

        <!-- 未解锁：盖住播放器并给出去开通的入口，避免出现一个"点了没反应"的黑屏 -->
        <div v-if="isLocked" class="locked-mask">
          <van-icon :name="lockPayable ? 'lock' : 'warning-o'" size="26"/>
          <p class="locked-mask__text">{{ lockedText }}</p>
          <button v-if="lockPayable" type="button" class="locked-mask__btn" @click="showPaywall = true">去开通</button>
          <!-- 不是付费原因（专辑已删除/地址不可用）时不给开通入口，避免把作者引到付费流程 -->
          <button v-else type="button" class="locked-mask__btn" @click="goBackToAlbum">返回专辑</button>
        </div>

        <!-- 详情态：播放器上常驻「评论」按钮，点开直接写评论，不用滑到底部 -->
        <button
            v-if="!immersive"
            type="button"
            class="player-comment-fab"
            @click="openCommentComposer"
        >
          <van-icon name="comment-o" size="16"/>
          <span>{{ formatCount(mediaData?.commentCount) }}</span>
        </button>

        <!-- 详情态：边听边看随时记笔记，记录当前播放位置 -->
        <button
            v-if="!immersive"
            type="button"
            class="player-comment-fab player-note-fab"
            @click="openNoteComposer"
        >
          <van-icon name="edit" size="16"/>
          <span>笔记</span>
        </button>

        <!-- 全屏沉浸：顶部返回/分享 + 底部标题主播与评论入口 -->
        <template v-if="immersive">
          <div class="stage-top">
            <button type="button" class="stage-icon" @click="goBackToAlbum">
              <van-icon name="arrow-left" size="20"/>
            </button>
            <button type="button" class="stage-icon" @click="handleShare">
              <van-icon name="share-o" size="20"/>
            </button>
          </div>

          <div class="stage-bottom">
            <h1 class="stage-title">{{ mediaData?.title || '未命名作品' }}</h1>
            <div class="stage-creator" @click="goStreamer">
              <img class="stage-avatar" :src="creatorAvatar" alt="主播头像"/>
              <span class="stage-name">{{ creatorNickname }}</span>
              <button
                  v-if="!isSelfCreator"
                  type="button"
                  class="stage-follow"
                  :class="{followed: followed}"
                  :disabled="followLoading"
                  @click.stop="toggleFollow"
              >
                {{ followed ? '已关注' : '关注' }}
              </button>
            </div>
            <button type="button" class="stage-detail" @click="showDetail">
              <van-icon name="comment-o" size="16"/>
              <span>{{ formatCount(mediaData?.commentCount) }} 条评论 · 查看详情</span>
              <van-icon name="arrow-up" size="14"/>
            </button>
          </div>
        </template>
      </div>

      <template v-if="!immersive">

      <!-- 广告位：作品详情横幅 -->
      <AdSlot slot-code="sound_detail_banner" layout="banner"/>

      <!-- 作品标题 -->
      <section class="media-title-card">
        <h1 class="media-title">{{ mediaData?.title || '未命名作品' }}</h1>
        <p class="media-meta">
          <span>{{ formatCount(mediaData?.playCount) }} 播放</span>
          <span>{{ formatCount(mediaData?.praisedCount) }} 点赞</span>
          <span>{{ formatCount(mediaData?.commentCount) }} 评论</span>
        </p>
        <!-- 互动操作条：紧凑播放器里右侧竖排互动栏已隐藏，统一放这里 -->
        <div class="media-actions">
          <button type="button" class="action" :class="{active: isPraisedByCurrentUser}" @click="handlePraised">
            <van-icon :name="isPraisedByCurrentUser ? 'good-job' : 'good-job-o'" size="20"/>
            <span>{{ formatCount(mediaData?.praisedCount) }}</span>
          </button>
          <button type="button" class="action" @click="handleComment">
            <van-icon name="comment-o" size="20"/>
            <span>{{ formatCount(mediaData?.commentCount) }}</span>
          </button>
          <button type="button" class="action" :class="{active: isCollectByCurrentUser}" @click="handleCollection">
            <van-icon :name="isCollectByCurrentUser ? 'star' : 'star-o'" size="20"/>
            <span>{{ formatCount(mediaData?.collectionCount) }}</span>
          </button>
          <button type="button" class="action" :class="{active: inWatchLater}" @click="toggleWatchLater">
            <van-icon :name="inWatchLater ? 'clock-o' : 'clock'" size="20"/>
            <span>稍后看</span>
          </button>
          <button type="button" class="action" @click="handleShare">
            <van-icon name="share-o" size="20"/>
            <span>分享</span>
          </button>
        </div>
      </section>

      <!-- 主播信息 -->
      <section class="up-container">
        <div class="up-face" @click="goStreamer">
          <img :src="creatorAvatar" alt="主播头像"/>
        </div>
        <div class="up-info-wrapper" @click="goStreamer">
          <p class="up-anchor">{{ creatorNickname }}</p>
          <p class="up-count">
            <span>关注 {{ formatCount(memberStatisticsInfo?.attendCount) }}</span>
            <span class="up-fans">粉丝 {{ formatCount(memberStatisticsInfo?.fansCount) }}</span>
          </p>
        </div>
        <div v-if="!isSelfCreator" class="up-followed-container">
          <van-button
              size="small"
              round
              :loading="followLoading"
              :plain="followed"
              :color="followed ? '#969799' : '#FF69B4'"
              @click="toggleFollow"
          >
            {{ followed ? '已关注' : '关注' }}
          </van-button>
        </div>
      </section>

      <!-- 简介 / 评论 -->
      <section class="sound-tab-container" ref="tabCardRef">
        <van-tabs v-model:active="currentActivityTab" line-width="1.5rem" color="#FF69B4">
          <van-tab v-for="item in mediaInteractionMenus" :key="item.name" :name="item.name" :title="item.label"/>
        </van-tabs>
        <div class="tab-body">
          <CommentList
              ref="commentListRef"
              v-if="currentActivityTab === 'mediaComments'"
              :mediaId="mediaId"
              :mediaCreatorMemberId="creatorMemberId"
          />
          <SoundIntroduction
              v-else
              :title="mediaData?.title"
              :description="mediaData?.description"
              :media-id="mediaId"
              :media-creator-member-id="creatorMemberId"
              @handle-praised="handlePraised"
              @handle-collection="handleCollection"
              @handle-share="handleShare"
              @handle-likes="handlePraised"
          />
        </div>
      </section>
      </template>

      <!-- 详情态常驻「回到全屏」，评论列表滚到深处也能一键回到沉浸播放 -->
      <button v-if="!immersive && !loading" type="button" class="back-fullscreen" @click="showPlayer">
        <van-icon name="expand-o" size="16"/>
        <span>全屏播放</span>
      </button>
    </div>

    <!-- 评论弹层：上面是别人的评论，底部是输入入口，不打断当前播放画面 -->
    <CommentSheet
        v-model:show="commentSheetVisible"
        :media-id="mediaId"
        :media-creator-member-id="creatorMemberId"
        :comment-count="mediaData?.commentCount"
        @success="onCommentPosted"
    />

    <!-- 边听边记：记录当前播放位置，保存到创作中心-笔记 -->
    <NoteQuickComposer
        v-model:show="noteComposerVisible"
        :media-id="mediaId"
        :media-title="mediaData?.title"
        :album-id="albumId"
        :media-type="Number(mediaData?.mediaType ?? 0)"
        :note-time-in-ms="noteTimeInMs"
    />

    <AlbumPaywallSheet
        v-model:show="showPaywall"
        album-name="本专辑"
        :cover-url="mediaData?.coverUrl"
        :album-id="albumId"
        :creator-member-id="creatorMemberId"
        :fee-type="playAuth?.feeType || 'VIP'"
        :price="Number(playAuth?.price || 0)"
        :reason="playAuth?.reason"
        scene="player_trial_end"
        :promo-id="String(route.query.promoId || '')"
        :hook-type="playAuth?.hookType"
        :price-cents="playAuth?.priceCents"
        @purchased="onAlbumPurchased"
    />
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import VideoPlayer from "@/views/sound/VideoPlayer.vue";
import AlbumPaywallSheet from "@/components/paywall/AlbumPaywallSheet.vue";
import {usePlayAuth} from "@/api/creation/charge_api.ts";
import type {AlbumPlayAuth} from "@/models/charge.ts";
import AdSlot from "@/components/ad/AdSlot.vue";
import {useVideoStore} from "@/stores/video_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {storeToRefs} from "pinia";
import {computed, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {UmsMember} from "@/models/member.ts";
import {MemberStatisticsInfo} from "@/models/member_statistics_info.ts";
import CommentList from "@/views/sound/comment/CommentList.vue";
import CommentSheet from "@/views/sound/comment/CommentSheet.vue";
import NoteQuickComposer from "@/components/note/NoteQuickComposer.vue";
import {useVideoPlayerStore} from "@/stores/video_player.ts";
import SoundIntroduction from "@/views/sound/comment/SoundIntroduction.vue";
import {useAddFavorite, useCancelFavorite, useIsFavorite} from "@/api/creation/media_api.ts";
import {useAddPraised, useCancelPraised, useIsPraised} from "@/api/creation/praised_api.ts";
import {
  useAddWatchLater,
  useRemoveWatchLater,
  useWatchLaterCheck,
  watchLaterConsumedIds,
} from "@/api/member/watch_later_api.ts";
import {MediaData} from "@/models/media.ts";
import {useIncrPlayCount} from "@/api/creation/video_api.ts";
import nofaceImage from "@/assets/images/noface.gif";

const route = useRoute();
const router = useRouter();
const videoStore = useVideoStore();
const {queryMediaById} = videoStore;
const {mediaData} = storeToRefs(videoStore);
const profileStore = useProfileStore();
const {
  queryMemberById,
  getMemberStatisticsById,
  isFollowed,
  addMemberFollowed,
  removeMemberFollowed,
  isSelf,
} = profileStore;

const albumId = computed(() => String(route.query.albumId ?? ''));
const mediaId = computed(() => String(route.query.mediaId ?? ''));
// URL 上的作者ID只当兜底：收听历史/外链/旧快照都可能带错（历史上存的是收听人自己）
const routeCreatorMemberId = computed(() => String(route.query.creatorMemberId ?? ''));
/**
 * 作者ID：作品详情里返回的真实作者优先，没有再用 URL 参数。
 * 带错作者ID会让详情接口双键查不到作品（标题变「未命名」），
 * 并且把页面上的昵称/头像渲染成访问者自己，所以以作品数据为准。
 */
const creatorMemberId = computed(() => {
  const loaded = String(mediaData.value?.creatorMemberId ?? '');
  const loadedMediaId = String(mediaData.value?.id ?? '');
  // store 里的 mediaData 可能还是上一个作品，只有 id 对得上才认它的作者
  const sameMedia = !loadedMediaId || loadedMediaId === mediaId.value;
  return sameMedia && loaded ? loaded : routeCreatorMemberId.value;
});

/** 播放量上报：同一会话内同一作品只上报一次，失败允许下次重试 */
const reportedPlayIds = new Set<string>();
const onPlayed = (playedMediaId?: string | number) => {
  const id = String(playedMediaId || mediaId.value || '');
  if (!id || reportedPlayIds.has(id)) return;
  reportedPlayIds.add(id);
  useIncrPlayCount(Number(id)).catch(() => {
    reportedPlayIds.delete(id);
  });
};

const creatorMemberInfo = ref<UmsMember | null>(null);
const memberStatisticsInfo = ref<MemberStatisticsInfo | null>(null);
const followed = ref(false);
const loading = ref(true);
// 作品对当前访问者不可见：后端对「非作者 + 未转码成功」直接返回 null，这里据此渲染空态而非坏播放器
const mediaUnavailable = ref(false);
const followLoading = ref(false);
const isPraisedByCurrentUser = ref(false);
const isCollectByCurrentUser = ref(false);
const inWatchLater = ref(false);
const watchLaterLoading = ref(false);
const currentActivityTab = ref<string>('mediaComments');
const tabCardRef = ref<HTMLElement | null>(null);
// 默认全屏沉浸播放，评论/简介为次级入口
const immersive = ref(true);
// 付费内容鉴权：DENY 时播放器层盖一层遮挡并引导开通，TRAIL 只给试听地址
const playAuth = ref<AlbumPlayAuth | null>(null)
const showPaywall = ref(false)
const isLocked = computed(() => playAuth.value?.authType === 'DENY')
/**
 * 是否真的"要付费才能听"。
 * DENY 也可能来自内容本身不可播（所属专辑已删除、地址不可用），那种情况给"去开通"就是误导，
 * 作者会以为自己的作品被收费墙拦了，所以用后端 payable 明确区分。
 */
const lockPayable = computed(() => playAuth.value?.payable !== false)
const lockedText = computed(() => {
  // 非付费原因：直接用后端给的真实原因，不再套"会员专享"的话术
  if (!lockPayable.value) return playAuth.value?.reason || '内容暂不可播放'
  return playAuth.value?.feeType === 'PAID'
    ? '本视频为付费内容，开通会员或购买本专辑后可观看'
    : '本视频为会员专享内容，开通会员后可观看'
})

const loadPlayAuth = async (id: string) => {
  playAuth.value = null
  if (!id || !mediaId.value) return
  try {
    const {data} = await usePlayAuth(id, mediaId.value)
    playAuth.value = data || null
  } catch (e) {
    playAuth.value = null
  }
}

/** 单独购买成功后重新鉴权，解锁当前视频 */
const onAlbumPurchased = async () => {
  showPaywall.value = false
  await loadPlayAuth(albumId.value)
}

const playerVideo = computed(() => ({
  albumId: albumId.value,
  mediaId: mediaId.value,
  // 落收听历史时用，决定「继续收听」下次进哪个详情页
  mediaType: Number(mediaData.value?.mediaType ?? 0),
  creatorMemberId: creatorMemberId.value,
  title: mediaData.value?.title,
  cover: mediaData.value?.coverUrl,
  duration: (mediaData.value?.durationInMs || 0) / 1000,
  // 未解锁不下发地址，避免播放器拿着原始链接绕过付费墙
  playUrl: isLocked.value ? undefined : mediaData.value?.playUrl,
  hlsUrl: isLocked.value ? undefined : mediaData.value?.fullHlsUrl,
  commentCount: mediaData.value?.commentCount,
  shareCount: mediaData.value?.shareCount,
  playCount: mediaData.value?.playCount,
  collectionCount: mediaData.value?.collectionCount,
  barrageCount: mediaData.value?.barrageCount,
  creatorAvatarUrl: creatorAvatar.value,
  followed: followed.value,
  isPraisedByCurrentUser: isPraisedByCurrentUser.value,
  praisedCount: mediaData.value?.praisedCount,
  isCollectByCurrentUser: isCollectByCurrentUser.value,
}));

const mediaInteractionMenus = [
  {id: 1, label: '简介', name: 'mediaIntroduction', icon: 'edit'},
  {id: 2, label: '评论', name: 'mediaComments', icon: 'chat-o'},
];

const creatorAvatar = computed(() => creatorMemberInfo.value?.avatarUrl || nofaceImage);
const creatorNickname = computed(() => creatorMemberInfo.value?.nickname || '暂未设置昵称');
const isSelfCreator = computed(() => isSelf(creatorMemberId.value));

const formatCount = (count?: number | string) => {
  const value = Number(count || 0);
  if (value >= 10000) {
    return (value / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  }
  return String(value);
};

const ensureLogin = () => {
  if (!profileStore.token) {
    showToast('请先登录');
    return false;
  }
  return true;
};

/**
 * 加载作品详情：作品信息失败会中断（没有内容可展示），
 * 其余信息（主播、统计、关注、点赞、收藏）并行加载，单项失败互不影响。
 */
const loadDetail = async () => {
  // 作者ID可以缺（历史记录/外链常见），缺了由后端按作品ID兜底并回填真实作者
  if (!mediaId.value) {
    loading.value = false;
    showToast('缺少作品参数');
    return;
  }
  loading.value = true;
  mediaUnavailable.value = false;
  try {
    mediaData.value = (await queryMediaById(creatorMemberId.value, mediaId.value)) || ({} as MediaData);
  } catch (e) {
    console.error('加载作品失败', e);
    showToast('作品加载失败');
    mediaData.value = {} as MediaData;
    loading.value = false;
    return;
  }
  // 拿不到作品主体（不存在 / 非作者访问未转码成功的内容被后端拒绝）→ 直接空态，不再加载互动数据与轮询
  if (!mediaData.value.id) {
    loading.value = false;
    mediaUnavailable.value = true;
    // 退回普通态，否则沉浸全屏会把顶栏和空态一起藏掉
    immersive.value = false;
    return;
  }

  // 类型纠偏：本页只服务视频作品。入口（历史/分享/老快照）可能把音频跳到这里，
  // 那会用一个没有画面的视频元素去播 mp3，作者看到的就是"音频变成了视频"。
  // 这里拿到真实类型后立刻换到音频详情，并把真实作者ID补进 query，刷新/转发都不再缺参。
  if (Number(mediaData.value.mediaType) === 1) {
    router.replace({
      path: '/sound/audioDetail',
      query: {
        mediaId: mediaId.value,
        albumId: String(mediaData.value.albumId || albumId.value || ''),
        creatorMemberId: String(mediaData.value.creatorMemberId || routeCreatorMemberId.value || ''),
      },
    });
    loading.value = false;
    return;
  }

  // 付费专辑/会员专享：先鉴权，再决定播放器能不能拿到地址
  await loadPlayAuth(String(mediaData.value?.albumId || albumId.value || ''))

  const results = await Promise.allSettled([
    queryMemberById(creatorMemberId.value),
    getMemberStatisticsById(creatorMemberId.value),
    isFollowed(creatorMemberId.value),
    useIsPraised(mediaId.value),
    useIsFavorite(mediaId.value),
    useWatchLaterCheck(mediaId.value),
  ]);

  const [creatorResult, statisticsResult, followedResult, praisedResult, favoriteResult, watchLaterResult] = results;

  if (creatorResult.status === 'fulfilled') {
    creatorMemberInfo.value = (creatorResult.value as UmsMember) || null;
  }
  if (statisticsResult.status === 'fulfilled') {
    // 统计接口在无记录时返回空对象，这里统一兜底成 0，避免出现「关注：粉丝：」空白
    memberStatisticsInfo.value = {
      attendCount: 0,
      fansCount: 0,
      worksCount: 0,
      ...((statisticsResult.value as MemberStatisticsInfo) || {}),
    } as MemberStatisticsInfo;
  } else {
    memberStatisticsInfo.value = {attendCount: 0, fansCount: 0} as MemberStatisticsInfo;
  }
  followed.value = followedResult.status === 'fulfilled' ? !!followedResult.value : false;
  isPraisedByCurrentUser.value = praisedResult.status === 'fulfilled' ? !!praisedResult.value?.data : false;
  isCollectByCurrentUser.value = favoriteResult.status === 'fulfilled' ? !!favoriteResult.value?.data : false;
  inWatchLater.value = watchLaterResult.status === 'fulfilled' ? !!watchLaterResult.value?.data : false;

  loading.value = false;
  pollVideoPlayable();
};

/**
 * 刚发布的视频要等后端转码出 HLS，这里每 5 秒取一次作品信息，
 * 拿到 fullHlsUrl 就停，最多等约 2 分钟。
 */
let hlsPollTimer: number | null = null;
let hlsPollTries = 0;

const stopHlsPoll = () => {
  if (hlsPollTimer) {
    window.clearTimeout(hlsPollTimer);
    hlsPollTimer = null;
  }
};

const pollVideoPlayable = () => {
  stopHlsPoll();
  // 未解锁的作品本来就没有地址，不用再轮询转码状态
  if (isLocked.value) return;
  const media: any = mediaData.value;
  if (!media || Number(media.mediaType) !== 0) return;
  if (media.fullHlsUrl) return;
  if (hlsPollTries >= 24) return;
  hlsPollTries += 1;
  hlsPollTimer = window.setTimeout(async () => {
    hlsPollTimer = null;
    try {
      const fresh: any = await queryMediaById(creatorMemberId.value, mediaId.value);
      if (fresh) {
        mediaData.value = fresh;
        if (fresh.fullHlsUrl) return;
      }
    } catch (e) {
      // 单次失败继续等下一轮
    }
    pollVideoPlayable();
  }, 5000);
};

onMounted(loadDetail);

// 同一页面切换到其它作品（播放列表切集）时重新加载
watch(() => route.query.mediaId, (newId, oldId) => {
  if (newId && newId !== oldId) {
    hlsPollTries = 0;
    stopHlsPoll();
    loadDetail();
  }
});

onBeforeUnmount(stopHlsPoll);

/**
 * 关注 / 取消关注
 */
const toggleFollow = async () => {
  if (!ensureLogin() || followLoading.value || isSelfCreator.value) {
    return;
  }
  followLoading.value = true;
  try {
    if (followed.value) {
      await removeMemberFollowed(creatorMemberId.value);
      followed.value = false;
      if (memberStatisticsInfo.value) {
        memberStatisticsInfo.value.fansCount = Math.max(0, Number(memberStatisticsInfo.value.fansCount || 0) - 1);
      }
      showToast('已取消关注');
    } else {
      await addMemberFollowed(creatorMemberId.value);
      followed.value = true;
      if (memberStatisticsInfo.value) {
        memberStatisticsInfo.value.fansCount = Number(memberStatisticsInfo.value.fansCount || 0) + 1;
      }
      showToast('关注成功');
    }
  } catch (e) {
    console.error('关注操作失败', e);
    showToast('操作失败，请稍后再试');
  } finally {
    followLoading.value = false;
  }
};

/**
 * 点赞 / 取消点赞
 */
const handlePraised = async () => {
  if (!ensureLogin()) {
    return;
  }
  const next = !isPraisedByCurrentUser.value;
  try {
    const {data} = next
        ? await useAddPraised(mediaId.value, creatorMemberId.value)
        : await useCancelPraised(mediaId.value, creatorMemberId.value);
    isPraisedByCurrentUser.value = next;
    if (data) {
      const count = Number(mediaData.value.praisedCount || 0);
      mediaData.value.praisedCount = Math.max(0, count + (next ? 1 : -1));
    }
  } catch (e) {
    console.error('点赞操作失败', e);
    showToast('操作失败，请稍后再试');
  }
};

/**
 * 收藏 / 取消收藏
 */
const handleCollection = async () => {
  if (!ensureLogin()) {
    return;
  }
  const next = !isCollectByCurrentUser.value;
  try {
    const {data} = next
        ? await useAddFavorite(mediaId.value)
        : await useCancelFavorite(mediaId.value);
    isCollectByCurrentUser.value = next;
    if (data) {
      const count = Number(mediaData.value.collectionCount || 0);
      mediaData.value.collectionCount = Math.max(0, count + (next ? 1 : -1));
    }
    showToast(next ? '已收藏' : '已取消收藏');
  } catch (e) {
    console.error('收藏操作失败', e);
    showToast('操作失败，请稍后再试');
  }
};

/**
 * 加入 / 移除稍后再看：列表按 mediaId 去重，按钮状态由后端 check 接口回显。
 */
const toggleWatchLater = async () => {
  if (!ensureLogin() || watchLaterLoading.value) {
    return;
  }
  const next = !inWatchLater.value;
  watchLaterLoading.value = true;
  try {
    if (next) {
      await useAddWatchLater({
        mediaId: mediaId.value,
        albumId: albumId.value,
        mediaTitle: mediaData.value?.title,
        mediaCoverUrl: mediaData.value?.coverUrl,
        mediaType: Number(mediaData.value?.mediaType ?? 0),
        creatorMemberId: creatorMemberId.value,
      });
    } else {
      await useRemoveWatchLater([mediaId.value]);
    }
    inWatchLater.value = next;
    showToast(next ? '已加入稍后再看' : '已移出稍后再看');
  } catch (e) {
    console.error('稍后再看操作失败', e);
    showToast('操作失败，请稍后再试');
  } finally {
    watchLaterLoading.value = false;
  }
};

// 看完自动移出稍后再看后，按钮要跟着回弹为未选中（服务端记录已删，不能再亮着）
watch(
    () => watchLaterConsumedIds.value.has(String(mediaId.value)),
    (consumed) => {
      if (consumed) inWatchLater.value = false;
    },
);

/**
 * 分享：优先系统分享，不支持时复制链接
 */
const handleShare = async () => {
  const shareUrl = window.location.href;
  const shareData = {
    title: mediaData.value.title || '作品详情',
    text: mediaData.value.description || mediaData.value.title || '',
    url: shareUrl,
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (e: any) {
      // 用户主动取消，不提示
      if (e?.name === 'AbortError') {
        return;
      }
    }
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast('链接已复制');
  } catch (e) {
    showToast('复制失败，请手动复制地址栏链接');
  }
};

/**
 * 评论：切到评论 Tab 并滚动到列表
 */
const handleComment = () => {
  currentActivityTab.value = 'mediaComments';
  tabCardRef.value?.scrollIntoView({behavior: 'smooth', block: 'start'});
};

/**
 * 全屏播放 -> 详情（评论）
 */
const showDetail = () => {
  immersive.value = false;
  window.scrollTo({top: 0});
};

/**
 * 播放器上的「评论」按钮：打开评论弹层
 * 弹层里保留别人的评论，底部是写评论入口，评论完仍停留在当前画面
 */
const commentListRef = ref<InstanceType<typeof CommentList> | null>(null);
const commentSheetVisible = ref(false);
const openCommentComposer = () => {
  if (!ensureLogin()) {
    return;
  }
  commentSheetVisible.value = true;
};

/** 评论成功后同步评论数，并刷新已挂载的列表 */
const onCommentPosted = () => {
  const count = Number(mediaData.value.commentCount || 0);
  mediaData.value.commentCount = count + 1;
  commentListRef.value?.refreshComments?.();
};

/**
 * 边听边记：打开笔记弹层时把播放器当前进度一起带进去，
 * 播放器实例在 video_player store 里（VideoPlayer 用的同一个视频元素）
 */
const videoPlayerStore = useVideoPlayerStore();
const noteComposerVisible = ref(false);
const noteTimeInMs = ref(0);
const openNoteComposer = () => {
  if (!ensureLogin()) {
    return;
  }
  const current = videoPlayerStore.videoRef?.currentTime ?? 0;
  noteTimeInMs.value = Number.isFinite(current) && current > 0 ? Math.round(current * 1000) : 0;
  noteComposerVisible.value = true;
};

/**
 * 详情 -> 全屏播放
 */
const showPlayer = () => {
  immersive.value = true;
  window.scrollTo({top: 0});
};

/**
 * 顶部返回：有站内上一页就回来源（专辑/搜索/首页都能进作品详情）。
 *
 * 为什么要改掉原来的 `window.history.length > 1` + `window.history.back()`：
 * 1. history.length 含浏览器外部历史，分享链接在新标签打开时通常已经 >1，
 *    于是 back() 会退出应用落到 about:blank，返回按钮看着"点了就白了"；
 * 2. 直接操作 window.history 绕开 vue-router，栈里记的 back/current 会和实际页面脱节，
 *    后续再点返回就会跳回错误的页面；
 * 3. 只有一条历史时原来什么都不做，返回按钮等于失灵。
 * 现在统一走 vue-router 的判断：没有上一页（深链直开）就回所属专辑，连专辑都拿不到才回首页。
 */
const goBackToAlbum = () => {
  if (window.history.state?.back) {
    router.back();
    return;
  }
  const fallbackAlbumId = route.query.albumId as string;
  if (fallbackAlbumId) {
    router.replace({
      path: '/album/albumDetail',
      query: {
        albumId: fallbackAlbumId,
        albumCreatorMemberId: (route.query.creatorMemberId as string) || '',
      },
    });
    return;
  }
  router.replace('/');
};

/**
 * 点击作者头像/昵称：进入该作者的主播主页（简介、专辑、作品），便于浏览其其他内容。
 * 优先取路由上的作者 ID；路由缺失时回退到作品自带的作者 ID。两者都缺则不跳转，避免落到空主页。
 */
const goStreamer = () => {
  const targetId = creatorMemberId.value || String(mediaData.value?.creatorMemberId || '');
  if (!targetId) {
    return;
  }
  router.push({path: '/streamer/streamerDetail', query: {memberId: targetId}});
};
</script>

<style lang="scss" scoped>
.sound-detail-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--body-bg, #f7f8fa);
  padding-bottom: 1rem;

  /* 沉浸模式：整屏播放，不允许滚动 */
  &.is-immersive {
    height: 100vh;
    min-height: 100vh;
    padding-bottom: 0;
    background: #000;
    overflow: hidden;
  }
}

/* 详情主体：播放器 + 信息区（两种布局共用同一个播放器实例） */
.detail-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

/* 详情态：悬浮「全屏播放」入口，始终可点（做醒目一些，避免找不到） */
.back-fullscreen {
  position: fixed;
  right: 0.75rem;
  bottom: 5.4rem;
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.48rem 0.9rem;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #ff8fc0, #ff5f9e);
  color: #fff;
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.2;
  box-shadow: 0 6px 16px rgba(255, 95, 158, 0.36);
  backdrop-filter: blur(4px);

  &:active {
    transform: scale(0.96);
  }
}

/* ---------- 全屏沉浸播放 ---------- */
.immersive-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  background: #000;
  overflow: hidden;

  :deep(.video-player) {
    height: 100%;
  }

  :deep(video) {
    object-fit: contain;
    background: #000;
  }

  /* 右侧竖排互动栏：抬到标题/主播信息块上方，避免压盖 */
  :deep(.right-bar) {
    bottom: 15.4rem;
    right: 0.7rem;
  }

  /* 顶部返回 / 分享 */
  .stage-top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    /* 抬高到播放器缓冲层(.loading z99)/竖栏(z101)之上，避免整层缓冲提示遮挡顶部返回/分享入口 */
    z-index: 102;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(0.5rem + env(safe-area-inset-top)) 0.75rem 1.6rem;
    background: linear-gradient(to bottom, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0));

    .stage-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border: none;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.35);
      color: #fff;
      backdrop-filter: blur(2px);
    }
  }

  /* 底部标题 / 主播 / 详情入口（抬高一点，避免压住进度条） */
  .stage-bottom {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 6.2rem;
    /* 抬高到播放器缓冲层(.loading z99)之上，避免视频未就绪时作者头像/昵称被缓冲提示挡住 */
    z-index: 102;
    padding: 2.5rem 1rem 0.5rem;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.78), rgba(0, 0, 0, 0));
    color: #fff;

    .stage-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .stage-creator {
      display: flex;
      align-items: center;
      margin-top: 0.5rem;

      .stage-avatar {
        width: 1.7rem;
        height: 1.7rem;
        border-radius: 50%;
        object-fit: cover;
        background: #333;
        flex: none;
        cursor: pointer;
      }

      .stage-name {
        margin-left: 0.5rem;
        font-size: 0.82rem;
        color: rgba(255, 255, 255, 0.92);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1;
        min-width: 0;
        cursor: pointer;
      }

      .stage-follow {
        flex: none;
        margin-left: 0.5rem;
        padding: 0.22rem 0.75rem;
        border: none;
        border-radius: 1rem;
        background: #FF69B4;
        color: #fff;
        font-size: 0.75rem;
        line-height: 1.4;

        &.followed {
          background: rgba(255, 255, 255, 0.22);
        }
      }
    }

    .stage-detail {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      width: 100%;
      margin-top: 0.6rem;
      padding: 0.45rem 0.7rem;
      border: none;
      border-radius: 1rem;
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
      font-size: 0.78rem;
    }
  }
}

/* 加载骨架 */
.detail-skeleton {
  padding: 0.75rem;

  .skeleton-play {
    width: 100%;
    aspect-ratio: 16 / 10;
    border-radius: 0.5rem;
    background: linear-gradient(90deg, #eceff3 25%, #f5f7fa 37%, #eceff3 63%);
    background-size: 400% 100%;
    animation: skeleton-loading 1.2s ease infinite;
  }

  .skeleton-line {
    height: 0.9rem;
    margin-top: 0.75rem;
    border-radius: 0.45rem;
    background: linear-gradient(90deg, #eceff3 25%, #f5f7fa 37%, #eceff3 63%);
    background-size: 400% 100%;
    animation: skeleton-loading 1.2s ease infinite;
  }
}

/* 作品不可见空态：居中提示，避免露出半坏的播放器/信息布局 */
.detail-unavailable {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 3rem 0.75rem;
}

@keyframes skeleton-loading {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}

/* 播放器 */
.player-shell {
  position: relative;
}

/* 付费内容遮罩：说明为什么看不了，并给出开通入口 */
.locked-mask {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 1.2rem;
  text-align: center;
  color: #ffe0ad;
  background: linear-gradient(160deg, rgba(24, 26, 34, 0.94), rgba(48, 38, 18, 0.96));

  &__text {
    font-size: 0.78rem;
    line-height: 1.45;
    color: rgba(255, 255, 255, 0.86);
  }

  &__btn {
    margin-top: 0.2rem;
    padding: 0.3rem 1.1rem;
    border: none;
    border-radius: 1rem;
    font-size: 0.76rem;
    font-weight: 600;
    color: #4a3b1a;
    background: linear-gradient(135deg, #ffe9bd, #ffd08a);
  }
}

/* 详情态播放器右上角的常驻评论按钮 */
.player-comment-fab {
  position: absolute;
  top: 0.6rem;
  right: 0.6rem;
  z-index: 25;
  display: flex;
  align-items: center;
  gap: 0.22rem;
  padding: 0.28rem 0.6rem;
  border: none;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.52);
  color: #fff;
  font-size: 0.72rem;
  line-height: 1.2;
  backdrop-filter: blur(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);

  &:active {
    background: rgba(0, 0, 0, 0.66);
  }
}

/* 边听边记按钮：藏在评论按钮下方，避免两枚按钮抢播放器右上角 */
.player-note-fab {
  top: 2.2rem;
}

.media-play {
  width: 100%;
  aspect-ratio: 16 / 10;
  background: #000;
  overflow: hidden;
  flex: none;
}

/* 标题信息 */
.media-title-card {
  background: #fff;
  padding: 0.75rem 1rem 0.5rem;

  .media-title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--text, #212121);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .media-meta {
    display: flex;
    gap: 0.75rem;
    margin: 0.35rem 0 0;
    font-size: 0.75rem;
    color: var(--text-secondary, #969799);
  }

  /* 互动操作条 */
  .media-actions {
    display: flex;
    align-items: center;
    margin-top: 0.6rem;
    padding-top: 0.5rem;
    border-top: 1px solid var(--border, #f2f3f5);

    .action {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.22rem;
      padding: 0.35rem 0;
      border: none;
      background: transparent;
      color: var(--text-secondary, #646566);
      font-size: 0.78rem;
      line-height: 1;

      &.active {
        color: #FF69B4;
      }

      &:active {
        opacity: 0.7;
      }
    }
  }
}

/* 主播信息 */
.up-container {
  display: flex;
  align-items: center;
  background: #fff;
  padding: 0.6rem 1rem 0.75rem;

  .up-face {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    overflow: hidden;
    background-color: #f0f1f3;
    flex: none;
    cursor: pointer;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .up-info-wrapper {
    flex: 1;
    min-width: 0;
    margin-left: 0.65rem;
    cursor: pointer;

    .up-anchor {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 500;
      color: var(--text, #212121);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .up-count {
      margin: 0.2rem 0 0;
      font-size: 0.72rem;
      color: var(--text-secondary, #969799);

      .up-fans {
        margin-left: 0.75rem;
      }
    }
  }

  .up-followed-container {
    flex: none;
    margin-left: 0.5rem;

    :deep(.van-button) {
      min-width: 4.2rem;
      height: 1.85rem;
      font-size: 0.8rem;
    }
  }
}

/* 简介 / 评论 */
.sound-tab-container {
  margin-top: 8px;
  background: #fff;

  :deep(.van-tabs__wrap) {
    border-bottom: 1px solid var(--border, #f0f1f3);
  }

  :deep(.van-tab) {
    font-size: 14px;
  }

  .tab-body {
    min-height: 192px;
    /* 评论区用白卡承载，浅灰底让卡片边界清楚 */
    background: #f5f7fa;
  }
}
</style>

