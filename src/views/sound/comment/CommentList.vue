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
        <div v-for="(item,index) in mediaComments" :key="index" class="comment-msg">
          <div class="avatar">
            <img :src=item.commentAvatarUrl :alt="item.commentNickname"/>
          </div>
          <div class="content-wrapper">
            <div class="header">
              <div class="name">{{ item.commentNickname }}</div>
              <div class="level">{{ item.commentMemberLevelName }}</div>
              <van-tag color="#FF69B4"
                       style="font-size: 0.6rem;
                     display: inline-block;
                     margin-left: 0.2rem"
                       v-if="item.commentMemberId===mediaCreatorMemberId">
                作者
              </van-tag>
            </div>
            <div class="info">
              日期：{{ formatDateTime(item.createTime, "yyyy-MM-dd HH:mm") }}
              &nbsp;&nbsp;IP属地：{{ item.location }}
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
              <div v-for="(reply, replyIndex) in item.replies" :key="replyIndex" class="sub-comment">
                <router-link :to="reply.relayMemberId===mediaCreatorMemberId?'/creative/center':'/otherProfile'"
                             class="sub-name">
                  {{ reply.relayNickname }}
                  <van-tag color="#FF69B4"
                           style="font-size: 0.4rem;
                                 display: inline-block;
                                  margin-left: 0.2rem"
                           v-if="reply.relayMemberId===mediaCreatorMemberId">作者
                  </van-tag>
                </router-link>
                <div class="sub-content">
                  <van-text-ellipsis :content="reply.replayContent" expand-text="展开" collapse-text="收起" rows="3"/>
                </div>
              </div>
              <router-link to="/replaylist" class="sub-total" v-if="item.commentCount>3">共{{ item.commentCount }}条回复&nbsp;&gt;
              </router-link>
            </div>
          </div>
        </div>
      </van-list>
    </van-pull-refresh>
    <!-- 底部输入入口 -->
    <div class="comment-input-container">
      <div class="comment-trigger" @click="openComposer">
        <van-icon name="edit" class="comment-trigger__icon"/>
        <span class="comment-trigger__placeholder">善语结善缘，恶语伤人心</span>
      </div>
      <button type="button" class="comment-trigger__send" @click="openComposer">
        <van-icon name="chat-o"/>
      </button>
    </div>
    <!-- 评论编辑弹层 -->
    <van-popup
        v-model:show="commentPopupVisible"
        position="bottom"
        round
        @closed="resetComposer"
    >
      <div class="composer">
        <div class="composer__head">
          <span class="composer__title">发表评论</span>
          <span class="composer__count" :class="{'is-limit': draftText.length >= 512}">{{ draftText.length }}/512</span>
        </div>
        <textarea
            ref="composerInputRef"
            v-model="draftText"
            class="composer__input"
            maxlength="512"
            placeholder="善语结善缘，恶语伤人心"
            @focus="panelMode = 'none'"
        ></textarea>

        <!-- 已选图片 -->
        <div class="composer__images" v-if="draftImages.length">
          <div v-for="(url, index) in draftImages" :key="url" class="composer__image">
            <img :src="url" alt="评论图片"/>
            <button type="button" class="composer__image-del" @click="removeImage(index)">
              <van-icon name="cross"/>
            </button>
          </div>
        </div>

        <!-- 表情面板 -->
        <div class="composer__panel" v-if="panelMode === 'emoji'">
          <button
              v-for="emoji in emojis"
              :key="emoji"
              type="button"
              class="composer__emoji"
              @click="insertText(emoji)"
          >{{ emoji }}</button>
        </div>

        <!-- @ 面板 -->
        <div class="composer__panel composer__panel--mention" v-if="panelMode === 'mention'">
          <van-loading v-if="mentionLoading" size="18" class="composer__mention-loading">加载中</van-loading>
          <p v-else-if="!followedMembers.length" class="composer__mention-empty">还没有关注的人</p>
          <button
              v-for="member in followedMembers"
              :key="member.followedMemberId"
              type="button"
              class="composer__mention-item"
              @click="insertMention(member)"
          >
            <img :src="member.followedMemberAvatarUrl" class="composer__mention-avatar" alt=""/>
            <span class="composer__mention-name">{{ member.remarks || member.followedMemberNickname }}</span>
          </button>
        </div>

        <div class="composer__bar">
          <button
              type="button"
              class="composer__tool"
              :class="{active: panelMode === 'emoji'}"
              @click="togglePanel('emoji')"
          >
            <van-icon name="smile-o"/>
          </button>
          <button
              type="button"
              class="composer__tool composer__tool--at"
              :class="{active: panelMode === 'mention'}"
              @click="togglePanel('mention')"
          >@</button>
          <button
              type="button"
              class="composer__tool"
              :disabled="draftImages.length >= 3"
              @click="openImagePicker"
          >
            <van-loading v-if="uploading" size="16"/>
            <van-icon v-else name="photo-o"/>
          </button>
          <button
              type="button"
              class="composer__send"
              :disabled="sending || uploading || (!draftText.trim() && !draftImages.length)"
              @click="sendComment"
          >{{ sending ? '发布中' : '发布' }}</button>
        </div>
        <input
            ref="imageInputRef"
            type="file"
            accept="image/*"
            multiple
            class="composer__file"
            @change="onPickImages"
        />
      </div>
    </van-popup>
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
import {nextTick, ref} from "vue";
import {showImagePreview, showToast} from "vant";
import {useVideoStore} from "@/stores/video_store.ts";
import {MediaComment, MediaCommentCreator} from "@/models/media_comment.ts";
import {formatDateTime} from "@/utils/date_utils.ts";
import {MediaReplayCreator} from "@/models/media_replay.ts";
import {useListMemberFollowed} from "@/api/member/member_api.ts";
import type {MemberFollowed} from "@/models/member_followed.ts";
import {useUploadCover} from "@/api/creation/video_api.ts";

