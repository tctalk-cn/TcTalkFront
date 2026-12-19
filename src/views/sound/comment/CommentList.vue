<template>
  <div class="comment-list-container">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          :finished-text="mediaComments.length ? '没有更多了' : ''"
          @load="loadCommentData('load')"
      >
        <van-empty v-if="finished && !mediaComments.length" image="search" description="还没有评论，来说两句吧"/>
        <div v-for="item in mediaComments" :key="item.id" class="comment-msg">
          <div class="avatar">
            <img :src="commentAvatar(item)" :alt="item.commentNickname" @error="onAvatarError"/>
          </div>
          <div class="content-wrapper">
            <div class="header">
              <div class="name">{{ item.commentNickname }}</div>
              <div class="level" v-if="item.commentMemberLevelName">{{ item.commentMemberLevelName }}</div>
              <span class="badge-author" v-if="item.commentMemberId===mediaCreatorMemberId">作者</span>
            </div>
            <div class="info">
              日期：{{ formatDateTime(item.createTime, "yyyy-MM-dd HH:mm") }}
              &nbsp;&nbsp;<IpLocationLabel :location="item.location"/>
            </div>
            <div class="content" v-if="item.content">
              <van-text-ellipsis :content="item.content" expand-text="展开" collapse-text="收起" rows="3"/>
            </div>
            <div class="comment-images" v-if="imageList(item).length">
              <img
                  v-for="(url, imageIndex) in imageList(item)"
                  :key="url"
                  :src="url"
                  class="comment-images__item"
                  alt="评论图片"
                  @click="previewImages(imageList(item), imageIndex)"
              />
            </div>
            <div class="actions">
              <van-icon name="good-job-o" class="icon" size="15">
              <span v-if="item.praisedCount>0">
                {{ item.praisedCount }}
              </span>
              </van-icon>
              <van-icon name="share-o" class="icon" size="15">
               <span v-if="item.shareCount>0">
                {{ item.shareCount }}
              </span>
              </van-icon>
              <van-icon name="comment-o" size="15"
                        @click="replayClick(item.id,item.commentMemberId,item.commentNickname,0)">
              </van-icon>
            </div>
            <!-- 子评论列表 -->
            <div class="sub-comments" v-if="item.replies && item.replies.length > 0">
              <div class="sub-comments__head">
                <van-icon name="chat-o"/>
                <span>全部回复</span>
                <em v-if="item.commentCount">{{ item.commentCount }}</em>
              </div>
              <div v-for="(reply, replyIndex) in item.replies" :key="replyIndex" class="sub-comment">
                <div class="sub-comment__meta">
                  <router-link :to="reply.relayMemberId===mediaCreatorMemberId?'/creative/center':'/otherProfile'"
                               class="sub-name">
                    {{ reply.relayNickname }}
                  </router-link>
                  <span class="badge-author" v-if="reply.relayMemberId===mediaCreatorMemberId">作者</span>
                </div>
                <div class="sub-content">
                  <van-text-ellipsis :content="reply.replayContent" expand-text="展开" collapse-text="收起" rows="3"/>
                </div>
              </div>
              <router-link to="/replaylist" class="sub-total" v-if="item.commentCount>3">
                查看全部 {{ item.commentCount }} 条回复
                <van-icon name="arrow"/>
              </router-link>
            </div>
          </div>
        </div>
      </van-list>
    </van-pull-refresh>
    <!-- 底部输入入口 -->
    <div class="comment-input-container" v-if="!hideComposerEntry">
      <div class="comment-trigger" @click="openComposer">
        <van-icon name="edit" class="comment-trigger__icon"/>
        <span class="comment-trigger__placeholder">善语结善缘，恶语伤人心</span>
      </div>
      <button type="button" class="comment-trigger__send" @click="openComposer">
        <van-icon name="chat-o"/>
      </button>
    </div>
    <!-- 评论编辑弹层（抽成独立组件，播放器上的评论按钮也复用同一个） -->
    <CommentComposer
        v-model:show="commentPopupVisible"
        :media-id="mediaId"
        :media-creator-member-id="mediaCreatorMemberId"
        @success="loadCommentData('refresh')"
    />
    <!-- 底部弹出-回复 -->
    <van-popup
        v-model:show="replayPopupVisible"
        position="bottom"
        :style="{ height: '55%' }">
      <div class="pop-replay-container">
        <van-field
            v-model="replayMsg"
            rows="8"
            maxlength="512"
            show-word-limit
            :placeholder="replayPlaceHolder"
            type="textarea"
        />
        <div class="pop-replay-input-icons">
          <label class="forward-to">
            <input type="radio" name="radio" class="radio" value=""/>
            转到动态
          </label>
          <van-icon name="notes-o"/>
          <van-icon name="">@</van-icon>
          <van-icon name="location-o"/>
          <van-icon name="photo-o"/>
          <van-icon name="add-o"/>
          <van-button class="replay-button" size="mini" color="#ff6034" @click="publishReplay">发布</van-button>
        </div>
      </div>
    </van-popup>
  </div>

