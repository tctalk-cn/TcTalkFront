<template>
  <van-popup
      v-model:show="visible"
      position="bottom"
      round
      teleport="body"
      :style="{height: sheetHeight}"
      @closed="handleClosed"
  >
    <div class="comment-sheet">
      <div class="comment-sheet__head">
        <span class="comment-sheet__title">全部评论</span>
        <span class="comment-sheet__count" v-if="commentCount">{{ formatCount(commentCount) }}</span>
        <button type="button" class="comment-sheet__close" @click="visible = false">
          <van-icon name="cross" size="16"/>
        </button>
      </div>

      <!-- 评论列表：点评论后先看到别人的评论 -->
      <div class="comment-sheet__body">
        <CommentList
            ref="listRef"
            hide-composer-entry
            :media-id="mediaId"
            :media-creator-member-id="mediaCreatorMemberId"
        />
      </div>

      <!-- 底部：未编辑时是一条输入入口，点开后在原位展开输入框，评论列表始终可见 -->
      <div v-if="!editing" class="comment-sheet__bar" @click="startEdit">
        <div class="comment-sheet__trigger">
          <van-icon name="edit" class="comment-sheet__trigger-icon"/>
          <span>善语结善缘，恶语伤人心</span>
        </div>
        <button type="button" class="comment-sheet__send">
          <van-icon name="chat-o" size="16"/>
        </button>
      </div>
      <CommentEditor
          v-else
          ref="editorRef"
          class="comment-sheet__editor"
          title="写评论"
          show-close
          :media-id="mediaId"
          :media-creator-member-id="mediaCreatorMemberId"
          :media-type="mediaType"
          @success="handlePosted"
          @close="stopEdit"
      />
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, nextTick, ref} from "vue";
import CommentList from "@/views/sound/comment/CommentList.vue";
import CommentEditor from "@/views/sound/comment/CommentEditor.vue";

defineProps<{
  mediaId: string,
  mediaCreatorMemberId: string,
  mediaType?: number,
  commentCount?: number,
}>();
const emit = defineEmits<{(e: 'success'): void}>();

/** 弹层显隐，父组件用 v-model:show 控制 */
const visible = defineModel<boolean>('show', {default: false});
const listRef = ref<InstanceType<typeof CommentList> | null>(null);
const editorRef = ref<InstanceType<typeof CommentEditor> | null>(null);
const editing = ref(false);

/** 只看评论时只占屏幕下方一小条，少挡视频；展开输入框时再抬高 */
const sheetHeight = computed(() => (editing.value ? '62%' : '42%'));

const formatCount = (count?: number | string) => {
  const value = Number(count || 0);
  if (value >= 10000) {
    return (value / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  }
  return String(value);
};

const startEdit = () => {
  editing.value = true;
  nextTick(() => editorRef.value?.focus());
};

const stopEdit = () => {
  editorRef.value?.reset();
  editing.value = false;
};

/** 点列表空白处收起输入框 */

const handlePosted = () => {
  // 发完立刻刷新列表，自己这条能在弹层里看到
  listRef.value?.refreshComments?.();
  emit('success');
  stopEdit();
};

const handleClosed = () => {
  if (editing.value) {
    stopEdit();
  }
};
</script>

<style lang="scss" scoped>
.comment-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fff;

  &__head {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    padding: 0.75rem 0.5rem 0.5rem;
    border-bottom: 1px solid #f0f2f5;
  }

  &__title {
    font-size: 0.86rem;
    font-weight: 600;
    color: #1f2b3d;
  }

  &__count {
    font-size: 0.72rem;
    color: #9aa4b2;
  }

  &__close {
    position: absolute;
    right: 0.6rem;
    top: 50%;
    transform: translateY(-50%);
    width: 1.7rem;
    height: 1.7rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f4f5f8;
    color: #6b7686;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;

    /* 列表在弹层里由外层滚动，避免双重滚动容器 */
    :deep(.comment-list-container) {
      height: auto;
      margin-bottom: 0;
      padding-bottom: 0.4rem;
    }
  }

  &__editor {
    flex: none;
    border-top: 1px solid #f0f2f5;
    /* 弹层内按占比限制高度，超出时编辑器自身滚动 */
    max-height: 62%;
    overflow-y: auto;
  }

  &__bar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.6rem calc(0.5rem + env(safe-area-inset-bottom));
    border-top: 1px solid #f0f2f5;
    background: #fff;
  }

  &__trigger {
    flex: 1;
    min-width: 0;
    height: 2.1rem;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0 0.8rem;
    border-radius: 1.05rem;
    background: #f4f5f8;
    color: #9aa4b2;
    font-size: 0.76rem;

    span {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }

  &__trigger-icon {
    flex: none;
    font-size: 0.88rem;
    color: #b6bdc9;
  }

  &__send {
    flex: none;
    width: 2.1rem;
    height: 2.1rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: linear-gradient(135deg, #ff8fc0, #ff5f9e);
    box-shadow: 0 3px 8px rgba(255, 95, 158, 0.28);
  }
}
</style>