const {listComment, addComment, addReplay} = useVideoStore();
const props = defineProps<{
  mediaId: string,
  mediaCreatorMemberId: string,
}>();
const mediaComments = ref<Array<MediaComment>>([]);
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  beginCommentId: "0",
  pageSize: 6,
};
// 评论输入
const draftText = ref("");
const sending = ref(false);
const composerInputRef = ref<HTMLTextAreaElement | null>(null);
const panelMode = ref<'none' | 'emoji' | 'mention'>('none');
const emojis = [
  '😀', '😄', '😁', '😊', '😉', '😍', '😘', '😜',
  '🤔', '😐', '😴', '😭', '😡', '🥰', '😎', '🤗',
  '👍', '👏', '🙏', '💪', '👌', '✌️', '🤝', '🌹',
  '❤️', '💖', '🔥', '🎉', '⭐', '☀️', '🌙', '🍀',
];
// 评论图片
const draftImages = ref<string[]>([]);
const imageInputRef = ref<HTMLInputElement | null>(null);
const uploading = ref(false);
const MAX_IMAGE_COUNT = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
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
        location: '匿名',
        commentId: replayToComment.value,
        replayContent: replayMsg.value,
      } as MediaReplayCreator
  ).then((res) => {
    replayMsg.value = "";
    replayPopupVisible.value = false;
    loadCommentData('refresh');
  });
}

const loadCommentData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.beginCommentId = "0";
    refreshing.value = false;
    // 重置 finished 状态
    finished.value = false;
  }
  // 数据加载
  const commentList = await listComment(props.mediaCreatorMemberId, props.mediaId, 3, searchParam.beginCommentId, searchParam.pageSize);
  if (!commentList || commentList.length === 0) {
    finished.value = true;  // 确保没有数据时停止加载
    loading.value = false;
    return;
  }
  if (type === 'refresh') {
    mediaComments.value = commentList;
  } else {
    mediaComments.value = mediaComments.value.concat(commentList);
  }

  searchParam.beginCommentId = commentList[commentList.length - 1].id;
  if (commentList.length < searchParam.pageSize) {
    finished.value = true;
  }
  loading.value = false;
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

const openComposer = () => {
  commentPopupVisible.value = true;
  nextTick(() => composerInputRef.value?.focus());
};

const resetComposer = () => {
  panelMode.value = 'none';
};

/**
 * 在光标位置插入文本（表情、@提及）
 */
const insertText = (text: string) => {
  const el = composerInputRef.value;
  if (!el) {
    draftText.value += text;
    return;
  }
  const start = el.selectionStart ?? draftText.value.length;
  const end = el.selectionEnd ?? start;
  draftText.value = draftText.value.slice(0, start) + text + draftText.value.slice(end);
  nextTick(() => {
    el.focus();
    const pos = start + text.length;
    el.setSelectionRange(pos, pos);
  });
};

