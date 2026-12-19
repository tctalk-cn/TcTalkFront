<template>
  <div class="album-comment-list-container">
    <div class="album-comment-statistic-info">
      <CommentStatisticCard :total-comments="albumInfo.commentCount"
                            :recommend-percent="albumInfo.recommendPercent"
                            :average-percent="albumInfo.averagePercent"
                            :poor-percent="albumInfo.poorPercent"
                            :recommended-type="recommendedType"
                            :readonly="isOwnAlbum"
                            @feedback-handler="feedbackHandler"
      />
    </div>
    <div class="album-comment-data">
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <van-list
            v-model:loading="loading"
            :finished="finished"
            finished-text="没有更多了"
            @load="loadCommentData('load')"
        >
          <div v-for="(item) in albumComments" :key="item.id" class="comment-card">
            <div class="comment-card__head">
              <img class="comment-card__avatar" :src="item.commentAvatarUrl||defaultAvatar" :alt="item.commentNickname"/>
              <div class="comment-card__who">
                <div class="comment-card__name-row">
                  <span class="comment-card__name">{{ item.commentNickname || '听友' }}</span>
                  <span class="comment-card__level" v-if="item.commentMemberLevelName">{{ item.commentMemberLevelName }}</span>
                  <span class="comment-card__author" v-if="item.commentMemberId===albumCreatorMemberId">作者</span>
                </div>
                <div class="comment-card__time">
                  {{ formatDateTime(item.createTime, "yyyy-MM-dd HH:mm") }}
                  <IpLocationLabel :location="item.location" prefix="· IP属地 "/>
                </div>
              </div>
              <span v-if="item.recommendType" class="comment-card__rating" :class="'is-' + item.recommendType">
                {{ ratingText(item.recommendType) }}
              </span>
            </div>

            <!-- 自己的评论可以套用「个性装扮 - 聊天气泡」，别人的保持普通样式 -->
            <div
                class="comment-card__content"
                :class="{'is-bubble': bubbleStyleFor(item)}"
                :style="bubbleStyleFor(item)"
            >
              <van-text-ellipsis :content="item.content" expand-text="展开" collapse-text="收起" rows="3"/>
            </div>

            <div class="comment-card__actions">
              <span class="action" :class="{active: item.__liked}" @click="likeComment(item)">
                <van-icon :name="item.__liked ? 'good-job' : 'good-job-o'"/>{{ item.praisedCount || '赞' }}
              </span>
              <span class="action" @click="shareComment(item)">
                <van-icon name="share-o"/>{{ item.shareCount || '分享' }}
              </span>
              <span class="action" v-if="!isOwnAlbum && !isMyComment(item)" @click="replayClick(item.id,item.commentMemberId,item.commentNickname || '听友',0)">
                <van-icon name="comment-o"/>回复
              </span>
            </div>

            <!-- 子评论列表 -->
            <div class="comment-card__replies" v-if="item.replies && item.replies.length > 0">
              <div v-for="(reply, replyIndex) in item.replies" :key="replyIndex" class="reply-item">
                <div class="reply-item__head">
                  <router-link :to="reply.relayMemberId===albumCreatorMemberId?'/creative/center':'/otherProfile'"
                               class="reply-item__name">
                    {{ reply.relayNickname }}
                  </router-link>
                  <span class="reply-item__author" v-if="reply.relayMemberId===albumCreatorMemberId">作者</span>
                </div>
                <div class="reply-item__content">
                  <van-text-ellipsis :content="reply.replayContent" expand-text="展开" collapse-text="收起" rows="3"/>
                </div>
              </div>
              <router-link to="/replaylist" class="reply-more" v-if="item.commentCount>3">
                共 {{ item.commentCount }} 条回复
                <van-icon name="arrow"/>
              </router-link>
            </div>
          </div>
        </van-list>
      </van-pull-refresh>
    </div>

    <!-- 回复评论 -->
    <van-popup v-model:show="replayPopupVisible" teleport="body" position="bottom" round overlay-class="feedback-overlay" :style="{maxHeight:'70%', transform:'none'}">
      <div class="feedback-popup">
        <div class="feedback-popup__title">回复 {{ replayToNickname }}</div>
        <van-field
            v-model="replayMsg"
            type="textarea"
            rows="3"
            maxlength="200"
            show-word-limit
            autosize
            :placeholder="replayPlaceHolder || '说点什么...'"
            class="feedback-popup__input"
        />
        <button class="feedback-submit" :disabled="submittingReply" @click="submitReply">
          {{ submittingReply ? '发送中...' : '发送回复' }}
        </button>
      </div>
    </van-popup>

    <!-- 发表评价 -->
    <van-popup v-model:show="feedbackVisible" teleport="body" position="bottom" round overlay-class="feedback-overlay" :style="{maxHeight:'70%', transform:'none'}">
      <div class="feedback-popup">
        <div class="feedback-popup__title">
          {{ recommendedType ? `修改对《${albumInfo.name}》的评价` : `评价《${albumInfo.name}》` }}
        </div>
        <div class="feedback-popup__types">
          <button v-for="item in feedbackOptions"
                  :key="item.type"
                  class="feedback-type"
                  :class="{'is-active': feedbackType === item.type}"
                  :style="feedbackType === item.type ? {'--type-color': item.color} : undefined"
                  @click="feedbackType = item.type">
            <van-icon :name="item.icon"/>
            <span>{{ item.label }}</span>
          </button>
        </div>
        <van-field
            v-model="feedbackText"
            type="textarea"
            rows="3"
            maxlength="200"
            show-word-limit
            autosize
            placeholder="说说你的理由，帮助更多听友（选填）"
            class="feedback-popup__input"
        />
        <!-- 定位开关：发评价时默认带上当前城市，点一下变成不显示位置 -->
        <div class="feedback-popup__location">
          <button
              type="button"
              class="feedback-location"
              :class="{'is-off': !commentLocation.attachLocation}"
              @click="toggleComposerLocation"
          >
            <van-icon :name="commentLocation.attachLocation ? 'location-o' : 'location'" size="0.66rem"/>
            <span class="feedback-location__text">{{ composerLocationLabel }}</span>
          </button>
        </div>
        <button class="feedback-submit" :disabled="submitting" @click="submitFeedback">
          {{ submitting ? '提交中...' : (recommendedType ? '修改评价' : '发布评价') }}
        </button>
      </div>
    </van-popup>
  </div>

