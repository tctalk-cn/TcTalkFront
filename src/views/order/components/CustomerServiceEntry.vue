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
  background: #fff;
  margin-bottom: 12px;
  padding: 14px 16px;
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  cursor: pointer;

  .entry-icon {
    width: 36px;
    height: 36px;
    flex: 0 0 36px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(238, 10, 36, 0.08);
    color: #ee0a24;
    font-size: 20px;
  }

  .entry-content {
    flex: 1;
    min-width: 0;

    .entry-title {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: #323233;
    }

    .entry-desc {
      margin: 4px 0 0;
      font-size: 12px;
      color: #969799;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .entry-arrow {
    color: #c8c9cc;
    font-size: 14px;
  }
}
</style>
