<template>
  <div class="base-info">
    <div class="card-title">订单信息</div>

    <div class="info-row">
      <span class="label">订单号</span>
      <span class="value">
        <span class="mono">{{ order.orderNo }}</span>
        <span class="copy" @click="copyText(order.orderNo, '订单号')">复制</span>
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

    <!--
      以下三行是"钱走哪条通道"的凭据：只给订单号，用户在自己账单里对不上，
      客服也没法和渠道对账。payTradeNo/渠道回执由后端按成功支付记录下发，缺失时整行不渲染。
    -->
    <div v-if="order.paymentTradeNo" class="info-row">
      <span class="label">支付单号</span>
      <span class="value">
        <span class="mono">{{ order.paymentTradeNo }}</span>
        <span class="copy" @click="copyText(order.paymentTradeNo, '支付单号')">复制</span>
      </span>
    </div>

    <div v-if="order.paymentChannelNo" class="info-row">
      <span class="label">渠道交易号</span>
      <span class="value">
        <span class="mono">{{ order.paymentChannelNo }}</span>
        <span class="copy" @click="copyText(order.paymentChannelNo, '渠道交易号')">复制</span>
      </span>
    </div>

    <div v-if="reconcileTip" class="reconcile-tip">
      <van-icon name="info-o"/>
      <span>{{ reconcileTip }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { showToast } from 'vant'

const props = defineProps<{ order: any }>()

// 支付方式后端存的是渠道编码（WECHAT/ALIPAY/BANK/BALANCE…），直接渲染会显示成 "BANK"，
// 这里按约定映射成中文；未登记的编码原样输出，方便发现新渠道
const PaymentMethodMap: Record<string, string> = {
  WECHAT: '微信支付',
  ALIPAY: '支付宝',
  BANK: '银行卡',
  BALANCE: '余额支付',
  APPLE: 'Apple 支付',
  MOCK: '模拟支付',
}

const paymentMethodText = computed(() => {
  const raw = props.order?.paymentMethod
  if (!raw) return ''
  const method = String(raw).toUpperCase()
  // 后端已下发渠道中文名（含银行卡的具体银行）时直接用，避免前后端两份映射漂移
  const bankName = props.order?.paymentBankName
  const mask = props.order?.paymentAccountMask
  if (props.order?.paymentChannelName) {
    if (bankName) return `${props.order.paymentChannelName} · ${bankName}${mask ? ' ' + mask : ''}`
    return props.order.paymentChannelName
  }
  if (PaymentMethodMap[method]) {
    return bankName ? `${PaymentMethodMap[method]} · ${bankName}` : PaymentMethodMap[method]
  }
  // 联合支付：后端把"余额 + 渠道"写成 BALANCE_WECHAT 这种组合码，拆开拼成人话
  if (method.startsWith('BALANCE_')) {
    const channel = method.slice('BALANCE_'.length)
    return `余额 + ${PaymentMethodMap[channel] || channel}`
  }
  return String(raw)
})

/**
 * 对账提示：告诉用户"这些号拿去干嘛"。
 * 没有渠道交易号（如纯余额支付）时不展示——余额是本平台内部账，没有外部回执。
 */
const reconcileTip = computed(() => {
  if (!props.order?.paymentChannelNo) return ''
  // 银行卡场景用具体银行名更可操作（"在中国银行账单里核对"），其它渠道用渠道名
  const channel = props.order?.paymentBankName || props.order?.paymentChannelName || ''
  return channel
      ? `渠道交易号可在${channel}账单中核对该笔扣款，也可作为客服查账凭据`
      : '渠道交易号可用于核对渠道账单，也可作为客服查账凭据'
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

/** 单号类信息是客服沟通/对账的关键，点一下直接复制，省得用户手动选字 */
const copyText = async (text: string, label: string) => {
  if (!text) return
  try {
    await navigator.clipboard.writeText(String(text))
    showToast(`${label}已复制`)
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

  .reconcile-tip {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    margin: 2px 0 10px;
    padding: 7px 9px;
    font-size: 11px;
    line-height: 1.5;
    color: $ink-500;
    background: $surface-sunken;
    border-radius: 8px;

    .van-icon {
      margin-top: 1px;
      flex: none;
      color: $ink-400;
    }
  }
}
</style>