</template>
<script setup lang="ts">
import {ref} from "vue";
import {showImagePreview, showToast} from "vant";
import {useVideoStore} from "@/stores/video_store.ts";
import {MediaComment} from "@/models/media_comment.ts";
import {formatDateTime} from "@/utils/date_utils.ts";
import {MediaReplayCreator} from "@/models/media_replay.ts";
import nofaceImage from "@/assets/images/noface.gif";
import CommentComposer from "@/views/sound/comment/CommentComposer.vue";
import IpLocationLabel from "@/components/common/IpLocationLabel.vue";
import {useCommentLocationStore} from "@/stores/comment_location_store.ts";

const {listComment, addReplay} = useVideoStore();
/** 属地展示偏好：列表渲染和发布回复共用同一个，保证「看到什么」和「发出去什么」一致 */
const commentLocation = useCommentLocationStore();
const props = defineProps<{
  mediaId: string,
  mediaCreatorMemberId: string,
  /** 嵌在评论弹层里时隐藏底部输入条，由弹层自己提供入口 */
  hideComposerEntry?: boolean,
}>();
const mediaComments = ref<Array<MediaComment>>([]);
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
// 评论请求串行化控制：避免 van-list 自动 load 与发布后的 refresh 并发请求同一页
const commentLoading = ref(false);
let commentReqSeq = 0;
// 按 id 去重，接口重复返回或并发追加时不会渲染出重复条目
const dedupeComments = (list: Array<MediaComment>) => {
  const seen = new Set<string>();
  return list.filter(item => {
    if (seen.has(item.id)) {
      return false;
    }
    seen.add(item.id);
    return true;
  });
};
// 用户未设置头像时，接口返回空串，统一兜底默认头像
const commentAvatar = (item: MediaComment) => item.commentAvatarUrl || nofaceImage;
const onAvatarError = (event: Event) => {
  const img = event.target as HTMLImageElement;
  if (img && img.src !== nofaceImage) {
    img.src = nofaceImage;
  }
};
const searchParam = {
  beginCommentId: "0",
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

const publishReplay = async () => {
  addReplay({
        mediaId: props.mediaId,
        creatorMemberId: props.mediaCreatorMemberId,
        // 属地跟随用户的展示偏好：隐藏模式下不暴露位置，交给后端兜底
        location: commentLocation.publishLocation,
        commentId: replayToComment.value,
        replayContent: replayMsg.value,
      } as MediaReplayCreator
  ).then((res) => {
    replayMsg.value = "";
    replayPopupVisible.value = false;
    loadCommentData('refresh');
  });
}

const loadCommentData = async (type: 'load' | 'refresh' = 'refresh') => {
  // 刷新请求在途时，van-list 会因为 finished 变化再次触发 load，
  // 而 refresh 已把游标重置为 0，重复请求会把同一页再追加一遍（表现为一条评论显示两条）
  if (type === 'load' && commentLoading.value) {
    loading.value = false;
    return;
  }
  const seq = ++commentReqSeq;
  commentLoading.value = true;
  const beginCommentId = type === 'refresh' ? '0' : searchParam.beginCommentId;
  try {
    // 数据加载
    const commentList = await listComment(props.mediaCreatorMemberId, props.mediaId, 3, beginCommentId, searchParam.pageSize);
    // 已有更新的请求（例如加载过程中用户下拉刷新），丢弃本次结果
    if (seq !== commentReqSeq) {
      return;
    }
    if (!commentList || commentList.length === 0) {
      if (type === 'refresh') {
        mediaComments.value = [];
      }
      finished.value = true;  // 确保没有数据时停止加载
      return;
    }
    mediaComments.value = type === 'refresh'
        ? dedupeComments(commentList)
        : dedupeComments(mediaComments.value.concat(commentList));

    searchParam.beginCommentId = commentList[commentList.length - 1].id;
    finished.value = commentList.length < searchParam.pageSize;
  } catch (e) {
    if (seq === commentReqSeq) {
      finished.value = true;
      showToast('评论加载失败，请稍后重试');
    }
  } finally {
    if (seq === commentReqSeq) {
      commentLoading.value = false;
      loading.value = false;
      refreshing.value = false;
    }
  }
};

// 刷新
const onRefresh = () => {
  refreshing.value = true;
  // 重新加载
  loadCommentData('refresh');
};

const openComposer = () => {
  commentPopupVisible.value = true;
};

// 供播放器上的「评论」按钮直接唤起输入框
defineExpose({openComposer, refreshComments: () => loadCommentData('refresh')});

/**
 * 解析评论图片
 */
const imageList = (item: MediaComment) => {
  if (!item.imageUrls) {
    return [];
  }
  return item.imageUrls.split(',').filter(url => !!url);
};

const previewImages = (urls: string[], index: number) => {
  showImagePreview({images: urls, startPosition: index, closeable: true});
};

</script>
<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px：主评论正文 14px、子回复 13px、辅助 11.5~12px */
.comment-list-container {
  height: 100%;
  margin-bottom: 16px;

  .comment-msg {
    display: flex;
    flex-direction: row; // 将布局改为水平
    align-items: flex-start;
    margin: 0 12px 10px;
    padding: 14px;
    background: #fff;
    border: 1px solid #eceef2;
    border-radius: 14px;
    box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);

    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background-color: #eef1f5;
      overflow: hidden;
      flex-shrink: 0; // 保持头像大小不变

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .content-wrapper {
      margin-left: 10px; // 设置右侧内容距离头像的间距
      flex: 1;
      min-width: 0;

      .header {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow: hidden;

        .name {
          color: #1f2329;
          font-size: 14px;
          font-weight: 600;
          max-width: 60%;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }

        .level {
          flex: none;
          padding: 0 6px;
          border-radius: 5px;
          background: #f6f7f9;
          border: 1px solid #eceef2;
          color: #b08d57;
          font-size: 11px;
          line-height: 1.7;
        }
      }

      /* 作者标：主评论与子回复共用 */
      .badge-author {
        flex: none;
        padding: 0 6px;
        border-radius: 5px;
        background: #fff1ea;
        color: #ee5b3f;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.7;
      }

      .info {
        margin-top: 5px;
        color: #9aa0a8;
        font-size: 11.5px;
      }

      .content {
        margin-top: 8px;
        color: #303540;
        line-height: 1.7;
        font-size: 14px;
        word-break: break-word;
      }

      .comment-images {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;

        &__item {
          width: 78px;
          height: 78px;
          object-fit: cover;
          border-radius: 10px;
          background: #f4f5f8;
          cursor: zoom-in;
        }
      }

      .actions {
        display: flex;
        align-items: center;
        gap: 22px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid #f4f5f7;

        .icon {
          display: inline-flex;
          align-items: center;
          color: #9aa0a8;
          font-size: 14px;
          -webkit-tap-highlight-color: transparent;

          span {
            margin-left: 4px;
            font-size: 12px;
          }

          &:active {
            color: #ee5b3f;
          }
        }
      }

      /* 子回复区：浅灰卡片 + 头部计数 + 逐条虚线分隔 */
      .sub-comments {
        margin-top: 12px;
        padding: 12px;
        background: #f7f8fa;
        border-radius: 10px;

        &__head {
          display: flex;
          align-items: center;
          gap: 5px;
          padding-bottom: 9px;
          margin-bottom: 10px;
          border-bottom: 1px dashed #e4e7ec;
          color: #8b929e;
          font-size: 11.5px;
          font-weight: 600;

          .van-icon {
            font-size: 12px;
          }

          em {
            font-style: normal;
            color: #ee5b3f;
          }
        }

        .sub-comment {
          padding-bottom: 10px;
          margin-bottom: 10px;
          border-bottom: 1px dashed #e9ebef;

          &:last-of-type {
            padding-bottom: 0;
            margin-bottom: 0;
            border-bottom: none;
          }

          &__meta {
            display: flex;
            align-items: center;
            gap: 6px;
            overflow: hidden;
          }

          .sub-name {
            color: #3b6fb6;
            font-size: 12.5px;
            font-weight: 600;
            text-decoration: none;
            max-width: 70%;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
          }

          .sub-content {
            margin-top: 4px;
            color: #4e5461;
            font-size: 13px;
            line-height: 1.65;

            :deep(.van-text-ellipsis__action) {
              color: #ee5b3f;
              font-size: 12.5px;
            }
          }
        }

        .sub-total {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          margin-top: 10px;
          color: #3b6fb6;
          font-size: 12.5px;
          font-weight: 600;
          text-decoration: none;

          .van-icon {
            font-size: 11px;
          }
        }
      }
    }
  }

  /* 底部输入入口 */
  .comment-input-container {
    position: sticky;
    bottom: 0;
    z-index: 2;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px 10px;
    background-color: #fff;
    box-shadow: 0 -4px 10px rgba(23, 28, 38, 0.04);
  }

  .comment-trigger {
    flex: 1;
    min-width: 0;
    height: 38px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 14px;
    border-radius: 19px;
    background-color: #f4f5f8;
    color: #9aa4b2;
    font-size: 13px;
    cursor: text;
    transition: background-color 0.2s;

    &:hover {
      background-color: #eef0f4;
    }

    &__icon {
      flex: none;
      font-size: 14px;
      color: #b6bdc9;
    }

    &__placeholder {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }

  .comment-trigger__send {
    flex: none;
    width: 38px;
    height: 38px;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 17px;
    background: linear-gradient(135deg, #ff8fc0, #ff5f9e);
    box-shadow: 0 3px 8px rgba(255, 95, 158, 0.28);
    cursor: pointer;
    transition: transform 0.15s;

    &:active {
      transform: scale(0.94);
    }
  }

}

/* 回复弹层 */
.pop-replay-container {
  height: 100%;
  overflow: hidden;
  position: relative;

  .pop-replay-input-icons {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 0 16px;
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    background-color: #fff;
    margin-bottom: 4px;

    .forward-to {
      font-size: 13px;
      color: #333;
    }

    .replay-button {
      margin-left: auto;
    }
  }
}
</style>
