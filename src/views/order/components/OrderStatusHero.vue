<template>
  <div class="status-hero" :class="statusClass">
    <div class="hero-icon">
      <van-icon :name="statusIcon"/>
    </div>

    <div class="hero-content">
      <div class="main-text">{{ statusText }}</div>

      <div v-if="showCountdown" class="sub-text">
        请在 <em class="time">{{ countdownText }}</em> 内完成支付
      </div>
      <div v-else-if="subText" class="sub-text">{{ subText }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/** 与 OrderDetail 同一套展示态：订单原始 orderStatus/paymentStatus 的组合判断只做一次 */
type DisplayStatus = 'WAIT_PAY' | 'PAYING' | 'SUCCESS' | 'FAILED' | 'CLOSED'

const props = defineProps<{
  displayStatus: DisplayStatus
  /**
   * 订单类型：打赏单（CONTENT_REWARD）没有"会员权益"，文案要区分，
   * 否则打赏成功后会显示"会员权益已发放，可在「我的」查看"，用户以为买了会员
   */
  orderType?: string
  countdownText?: string
}>()

const isPaid = computed(() => props.displayStatus === 'SUCCESS')
// 支付中也是"未完成支付"，和待支付共用一套待办样式，只是文案不同
const isPending = computed(() =>
    props.displayStatus === 'WAIT_PAY' || props.displayStatus === 'PAYING'
)
const isFailed = computed(() => props.displayStatus === 'FAILED')
const isClosed = computed(() => props.displayStatus === 'CLOSED')

const showCountdown = computed(() =>
    props.displayStatus === 'WAIT_PAY' && !!props.countdownText
)

const statusText = computed(() => {
  switch (props.displayStatus) {
    case 'SUCCESS':
      return '支付成功'
    case 'PAYING':
      // 不能写"支付失败/不成功"：此刻只是还没拿到渠道回调
      return '支付中'
    case 'WAIT_PAY':
      return '等待付款'
    case 'FAILED':
      return '支付失败'
    case 'CLOSED':
      return '订单已关闭'
    default:
      return '等待付款'
  }
})

const subText = computed(() => {
  if (isPaid.value) {
    // 打赏是给创作者的赠予消费，没有权益发放这一说，文案按类型分开
    if (props.orderType === 'CONTENT_REWARD') return '打赏已到账，创作者将收到这笔支持'
    return '会员权益已发放，可在「我的」查看'
  }
  if (props.displayStatus === 'PAYING') return '正在确认支付结果，可稍后刷新查看'
  if (isFailed.value) return '本次支付未成功，可重新发起支付'
  if (isClosed.value) return '本单已关闭，你可以重新下单'
  return ''
})

// 用 Vant 图标代替原来的 emoji：emoji 在 Windows/Android/iOS 上渲染差异很大，
// 且大小、颜色都跟品牌色调不搭
const statusIcon = computed(() => {
  if (isPaid.value) return 'passed'
  if (isPending.value) return 'clock-o'
  if (isFailed.value) return 'warning-o'
  if (isClosed.value) return 'close'
  return 'clock-o'
})

const statusClass = computed(() => {
  if (isPaid.value) return 'paid'
  if (isPending.value) return 'pending'
  if (isFailed.value) return 'failed'
  if (isClosed.value) return 'closed'
  return ''
})
</script>

<style scoped lang="scss">
.status-hero {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 18px 16px;
  border-radius: 16px;

  .hero-icon {
    flex: none;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 14px;
    font-size: 22px;
    background: rgba(255, 255, 255, 0.6);
  }

  .hero-content {
    flex: 1;
    min-width: 0;
  }

  .main-text {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.4;
    letter-spacing: 0.2px;
  }

  .sub-text {
    margin-top: 4px;
    font-size: 12.5px;
    line-height: 1.5;
    opacity: 0.85;

    // 倒计时用等宽数字，秒数跳动时不会左右抖
    .time {
      font-style: normal;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  // 待支付：品牌浅色渐变底，比原来的 #fff7e6 橙黄更清爽
  &.pending {
    background: $brand-gradient-soft;
    border: 1px solid $brand-100;
    color: $brand-600;

    .hero-icon {
      background: $brand-100;
      color: $brand-600;
    }
  }

  &.paid {
    background: linear-gradient(160deg, #eefbf3 0%, #ffffff 70%);
    border: 1px solid #d8f3e2;
    color: $success;

    .hero-icon {
      background: #dcf7e7;
      color: $success;
    }
  }

  &.closed {
    background: $surface-sunken;
    border: 1px solid $line;
    color: $ink-500;

    .hero-icon {
      background: #eceff3;
      color: $ink-400;
    }
  }

  // 支付失败：用警示色，和「已关闭」区分开——失败是可以重试的，关闭是终态
  &.failed {
    background: linear-gradient(160deg, #fff4f2 0%, #ffffff 70%);
    border: 1px solid #ffd9d5;
    color: $danger;

    .hero-icon {
      background: #ffe4e0;
      color: $danger;
    }
  }
}
</style>