</template>
<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {formatDateTime} from "@/utils/date_utils.js";
import {useAlbumStore} from "@/stores/album_store.js";
import {useRoute, useRouter} from "vue-router";
import CommentStatisticCard from "@/components/common/CommentStatisticCard.vue";
import {AlbumComment, AlbumCommentCreator} from "@/models/album_comment.js";
import {storeToRefs} from "pinia";
import {showToast} from "vant";
import {usePraiseAlbumComment, useAddAlbumCommentReplay} from "@/api/creation/album_comment_api.ts";
import {useProfileStore} from "@/stores/member_store.js";
import {useDressStore} from "@/stores/dress_store.ts";
import IpLocationLabel from "@/components/common/IpLocationLabel.vue";
import {useCommentLocationStore} from "@/stores/comment_location_store.ts";
import {useLocationStore} from "@/stores/location_store.ts";

const route = useRoute();
const router = useRouter();
/** 属地展示偏好：评论与回复发布时都按用户选的口径上送 */
const commentLocation = useCommentLocationStore();
const userLocation = useLocationStore();
/** 定位按钮文案：关掉时明确写「不显示位置」，开着但没解析出来给占位，避免空白 */
const composerLocationLabel = computed(() => {
  if (!commentLocation.attachLocation) return '不显示位置';
  return commentLocation.attachLabel || '定位中…';
});
const toggleComposerLocation = () => {
  commentLocation.toggleAttach();
  if (commentLocation.attachLocation && !commentLocation.attachLabel) {
    void userLocation.resolve();
  }
  showToast(commentLocation.attachLocation ? '发布后会显示所在城市' : '已关闭定位，发布不带地区');
};

const ratingText = (type: number) => ({1: '推荐', 2: '一般', 3: '不行'}[type] || '');

const {defaultAvatar, albumInfo} = storeToRefs(useAlbumStore());
const albumStore = useAlbumStore();
const {memberInfo} = storeToRefs(useProfileStore());
const currentMemberId = computed(() => String(memberInfo.value?.id || ''));
// 自己的评论不给回复入口，只有别人可以对我的评论回复
const isMyComment = (item: any) => !!currentMemberId.value && String(item.commentMemberId) === currentMemberId.value;

// 聊天气泡装扮：只作用于自己的评论，别人的评论仍是普通文本块
const dress = useDressStore();
const {bubbleItem} = storeToRefs(dress);
const bubbleStyleFor = (item: any): Record<string, string> => {
  const b = bubbleItem.value;
  if (!b || b.id === 'bubble-none' || !isMyComment(item)) return {};
  return {background: `linear-gradient(135deg, ${b.color} 0%, ${b.color2 || b.color} 100%)`};
};

