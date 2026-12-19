<template>
  <div class="composer">
    <div class="composer__head">
      <span class="composer__title">{{ title || '发表评论' }}</span>
      <span class="composer__count" :class="{'is-limit': draftText.length >= 512}">{{ draftText.length }}/512</span>
      <button v-if="showClose" type="button" class="composer__close" @click="emit('close')">
        <van-icon name="cross" size="14"/>
      </button>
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
        <img :src="member.followedMemberAvatarUrl || nofaceImage" class="composer__mention-avatar" alt=""/>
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
          :disabled="draftImages.length >= MAX_IMAGE_COUNT"
          @click="openImagePicker"
      >
        <van-loading v-if="uploading" size="16"/>
        <van-icon v-else name="photo-o"/>
      </button>
      <!-- 定位开关：默认带上当前城市，点一下变成不显示位置，发出去的评论就不再暴露地区 -->
      <button
          type="button"
          class="composer__location"
          :class="{'is-off': !attachLocation}"
          @click="toggleLocation"
      >
        <van-icon :name="attachLocation ? 'location-o' : 'location'" size="0.66rem"/>
        <span class="composer__location-text">{{ locationLabel }}</span>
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
</template>

<script setup lang="ts">
import {computed, nextTick, onMounted, ref} from "vue";
import {showToast} from "vant";
import {useVideoStore} from "@/stores/video_store.ts";
import {MediaCommentCreator} from "@/models/media_comment.ts";
import {useListMemberFollowed} from "@/api/member/member_api.ts";
import type {MemberFollowed} from "@/models/member_followed.ts";
import {useUploadCover} from "@/api/creation/video_api.ts";
import nofaceImage from "@/assets/images/noface.gif";
import {useCommentLocationStore} from "@/stores/comment_location_store.ts";
import {useLocationStore} from "@/stores/location_store.ts";

const props = defineProps<{
  mediaId: string,
  mediaCreatorMemberId: string,
  mediaType?: number,
  /** 弹层内使用时可自定义标题 */
  title?: string,
  /** 是否显示收起按钮（弹层模式） */
  showClose?: boolean,
}>();
const emit = defineEmits<{(e: 'success'): void; (e: 'close'): void}>();

const {addComment} = useVideoStore();
/** 属地展示偏好：发布时把用户选的「当前位置 / 不显示」落到这条评论上 */
const commentLocation = useCommentLocationStore();
const location = useLocationStore();

/** 定位开关状态直接读 store，多个输入框（评论/回复）保持一致 */
const attachLocation = computed(() => commentLocation.attachLocation);
/** 开关打开时显示城市；还没解析出来就给「定位中…」占位，避免空白按钮 */
const locationLabel = computed(() => {
  if (!attachLocation.value) return '不显示位置';
  return commentLocation.attachLabel || '定位中…';
});

const toggleLocation = () => {
  commentLocation.toggleAttach();
  // 打开时要确保真的有城市可用：深链进来时首页没跑过解析，这里补一次
  if (commentLocation.attachLocation && !commentLocation.attachLabel) {
    void location.resolve();
  }
  showToast(commentLocation.attachLocation ? '发布后会显示所在城市' : '已关闭定位，发布不带地区');
};

// 从分享链接直接进详情页时首页没跑过定位解析，这里补一次，保证定位按钮上真有城市可显示
onMounted(() => {
  if (commentLocation.attachLocation && !commentLocation.attachLabel) {
    void location.resolve();
  }
});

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

const focus = () => {
  // 等弹层/键盘动画起势后再聚焦，避免 iOS 上 focus 被吞
  nextTick(() => {
    window.setTimeout(() => composerInputRef.value?.focus(), 80);
  });
};

const blur = () => {
  composerInputRef.value?.blur();
};

const reset = () => {
  draftText.value = "";
  draftImages.value = [];
  panelMode.value = 'none';
  blur();
};

defineExpose({focus, blur, reset});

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
          // 属地取用户选定的展示偏好：默认用当前定位城市，选「不显示」则上送保密交给后端兜底
          location: commentLocation.publishLocation,
          content: content,
          imageUrls: draftImages.value.join(','),
          mediaType: props.mediaType ?? 3,
        } as MediaCommentCreator
    );
    reset();
    showToast('评论成功');
    emit('success');
  } catch (e) {
    showToast('评论失败，请稍后重试');
  } finally {
    sending.value = false;
  }
};
</script>

<style lang="scss" scoped>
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
    gap: 0.4rem;
    margin-bottom: 0.6rem;
    position: relative;
  }

  &__close {
    flex: none;
    width: 1.4rem;
    height: 1.4rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f4f5f8;
    color: #6b7686;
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

  /* 定位开关：胶囊样式，开着的时候是品牌粉，关掉变灰并加删除线，一眼能看出会不会暴露位置 */
  &__location {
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

      .composer__location-text {
        text-decoration: line-through;
      }
    }
  }

  &__location-text {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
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