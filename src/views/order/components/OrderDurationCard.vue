<template>
  <div class="duration-card">
    <div class="info-row">
      <span class="label">有效期</span>
      <span class="value">{{ duration }} 天</span>
    </div>
    <div class="info-row">
      <span class="label">生效时间</span>
      <span class="value">支付后立即生效</span>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  duration: number; // 假设 duration 是月份数
}

defineProps<Props>();
</script>

<style scoped lang="scss">
// 原来是两段 16px 文字左右分列（label 与 value 同等字号，读起来分不清主次），
// 改成「标签灰小字 + 右侧数值」的信息行，和下方订单信息卡保持同一套排版语言
.duration-card {
  margin-bottom: 12px;
  padding: 4px 14px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 0;
    font-size: 13px;

    & + .info-row {
      border-top: 1px solid $line;
    }

    .label {
      color: $ink-500;
      flex: none;
    }

    .value {
      color: $ink-900;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
  }
}
</style>
