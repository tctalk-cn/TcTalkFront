<template>
  <div class="album-comment-list-container">
    <div class="album-comment-statistic-info">
      <CommentStatisticCard :total-comments="route.query.commentCount as string"
                            :recommend-percent="route.query.recommendPercent as string"
                            :average-percent="route.query.averagePercent as string"
                            :poor-percent="route.query.poorPercent as string"
                            :recommended-type="albumComment?.recommendType"
                            @feedbackHandler="feedbackHandler"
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
                  <span class="comment-card__name">{{ item.commentNickname }}</span>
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

            <div class="comment-card__content">
              <van-text-ellipsis :content="item.content" expand-text="展开" collapse-text="收起" rows="3"/>
            </div>

            <div class="comment-card__actions">
              <span class="action" :class="{active: item.praisedCount>0}">
                <van-icon name="good-job-o"/>{{ item.praisedCount || '赞' }}
              </span>
              <span class="action">
                <van-icon name="share-o"/>{{ item.shareCount || '分享' }}
              </span>
              <span class="action" @click="replayClick(item.id,item.commentMemberId,item.commentNickname,0)">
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
  </div>

</template>
<script setup lang="ts">
import {onMounted, ref} from "vue";
import {formatDateTime} from "@/utils/date_utils.js";
import {useAlbumStore} from "@/stores/album_store.js";
import {useRoute, useRouter} from "vue-router";
import CommentStatisticCard from "@/components/common/CommentStatisticCard.vue";
import {AlbumComment} from "@/models/album_comment.js";
import {storeToRefs} from "pinia";

const route = useRoute();
const router = useRouter();

const ratingText = (type: number) => ({1: '推荐', 2: '一般', 3: '不行'}[type] || '');

const {defaultAvatar} = storeToRefs(useAlbumStore());

const {listAlbumComment, queryAlbumComment} = useAlbumStore();
const albumId = route.query.albumId as string;
const albumName = route.query.albumName as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;

const albumComments = ref<Array<AlbumComment>>([]);
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const albumComment = ref(null);
const searchParam = {
  toCommentId: "0",
  pageSize: 6,
};
// 回复
const replayPopupVisible = ref<boolean>(false);
const replayMsg = ref<string>();
const replayPlaceHolder = ref<string>();
const replayToComment = ref<string>();
const relayMemberId = ref<string>();
const relayNickname = ref<string>();
const parentReplay = ref<number>();
const commentPopupVisible = ref(false);
const replayClick = (commentId: string, relayToMemberId: string, relayToNickname: string, parentReplayId: number) => {
  replayPopupVisible.value = true;
  replayPlaceHolder.value = "回复 @" + relayToNickname + ":";
  relayMemberId.value = relayToMemberId;
  relayNickname.value = relayToNickname;
  replayToComment.value = commentId;
  parentReplay.value = parentReplayId;
}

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

const feedbackHandler = (recommendType) => {
  router.push({
    path: '/creative/editAlbumComment',
    query: {
      albumCreatorMemberId: albumCreatorMemberId,
      albumId: albumId,
      albumName: albumName,
      recommendType: recommendType
    }
  })
}

// 初始化加载
onMounted(async () => {
  albumComment.value = await queryAlbumComment(albumCreatorMemberId, albumId);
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
</style>