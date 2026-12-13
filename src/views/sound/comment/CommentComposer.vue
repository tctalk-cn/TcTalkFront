<template>
  <van-popup
      v-model:show="visible"
      position="bottom"
      round
      teleport="body"
      @opened="handleOpened"
      @closed="handleClosed"
  >
    <CommentEditor
        ref="editorRef"
        :media-id="mediaId"
        :media-creator-member-id="mediaCreatorMemberId"
        :media-type="mediaType"
        @success="handleSuccess"
    />
  </van-popup>
</template>

<script setup lang="ts">
import {ref} from "vue";
import CommentEditor from "@/views/sound/comment/CommentEditor.vue";

defineProps<{
  mediaId: string,
  mediaCreatorMemberId: string,
  mediaType?: number,
}>();
const emit = defineEmits<{(e: 'success'): void}>();

/** 弹层显隐，父组件用 v-model:show 控制 */
const visible = defineModel<boolean>('show', {default: false});
const editorRef = ref<InstanceType<typeof CommentEditor> | null>(null);

const handleOpened = () => editorRef.value?.focus();
const handleClosed = () => editorRef.value?.reset();
const handleSuccess = () => {
  visible.value = false;
  emit('success');
};
</script>