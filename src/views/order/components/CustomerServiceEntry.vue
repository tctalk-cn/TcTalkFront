<template>
  <div class="customer-entry" @click="$emit('click')">
    <div class="entry-icon">
      <van-icon name="service-o"/>
    </div>
    <div class="entry-content">
      <p class="entry-title">联系客服</p>
      <p class="entry-desc">{{ desc }}</p>
    </div>
    <van-icon name="arrow" class="entry-arrow"/>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  desc?: string
}>(), {
  desc: '订单、售后问题在线咨询，客服实时回复',
})

defineEmits<{
  (e: 'click'): void
}>()
</script>

<style scoped lang="scss">
.customer-entry {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 14px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;
  cursor: pointer;
  transition: background-color 0.2s ease;

  &:active {
    background: $surface-sunken;
  }

  .entry-icon {
    width: 36px;
    height: 36px;
    flex: 0 0 36px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: $brand-50;
    color: $brand-600;
    font-size: 19px;
  }

  .entry-content {
    flex: 1;
    min-width: 0;

    .entry-title {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: $ink-900;
    }

    .entry-desc {
      margin: 3px 0 0;
      font-size: 12px;
      color: $ink-500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .entry-arrow {
    color: $ink-300;
    font-size: 14px;
  }
}
</style>
