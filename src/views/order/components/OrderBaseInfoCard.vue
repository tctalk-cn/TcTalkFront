<template>
  <div class="base-info">
    <div class="card-title">订单信息</div>

    <div class="info-row">
      <span class="label">订单号</span>
      <span class="value">
        <span class="mono">{{ order.orderNo }}</span>
        <span class="copy" @click="copyOrderNo">复制</span>
      </span>
    </div>

    <div class="info-row">
      <span class="label">创建时间</span>
      <span class="value">{{ formatDateTime(order.createTime) || '—' }}</span>
    </div>

    <div v-if="order.paymentTime" class="info-row">
      <span class="label">支付时间</span>
      <span class="value">{{ formatDateTime(order.paymentTime) }}</span>
    </div>

    <div class="info-row">
      <span class="label">支付方式</span>
      <span class="value">{{ paymentMethodText || '未支付' }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { showToast } from 'vant'

const props = defineProps<{ order: any }>()

// 支付方式后端存的是渠道编码（WECHAT/ALIPAY/BALANCE…），直接渲染会显示成 "WECHAT"，
// 这里按约定映射成中文；未登记的编码原样输出，方便发现新渠道
const PaymentMethodMap: Record<string, string> = {
  WECHAT: '微信支付',
  ALIPAY: '支付宝',
  BALANCE: '余额支付',
  APPLE: 'Apple 支付',
  MOCK: '模拟支付',
}

const paymentMethodText = computed(() => {
  const raw = props.order?.paymentMethod
  if (!raw) return ''
  const method = String(raw).toUpperCase()
  if (PaymentMethodMap[method]) return PaymentMethodMap[method]
  // 联合支付：后端把"余额 + 渠道"写成 BALANCE_WECHAT 这种组合码，拆开拼成人话
  if (method.startsWith('BALANCE_')) {
    const channel = method.slice('BALANCE_'.length)
    return `余额 + ${PaymentMethodMap[channel] || channel}`
  }
  return String(raw)
})

/**
 * 后端时间可能是 ISO 串或 "yyyy-MM-dd HH:mm:ss"，
 * 统一格式化成 "yyyy-MM-dd HH:mm"，比原始串短且不会带时区噪音。
 */
const formatDateTime = (value?: string) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 订单号是客服沟通的关键信息，点一下直接复制，省得用户手动选字 */
const copyOrderNo = async () => {
  const orderNo = props.order?.orderNo
  if (!orderNo) return
  try {
    await navigator.clipboard.writeText(String(orderNo))
    showToast('订单号已复制')
  } catch (e) {
    showToast('复制失败，请长按选择')
  }
}
</script>

<style scoped lang="scss">
// 这个卡片原来只有四个裸 <div>，没有任何样式——字号、颜色、间距全是浏览器默认，
// 是整页最"毛坯"的一块。现在统一成标签/数值的信息行。
.base-info {
  margin-bottom: 12px;
  padding: 4px 14px 6px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .card-title {
    padding: 12px 0 6px;
    font-size: 14px;
    font-weight: 600;
    color: $ink-900;
  }

  .info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 0;
    font-size: 13px;

    & + .info-row {
      border-top: 1px solid $line;
    }

    .label {
      flex: none;
      color: $ink-500;
    }

    .value {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      color: $ink-900;
      font-weight: 500;
      text-align: right;
      font-variant-numeric: tabular-nums;
      word-break: break-all;
    }

    // 订单号是长数字串，等宽 + 稍小字号更整齐
    .mono {
      font-size: 12.5px;
      letter-spacing: 0.2px;
    }

    .copy {
      flex: none;
      padding: 1px 7px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 500;
      color: $brand-600;
      background: $brand-50;
      border: 1px solid $brand-100;
    }
  }
}
</style>