const {listAlbumComment, queryAlbumComment, addAlbumComment} = useAlbumStore();
const albumId = route.query.albumId as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;
// 专辑是不是自己的：是则本页只读，不给「推荐 / 一般 / 不行」和回复入口
// （后端 /album/comment/add 已拦截作者评价自己的专辑，这里同步隐藏，避免点了才报错）
const isOwnAlbum = computed(() => !!currentMemberId.value && currentMemberId.value === String(albumCreatorMemberId));
// 专辑名称等展示数据统一从 store 取，URL 只保留 albumId / albumCreatorMemberId
const albumName = computed(() => albumInfo.value?.name || '');

const albumComments = ref<Array<AlbumComment>>([]);
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const albumComment = ref(null);
// 当前用户已发表过的推荐态度（1 推荐 / 2 一般 / 3 不行）
const recommendedType = ref<number | undefined>();
// 发表评价弹层
const feedbackVisible = ref(false);
const feedbackType = ref<number>(1);
const feedbackText = ref('');
const submitting = ref(false);
const feedbackOptions = [
  {type: 1, label: '推荐', icon: 'good-job-o', color: '#ee5b3f'},
  {type: 2, label: '一般', icon: 'smile-o', color: '#f0b429'},
  {type: 3, label: '不行', icon: 'warning-o', color: '#8a9099'},
];
const searchParam = {
  toCommentId: "0",
  pageSize: 6,
};
// 回复
const replayPopupVisible = ref<boolean>(false);
const replayMsg = ref('');
const replayPlaceHolder = ref<string>();
const replayToComment = ref<string>();
const relayMemberId = ref<string>();
const relayNickname = ref<string>();
const parentReplay = ref<number>();
const replayToNickname = ref<string>('');
const submittingReply = ref(false);
const replayClick = (commentId: string, relayToMemberId: string, relayToNickname: string, parentReplayId: number) => {
  replayPopupVisible.value = true;
  replayPlaceHolder.value = "回复 @" + relayToNickname + ":";
  relayMemberId.value = relayToMemberId;
  relayNickname.value = relayToNickname;
  replayToNickname.value = relayToNickname;
  replayToComment.value = commentId;
  parentReplay.value = parentReplayId;
  replayMsg.value = '';
}

// 点赞
/**
 * 评论点赞：一人一条只能赞一次。
 * 是否已赞由服务端（item.praised）决定，不再只靠本地变量 __liked——
 * 本地变量刷新页面就丢，用户会以为还能再赞一次，实际上后端也应该拒掉重复点赞。
 */
const likeComment = async (item: any) => {
  if (item.praised || item.__liked) {
    showToast('已经赞过了');
    return;
  }
  try {
    const res = await usePraiseAlbumComment(String(item.id));
    const count = res?.data;
    if (typeof count === 'number') {
      item.praisedCount = count;
    }
    item.praised = true;
    item.__liked = true;
  } catch (e) {
    console.error('点赞失败:', e);
    showToast('点赞失败，请稍后再试');
  }
};

// 分享：复制当前评价链接
const shareComment = async (item: any) => {
  const url = `${location.origin}${location.pathname}#/album/albumDetail/albumCommentList?albumId=${albumId}&albumCreatorMemberId=${albumCreatorMemberId}`;
  try {
    await navigator.clipboard.writeText(url);
    showToast('链接已复制');
  } catch (e) {
    const input = document.createElement('textarea');
    input.value = url;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    showToast('链接已复制');
  }
};

// 发送回复
const submitReply = async () => {
  if (!replayMsg.value.trim()) {
    showToast('回复内容不能为空');
    return;
  }
  submittingReply.value = true;
  try {
    await useAddAlbumCommentReplay({
      albumId: albumId,
      creatorMemberId: albumCreatorMemberId,
      commentId: String(replayToComment.value),
      replayContent: replayMsg.value.trim(),
      location: commentLocation.publishLocation,
      parentReplayId: 0,
    });
    showToast('回复成功');
    replayPopupVisible.value = false;
    replayMsg.value = '';
    await loadCommentData('refresh');
  } catch (e) {
    console.error('回复失败:', e);
    showToast('回复失败，请稍后再试');
  } finally {
    submittingReply.value = false;
  }
};

