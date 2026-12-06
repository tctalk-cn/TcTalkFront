<template>
  <div class="sound-info-container">
    <h2 class="d-title">{{ title || '暂无标题' }}</h2>
    <p class="d-description">{{ description || '作者还没有填写作品简介' }}</p>
    <div class="d-actions">
      <button class="action" type="button" @click="emits('handlePraised')">
        <van-icon name="good-job-o" size="18" color="#f9476f"/>
        <span>点赞</span>
      </button>
      <button class="action" type="button" @click="emits('handleCollection')">
        <van-icon name="star-o" size="18" color="#ffb701"/>
        <span>收藏</span>
      </button>
      <button class="action" type="button" @click="emits('handleShare')">
        <van-icon name="share-o" size="18" color="#3190e8"/>
        <span>分享</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  mediaId?: string;
  mediaCreatorMemberId?: string;
  description?: string;
  title?: string;
}>();

// 定义父组件方法
const emits = defineEmits(["handleLikes", "handlePraised", "handleCollection", "handleShare"]);
</script>

<style lang="scss" scoped>
.sound-info-container {
  padding: 0.75rem 1rem 1.25rem;

  .d-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text, #212121);
  }

  .d-description {
    margin: 0.5rem 0 0;
    font-size: 0.82rem;
    line-height: 1.6;
    color: var(--text-secondary, #646566);
    white-space: pre-line;
    word-break: break-word;
  }

  .d-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.75rem;

    .action {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      padding: 0.28rem 0.6rem;
      border: 1px solid var(--border, #ebedf0);
      border-radius: 1rem;
      background: #fff;
      color: var(--text-secondary, #646566);
      font-size: 0.75rem;
      line-height: 1;

      &:active {
        background: #f7f8fa;
      }
    }
  }
}
</style>