const togglePanel = (mode: 'emoji' | 'mention') => {
  if (panelMode.value === mode) {
    panelMode.value = 'none';
    nextTick(() => composerInputRef.value?.focus());
    return;
  }
  panelMode.value = mode;
  if (mode === 'mention') {
    loadFollowedMembers();
  }
};

/**
 * 加载我关注的人，用于 @ 提及
 */
const followedMembers = ref<MemberFollowed[]>([]);
const mentionLoading = ref(false);
const loadFollowedMembers = async () => {
  if (mentionLoading.value || followedMembers.value.length) {
    return;
  }
  mentionLoading.value = true;
  try {
    const res = await useListMemberFollowed(0, 50);
    followedMembers.value = res.data?.list || [];
  } catch (e) {
    showToast('获取关注列表失败');
  } finally {
    mentionLoading.value = false;
  }
};

const insertMention = (member: MemberFollowed) => {
  insertText('@' + (member.remarks || member.followedMemberNickname) + ' ');
  panelMode.value = 'none';
};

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

const openImagePicker = () => {
  if (draftImages.value.length >= MAX_IMAGE_COUNT) {
    showToast(`最多上传 ${MAX_IMAGE_COUNT} 张图片`);
    return;
  }
  imageInputRef.value?.click();
};

const removeImage = (index: number) => {
  draftImages.value.splice(index, 1);
};

const onPickImages = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = '';
  for (const file of files) {
    if (draftImages.value.length >= MAX_IMAGE_COUNT) {
      showToast(`最多上传 ${MAX_IMAGE_COUNT} 张图片`);
      break;
    }
    if (!file.type.startsWith('image/')) {
      showToast('请选择图片文件');
      continue;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      showToast('单张图片不能超过 5MB');
      continue;
    }
    const formData = new FormData();
    formData.append('file', file);
    uploading.value = true;
    try {
      const res = await useUploadCover(formData);
      if (res?.data) {
        draftImages.value.push(res.data);
      } else {
        showToast('图片上传失败');
      }
    } catch (e) {
      showToast('图片上传失败');
    } finally {
      uploading.value = false;
    }
  }
};

/**
 * 发送评论
 */