const loadCommentData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.toCommentId = "0";
    // 重置 finished 状态
    finished.value = false;
  }
  try {
    // 数据加载
    const rawList = await listAlbumComment(albumCreatorMemberId, albumId, searchParam.toCommentId, searchParam.pageSize);
    // praised 是服务端下发的"我是否赞过"，映射到 __liked 统一给模板用；
    // 没有它就只能靠本地状态，刷新后点赞态丢失，用户能重复点赞
    const commentList = (rawList || []).map((item: any) => ({...item, __liked: !!item.praised}));
    if (type === 'refresh') {
      albumComments.value = commentList;
      // 在数据加载完成后再更新 refreshing 状态
      refreshing.value = false;
      if (!commentList || commentList.length < searchParam.pageSize) {
        finished.value = true;
      }
      if (commentList !== null && commentList.length > 0) {
        searchParam.toCommentId = commentList[commentList.length - 1].id;
      }
    } else {
      // 加载更多时，追加到现有的评论列表
      if (commentList && commentList.length > 0) {
        albumComments.value = albumComments.value.concat(commentList);
        // 更新分页起点
        searchParam.toCommentId = commentList[commentList.length - 1].id;
        // 检查是否加载完全部数据
        if (commentList.length < searchParam.pageSize) {
          finished.value = true; // 没有更多数据了
        }
      } else {
        finished.value = true; // 没有更多数据了
      }
      // 在数据加载完成后再更新 loading 状态
      loading.value = false;

    }
  } catch (error) {
    console.error('加载评论失败:', error);
    loading.value = false;
    refreshing.value = false;
  }
};

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadCommentData();
};

// 点击推荐 / 一般 / 不行：带出当前选择并打开评价弹层
const feedbackHandler = (recommendType: number) => {
  // 自己的专辑只读，兜底再拦一次（模板已隐藏推荐按钮）
  if (isOwnAlbum.value) {
    showToast('这是你自己的专辑，只能查看听友评价');
    return;
  }
  feedbackType.value = recommendType;
  feedbackVisible.value = true;
};

// 提交评价
const submitFeedback = async () => {
  if (!feedbackType.value) {
    showToast('请选择评价类型');
    return;
  }
  submitting.value = true;
  // 进提交前先记下"之前是否已评价"，成功后据此决定提示是"发布"还是"更新"
  const hadRecommendation = !!recommendedType.value;
  try {
    await addAlbumComment({
      albumId: albumId,
      creatorMemberId: albumCreatorMemberId,
      location: commentLocation.publishLocation,
      content: feedbackText.value.trim() || ({1: '推荐', 2: '一般', 3: '不行'}[feedbackType.value] || ''),
      recommendType: feedbackType.value,
    } as AlbumCommentCreator);
    recommendedType.value = feedbackType.value;
    feedbackVisible.value = false;
    feedbackText.value = '';
    // 同一会员对同一专辑只有一条评价（后端 upsert），第二次起是改评价，提示要跟着改口径
    showToast(hadRecommendation ? '评价已更新' : '评价已发布');
    // 统计卡与列表都刷新，保证推荐值同步
    await albumStore.queryAlbum(albumCreatorMemberId, albumId);
    await loadCommentData('refresh');
    albumComment.value = await queryAlbumComment(albumCreatorMemberId, albumId);
  } catch (e) {
    console.error('发布评价失败:', e);
    showToast('发布失败，请先登录后再试');
  } finally {
    submitting.value = false;
  }
};

// 初始化加载
onMounted(async () => {
  // 直接刷新 URL 时 store 可能为空，兜底拉一次专辑信息，保证统计卡有数据
  if (!albumInfo.value?.id) {
    await albumStore.queryAlbum(albumCreatorMemberId, albumId);
  }
  albumComment.value = await queryAlbumComment(albumCreatorMemberId, albumId);
  recommendedType.value = albumComment.value?.recommendType || undefined;
});

</script>
<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px：昵称 14px、评论正文 14px、辅助 11~12px */
.album-comment-list-container {
  height: 100%;
  margin-bottom: 64px;
  padding: 8px 0 0;
}

.album-comment-statistic-info {
  margin: 0 0 12px;
}

.album-comment-data {
  padding: 0 12px;
}

