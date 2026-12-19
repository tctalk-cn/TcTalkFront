<template>
  <div class="action-bar">
    <van-button
        v-if="showCancel"
        class="btn btn-cancel"
        block
        @click="$emit('cancel')"
    >
      取消订单
    </van-button>

    <van-button
        v-if="showPay"
        class="btn btn-pay"
        block
        @click="$emit('pay')"
    >
      立即支付
    </van-button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  showPay: boolean
  showCancel: boolean
}>()
</script>

<style scoped lang="scss">
// 原来是两个 block 按钮上下各占满宽，堆成两行、高度翻倍，底部栏把内容全挡住。
// 现在左右并排：取消（白底描边，弱操作）+ 立即支付（品牌色，强操作）。
.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(8px);
  border-top: 1px solid $line;

  .btn {
    height: 44px;
    border-radius: 12px;
    font-size: 15px;
    font-weight: 600;
    border: none;
  }

  .btn-cancel {
    flex: 0 0 34%;
    color: $ink-700;
    background: $surface-sunken;
  }

  .btn-pay {
    flex: 1;
    color: #fff;
    background: $brand-gradient;
    box-shadow: 0 6px 16px rgba(238, 91, 63, 0.24);
  }

  // 只有支付按钮时不要留一个空洞的 34%
  .btn-pay:only-child {
    flex: 1 1 100%;
  }
}
</style>