const sendComment = async () => {
  const content = draftText.value.trim();
  if (!content && !draftImages.value.length) {
    showToast('说点什么再发布吧');
    return;
  }
  if (content.length > 512) {
    showToast('评论最多 512 字');
    return;
  }
  sending.value = true;
  try {
    await addComment(
        {
          mediaId: props.mediaId,
          creatorMemberId: props.mediaCreatorMemberId,
          location: '匿名',
          content: content,
          imageUrls: draftImages.value.join(','),
          mediaType: 3,
        } as MediaCommentCreator
    );
    draftText.value = "";
    draftImages.value = [];
    panelMode.value = 'none';
    commentPopupVisible.value = false;
    showToast('评论成功');
    loadCommentData('refresh');
  } catch (e) {
    showToast('评论失败，请稍后重试');
  } finally {
    sending.value = false;
  }
}
</script>
<style lang="scss" scoped>
.comment-list-container {
  height: 100%;
  margin-bottom: 2rem;

  .comment-msg {
    display: flex;
    flex-direction: row; // 将布局改为水平
    align-items: flex-start;
    padding: 1rem 0.5rem;
    border-bottom: 1px solid #ebebeb;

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
          font-size: 0.9rem;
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
        font-size: 0.9rem;
      }

      .comment-images {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3rem;
        margin-top: 0.4rem;

        &__item {
          width: 4.2rem;
          height: 4.2rem;
          object-fit: cover;
          border-radius: 0.4rem;
          background: #f4f5f8;
          cursor: zoom-in;
        }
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
          font-size: 0.8rem;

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
          font-size: 0.8rem;

          .sub-name {
            color: #1e90ff;
            text-decoration: none;
            white-space: nowrap;
            margin-right: 0.2rem;
          }

          .sub-content {
            font-size: 0.85rem;
            margin-top: 0.3rem;
            color: #333;
            line-height: 1rem;
          }
        }

        .sub-total {
          color: #1e90ff;
          font-size: 0.85rem;
          margin-top: 0.4rem;
          display: inline-block;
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
    gap: 0.5rem;
    padding: 0.5rem 0 0.3rem;
    background-color: #fff;
    box-shadow: 0 -4px 10px rgba(23, 28, 38, 0.04);
  }

  .comment-trigger {
    flex: 1;
    min-width: 0;
    height: 2.15rem;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0 0.85rem;
    border-radius: 1.1rem;
    background-color: #f4f5f8;
    color: #9aa4b2;
    font-size: 0.78rem;
    cursor: text;
    transition: background-color 0.2s;

    &:hover {
      background-color: #eef0f4;
    }

    &__icon {
      flex: none;
      font-size: 0.9rem;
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
    width: 2.15rem;
    height: 2.15rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 1rem;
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
    gap: 0.85rem;
    padding: 0 1rem;
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    background-color: #fff;
    margin-bottom: 0.2rem;

    .forward-to {
      font-size: 0.85rem;
      color: #333;
    }

    .replay-button {
      margin-left: auto;
    }
  }
}

/* 评论编辑弹层（独立写，弹层可能被 teleport 出去） */
.composer {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  /* 高度交给内容决定：之前写死 min-height 会把多余空间顶到工具栏下方，看起来一大片留白 */
  max-height: 80vh;
  overflow-y: auto;
  padding: 0.9rem 0.9rem calc(0.7rem + env(safe-area-inset-bottom));
  background: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.6rem;
  }

  &__title {
    font-size: 0.92rem;
    font-weight: 600;
    color: #1f2b3d;
  }

  &__count {
    font-size: 0.68rem;
    color: #9aa4b2;

    &.is-limit {
      color: #ff5f9e;
    }
  }

  &__input {
    flex: 1;
    width: 100%;
    min-height: 4.6rem;
    max-height: 8rem;
    padding: 0.1rem 0;
    border: none;
    outline: none;
    resize: none;
    background: transparent;
    font-family: inherit;
    font-size: 0.85rem;
    line-height: 1.6;
    color: #1f2b3d;

    &::placeholder {
      color: #b6bdc9;
    }
  }

  &__panel {
    margin-top: 0.5rem;
    padding: 0.5rem;
    border-radius: 0.8rem;
    background: #f7f8fa;
    max-height: 10.5rem;
    overflow-y: auto;
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 0.15rem;

    &--mention {
      display: block;
    }
  }

  &__emoji {
    padding: 0;
    border: none;
    border-radius: 0.4rem;
    background: transparent;
    font-size: 1.1rem;
    line-height: 1.9rem;
    cursor: pointer;

    &:hover {
      background: #fff;
    }
  }

  &__mention-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.35rem 0.3rem;
    border: none;
    border-radius: 0.5rem;
    background: transparent;
    cursor: pointer;

    &:hover {
      background: #fff;
    }
  }

  &__mention-avatar {
    flex: none;
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    object-fit: cover;
    background: #e6e9ef;
  }

  &__mention-name {
    font-size: 0.8rem;
    color: #3d4a5d;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__mention-empty,
  &__mention-loading {
    display: block;
    margin: 0.6rem 0;
    font-size: 0.75rem;
    color: #9aa4b2;
    text-align: center;
  }

  &__images {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }

  &__image {
    position: relative;
    width: 4.2rem;
    height: 4.2rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 0.5rem;
      background: #f4f5f8;
    }
  }

  &__image-del {
    position: absolute;
    top: -0.3rem;
    right: -0.3rem;
    width: 1.1rem;
    height: 1.1rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(17, 24, 39, 0.65);
    color: #fff;
    font-size: 0.6rem;
    cursor: pointer;
  }

  &__file {
    display: none;
  }

  &__bar {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-top: 0.5rem;
    padding-top: 0.5rem;
    border-top: 1px solid #f0f2f5;
  }

  &__tool {
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f4f5f8;
    color: #6b7686;
    font-size: 1.05rem;
    cursor: pointer;

    &.active {
      color: #ff5f9e;
      background: #ffe9f3;
    }

    &--at {
      font-size: 0.9rem;
      font-weight: 600;
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }

  &__send {
    margin-left: auto;
    height: 2rem;
    padding: 0 1.3rem;
    border: none;
    border-radius: 1rem;
    color: #fff;
    font-size: 0.8rem;
    font-weight: 600;
    background: linear-gradient(135deg, #ff8fc0, #ff5f9e);
    box-shadow: 0 3px 8px rgba(255, 95, 158, 0.28);
    cursor: pointer;

    &:disabled {
      background: #f3d3e0;
      box-shadow: none;
      cursor: not-allowed;
    }
  }
}
</style>