/* 评论卡：头像 + 昵称/时间 + 右侧评价标；正文 14px 更耐读 */
.comment-card {
  background: #fff;
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 10px;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);

  &__head {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  &__avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    object-fit: cover;
    flex: none;
    background: #eef1f5;
  }

  &__who {
    flex: 1;
    min-width: 0;
  }

  &__name-row {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow: hidden;
  }

  &__name {
    font-size: 14px;
    font-weight: 600;
    color: #1f2329;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__level {
    flex: none;
    padding: 0 6px;
    border-radius: 5px;
    background: #f6f7f9;
    border: 1px solid #eceef2;
    color: #b08d57;
    font-size: 11px;
    line-height: 1.7;
  }

  &__author {
    flex: none;
    padding: 0 6px;
    border-radius: 5px;
    background: #fff1ea;
    color: #ee5b3f;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.7;
  }

  &__time {
    margin-top: 4px;
    color: #9aa0a8;
    font-size: 11.5px;
    line-height: 1.5;
  }

  &__rating {
    flex: none;
    align-self: flex-start;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.7;

    &.is-1 {
      background: #fff1ea;
      color: #ee5b3f;
    }

    &.is-2 {
      background: #fff8e6;
      color: #c9921f;
    }

    &.is-3 {
      background: #f4f5f7;
      color: #8a9099;
    }
  }

  &__content {
    margin-top: 10px;
    color: #303540;
    font-size: 14px;
    line-height: 1.7;
    word-break: break-word;

    /* 自己发言套了装扮气泡：文字要翻白，气泡才有对比度 */
    &.is-bubble {
      display: inline-block;
      max-width: 92%;
      margin-top: 9px;
      padding: 9px 12px;
      border-radius: 12px 12px 12px 3px;
      color: #fff;
      box-shadow: 0 2px 6px rgba(31, 35, 41, 0.12);

      :deep(.van-text-ellipsis) {
        color: #fff;
      }

      :deep(.van-text-ellipsis__action) {
        color: rgba(255, 255, 255, 0.86);
      }
    }
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 20px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #f4f5f7;

    .action {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: #9aa0a8;
      font-size: 12px;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;

      .van-icon {
        font-size: 14px;
      }

      &:active {
        color: #ee5b3f;
      }

      &.active {
        color: #ee5b3f;
      }
    }
  }

  &__replies {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f7f8fa;
  }
}

.reply-item {
  & + & {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px dashed #e9ebef;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__name {
    color: #3b6fb6;
    font-size: 12.5px;
    font-weight: 600;
    text-decoration: none;
  }

  &__author {
    padding: 0 5px;
    border-radius: 5px;
    background: #fff1ea;
    color: #ee5b3f;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1.7;
  }

  &__content {
    margin-top: 4px;
    color: #5b6270;
    font-size: 13px;
    line-height: 1.65;
  }
}

.reply-more {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-top: 10px;
  color: #3b6fb6;
  font-size: 12.5px;
  text-decoration: none;

  .van-icon {
    font-size: 11px;
  }
}

// 弹层遮罩直接显示，避免在浮层容器内被动画卡住
:global(.feedback-overlay) {
  opacity: 1;
  transition: none;
}

.feedback-popup {
  padding: 20px 16px calc(20px + env(safe-area-inset-bottom));
  background: #fff;

  &__title {
    font-size: 16px;
    font-weight: 700;
    color: #1f2329;
    text-align: center;
    margin-bottom: 16px;
  }

  &__types {
    display: flex;
    gap: 8px;
    margin-bottom: 14px;
  }

  &__input {
    background: #f5f6f8;
    border-radius: 12px;
    margin-bottom: 16px;

    :deep(.van-field__control) {
      font-size: 13.5px;
      line-height: 1.6;
    }
  }
}

/* 发评价弹层里的定位开关：与声音评论保持同一套观感，开关状态一眼可辨 */
.feedback-popup__location {
  display: flex;
  justify-content: flex-start;
  margin: 0.5rem 0 0.6rem;
}

.feedback-location {
  display: inline-flex;
  align-items: center;
  gap: 0.16rem;
  height: 1.6rem;
  max-width: 7.2rem;
  padding: 0 0.55rem;
  border: 1px solid #ffd4e6;
  border-radius: 0.8rem;
  background: #fff5fa;
  color: #ff5f9e;
  font-size: 0.66rem;
  line-height: 1;
  cursor: pointer;

  &.is-off {
    border-color: #e8eaf0;
    background: #f6f7fa;
    color: #9aa3b2;

    .feedback-location__text {
      text-decoration: line-through;
    }
  }
}

.feedback-location__text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.feedback-submit {
  width: 100%;
  height: 44px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  box-shadow: 0 6px 16px rgba(238, 91, 63, 0.28);

  &:disabled {
    opacity: 0.7;
  }
}

.feedback-type {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 38px;
  border: 1px solid #e6e8ec;
  border-radius: 999px;
  background: #f7f8fa;
  color: #5c6470;
  font-size: 13px;
  font-weight: 500;
  -webkit-tap-highlight-color: transparent;

  .van-icon {
    font-size: 14px;
  }

  &.is-active {
    color: var(--type-color, #ee5b3f);
    border-color: var(--type-color, #ee5b3f);
    background: #fff;
    font-weight: 600;
  }
}
</style>
