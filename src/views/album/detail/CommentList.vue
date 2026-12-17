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
                  <span v-if="item.location">· IP属地 {{ item.location }}</span>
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
        <div class="feedback-popup__title">评价《{{ albumInfo.name }}》</div>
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
        <button class="feedback-submit" :disabled="submitting" @click="submitFeedback">
          {{ submitting ? '发布中...' : '发布评价' }}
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

const route = useRoute();
const router = useRouter();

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
const likeComment = async (item: any) => {
  if (item.__liked) {
    showToast('已经赞过了');
    return;
  }
  try {
    const res = await usePraiseAlbumComment(String(item.id));
    item.praisedCount = res?.data ?? (item.praisedCount || 0) + 1;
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
      location: '匿名',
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
    const commentList = await listAlbumComment(albumCreatorMemberId, albumId, searchParam.toCommentId, searchParam.pageSize);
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
  try {
    await addAlbumComment({
      albumId: albumId,
      creatorMemberId: albumCreatorMemberId,
      location: '匿名',
      content: feedbackText.value.trim() || ({1: '推荐', 2: '一般', 3: '不行'}[feedbackType.value] || ''),
      recommendType: feedbackType.value,
    } as AlbumCommentCreator);
    recommendedType.value = feedbackType.value;
    feedbackVisible.value = false;
    feedbackText.value = '';
    showToast('评价已发布');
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
.album-comment-list-container {
  height: 100%;
  margin-bottom: 4rem;
  padding: 1rem 0.5rem;

  .album-comment-data {
    .comment-msg {
      display: flex;
      flex-direction: row;
      align-items: flex-start;

      .avatar {
        width: 2rem;
        height: 2rem;
        border-radius: 50%;
        background-color: #dddddd;
        overflow: hidden;
        flex-shrink: 0; // 保持头像大小不变
      }

      .content-wrapper {
        margin-left: 0.8rem; // 设置右侧内容距离头像的间距
        flex: 1;

        .header {
          display: flex;
          align-items: center;

          .name {
            color: #333;
            font-size: $font-size;
            margin-right: 0.2rem;
          }

          .level {
            color: #666;
            font-size: 0.4rem;
            margin-right: 0.2rem;
          }

          .van-tag {
            font-size: 0.7rem;
            margin-left: 0.2rem;
            display: inline-block;
          }
        }

        .info {
          color: #999;
          font-size: 0.75rem;
          margin-top: 0.3rem;
        }

        .content {
          margin-top: 0.3rem;
          color: #333;
          line-height: 1.5;
          font-size: $font-size;
        }

        .actions {
          display: flex;
          align-items: center;
          margin-top: 0.5rem;

          .icon {
            margin-right: 1rem;
            display: flex;
            align-items: center;
            color: #999;
            font-size: $font-size-sm;

            span {
              margin-left: 0.2rem;
            }
          }
        }

        .sub-comments {
          background-color: #f9f9f9;
          padding: 0.5rem;
          border-radius: 0.2rem;
          margin-top: 0.5rem;

          .sub-comment {
            align-items: center;
            margin-bottom: 0.4rem;
            font-size: $font-size-sm;

            .sub-name {
              color: #1e90ff;
              text-decoration: none;
              white-space: nowrap;
              margin-right: 0.2rem;

              .author-tag {
                font-size: $font-size-mini;
                display: inline-block;
                margin-left: 0.2rem;
              }
            }

            .sub-content {
              font-size: $font-size;
              margin-top: 0.3rem;
              color: #333;
              line-height: 1rem;
            }
          }

          .sub-total {
            color: #1e90ff;
            font-size: $font-size;
            margin-top: 0.4rem;
            display: inline-block;
          }
        }
      }
    }
  }
}


.album-comment-statistic-info {
  margin-bottom: 0.6rem;
}

.comment-card {
  background: #fff;
  border-radius: 0.8rem;
  padding: 0.8rem 0.75rem;
  margin-bottom: 0.55rem;
  border: 1px solid rgba(240, 242, 245, 0.9);
  box-shadow: 0 0.12rem 0.5rem rgba(31, 45, 61, 0.04);

  &__head {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  &__avatar {
    width: 1.7rem;
    height: 1.7rem;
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
    gap: 0.25rem;
    overflow: hidden;
  }

  &__name {
    font-size: 0.76rem;
    font-weight: 600;
    color: #1f2329;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__level {
    flex: none;
    padding: 0 0.2rem;
    border-radius: 0.15rem;
    background: #f6f7f9;
    border: 1px solid #eceef2;
    color: #b08d57;
    font-size: 0.5rem;
    line-height: 1.5;
  }

  &__author {
    flex: none;
    padding: 0 0.2rem;
    border-radius: 0.15rem;
    background: #fff1ea;
    color: #ee5b3f;
    font-size: 0.5rem;
    line-height: 1.5;
  }

  &__time {
    margin-top: 0.15rem;
    color: #9aa0a8;
    font-size: 0.58rem;
  }

  &__rating {
    flex: none;
    align-self: flex-start;
    margin-top: 0.05rem;
    padding: 0.02rem 0.32rem;
    border-radius: 0.5rem;
    font-size: 0.55rem;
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
    margin-top: 0.5rem;
    color: #303540;
    font-size: 0.74rem;
    line-height: 1.62;
    word-break: break-word;

    /* 自己发言套了装扮气泡：文字要翻白，气泡才有对比度 */
    &.is-bubble {
      display: inline-block;
      max-width: 92%;
      margin-top: 0.45rem;
      padding: 0.42rem 0.6rem;
      border-radius: 0.62rem 0.62rem 0.62rem 0.12rem;
      color: #fff;
      box-shadow: 0 0.08rem 0.22rem rgba(31, 35, 41, 0.12);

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
    gap: 1.1rem;
    margin-top: 0.5rem;
    padding-top: 0.45rem;
    border-top: 1px solid #f4f5f7;

    .action {
      display: inline-flex;
      align-items: center;
      gap: 0.16rem;
      color: #9aa0a8;
      font-size: 0.6rem;
      cursor: pointer;

      .van-icon {
        font-size: 0.72rem;
      }

      &.active {
        color: #ee5b3f;
      }
    }
  }

  &__replies {
    margin-top: 0.55rem;
    padding: 0.5rem 0.55rem;
    border-radius: 0.5rem;
    background: #f7f8fa;
  }
}

.reply-item {
  & + & {
    margin-top: 0.45rem;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }

  &__name {
    color: #3b6fb6;
    font-size: 0.62rem;
    font-weight: 600;
    text-decoration: none;
  }

  &__author {
    padding: 0 0.16rem;
    border-radius: 0.15rem;
    background: #fff1ea;
    color: #ee5b3f;
    font-size: 0.48rem;
    line-height: 1.5;
  }

  &__content {
    margin-top: 0.12rem;
    color: #5b6270;
    font-size: 0.66rem;
    line-height: 1.55;
  }
}

.reply-more {
  display: inline-flex;
  align-items: center;
  margin-top: 0.4rem;
  color: #3b6fb6;
  font-size: 0.6rem;
  text-decoration: none;

  .van-icon {
    font-size: 0.55rem;
  }
}
// 弹层遮罩直接显示，避免在浮层容器内被动画卡住
:global(.feedback-overlay) {
  opacity: 1;
  transition: none;
}

.feedback-popup {
  padding: 1rem 0.9rem calc(1rem + env(safe-area-inset-bottom));
  background: #fff;

  &__title {
    font-size: 0.88rem;
    font-weight: 600;
    color: #1f2329;
    text-align: center;
    margin-bottom: 0.8rem;
  }

  &__types {
    display: flex;
    gap: 0.45rem;
    margin-bottom: 0.7rem;
  }

  &__input {
    background: #f5f6f8;
    border-radius: 0.55rem;
    margin-bottom: 0.8rem;

    :deep(.van-field__control) {
      font-size: 0.72rem;
      line-height: 1.6;
    }
  }
}

.feedback-submit {
  width: 100%;
  height: 2.3rem;
  border: none;
  border-radius: 1.15rem;
  background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
  color: #fff;
  font-size: 0.78rem;
  font-weight: 600;
  box-shadow: 0 0.25rem 0.7rem rgba(238, 91, 63, 0.28);

  &:disabled {
    opacity: 0.7;
  }
}

.feedback-type {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  height: 2rem;
  border: 1px solid #e6e8ec;
  border-radius: 1rem;
  background: #f7f8fa;
  color: #5c6470;
  font-size: 0.7rem;
  font-weight: 500;

  .van-icon {
    font-size: 0.75rem;
  }

  &.is-active {
    color: var(--type-color, #ee5b3f);
    border-color: var(--type-color, #ee5b3f);
    background: #fff;
    font-weight: 600;
  }
}
</style>