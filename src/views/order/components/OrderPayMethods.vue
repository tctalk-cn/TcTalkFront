<template>
  <div class="pay-methods-card">
    <div class="section-title">
      <span>支付方式</span>
      <span v-if="tip" class="section-tip">{{ tip }}</span>
    </div>
    <div class="pay-method-list" :class="{ disabled }">
      <div
          v-for="method in methods"
          :key="method.value"
          class="pay-method-item"
          :class="{ active: payMethod === method.value && !disabled }"
          @click="onSelect(method.value)"
      >
        <van-icon :name="method.icon" :color="method.color" size="24" class="pay-icon"/>
        <div class="pay-method-label">
          <span class="pay-method-name">
            {{ method.label }}
            <span v-if="method.recommend" class="pay-method-tag">推荐</span>
          </span>
          <span class="pay-method-desc">{{ method.desc }}</span>
        </div>
        <van-icon v-if="payMethod === method.value && !disabled" name="success" size="20" class="pay-method-checked"/>
        <span v-else class="pay-method-unchecked"/>
      </div>
    </div>

    <!-- 选中余额且不够付：差额必须落到一个第三方渠道，否则没法扣钱 -->
    <div v-if="showBalanceExtra" class="balance-extra">
      <span class="balance-extra__label">差额 ¥{{ money(remainAmount) }} 使用</span>
      <div class="balance-extra__chips">
        <button
            v-for="item in externalMethods"
            :key="item.value"
            type="button"
            class="balance-extra__chip"
            :class="{ 'is-active': subChannel === item.value }"
            @click="pickSubChannel(item.value)"
        >
          <van-icon :name="item.icon" :color="item.color" size="14"/>
          {{ item.label }}
        </button>
      </div>
    </div>
    <p v-else-if="showBalanceFullTip" class="balance-full-tip">
      余额充足，本次将全额从余额扣款，无需第三方支付
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PropType } from 'vue'

type PayMethod = 'BALANCE' | 'WECHAT' | 'ALIPAY'
type ExternalMethod = 'ALIPAY' | 'WECHAT'

interface PayMethodOption {
  value: PayMethod
  label: string
  desc: string
  icon: string
  color: string
  /** 余额支付是默认项，打「推荐」标让用户知道这是首选项 */
  recommend?: boolean
}

/** 第三方渠道：余额不足时用来收差额 */
const externalMethods: PayMethodOption[] = [
  { value: 'ALIPAY', label: '支付宝', desc: '推荐使用支付宝支付', icon: 'alipay', color: '#1677FF' },
  { value: 'WECHAT', label: '微信支付', desc: '支持微信扫码/H5 支付', icon: 'wechat', color: '#1AAD19' },
]

const props = defineProps({
  payMethod: {
    type: String as PropType<PayMethod>,
    default: 'ALIPAY',
  },
  /** 余额已全额抵扣时置灰：后端不会发起外部支付，这里避免让用户误以为还要跳渠道 */
  disabled: {
    type: Boolean,
    default: false,
  },
  /** 标题右侧的说明，例如"仅需支付差额 ¥12.00" */
  tip: {
    type: String,
    default: '',
  },
  /** 是否展示「余额支付」：只有确认页拿到余额后才打开，其他页面保持原来的两渠道 */
  balanceEnabled: {
    type: Boolean,
    default: false,
  },
  /** 当前可用余额（元） */
  balance: {
    type: Number,
    default: 0,
  },
  /** 本单应付金额（元），用于算余额能抵多少、差额多少 */
  amount: {
    type: Number,
    default: 0,
  },
  /** 余额不足时收差额的第三方渠道 */
  subChannel: {
    type: String as PropType<ExternalMethod>,
    default: 'ALIPAY',
  },
})

const emit = defineEmits<{
  (e: 'update:payMethod', method: PayMethod): void
  (e: 'update:subChannel', method: ExternalMethod): void
}>()

const money = (value?: number | string | null) => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

/** 余额实际能抵多少：够付就是全额，不够就抵完为止（与后端「钱包余额优先」的拆分口径一致） */
const usableBalance = computed(() =>
    Math.max(Math.min(Number(props.balance) || 0, Number(props.amount) || 0), 0),
)
const remainAmount = computed(() =>
    Math.max((Number(props.amount) || 0) - usableBalance.value, 0),
)
/** 一条余额都没时不给这个选项：选它等于全走第三方，只会让用户多一次无效点击 */
const hasBalance = computed(() => props.balanceEnabled && usableBalance.value > 0)

const methods = computed<PayMethodOption[]>(() => {
  if (!hasBalance.value) return externalMethods
  const balanceOption: PayMethodOption = {
    value: 'BALANCE',
    label: '余额支付',
    icon: 'balance-o',
    color: '#ee5b3f',
    recommend: true,
    desc:
        remainAmount.value > 0
            ? `可用余额 ¥${money(usableBalance.value)}，差额 ¥${money(remainAmount.value)} 走第三方`
            : `可用余额 ¥${money(usableBalance.value)}，可直接全额抵扣`,
  }
  return [balanceOption, ...externalMethods]
})

const showBalanceExtra = computed(
    () => props.payMethod === 'BALANCE' && !props.disabled && hasBalance.value && remainAmount.value > 0,
)
const showBalanceFullTip = computed(
    () => props.payMethod === 'BALANCE' && !props.disabled && hasBalance.value && remainAmount.value <= 0,
)

function onSelect(method: PayMethod) {
  if (props.disabled) {
    return
  }
  emit('update:payMethod', method)
}

function pickSubChannel(method: ExternalMethod) {
  emit('update:subChannel', method)
}
</script>

<style scoped lang="scss">
.pay-methods-card {
  background: #fff;
  margin: 12px;
  padding: 16px;
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 12px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;

  .section-tip {
    font-size: 12px;
    font-weight: 500;
    color: #ee5b3f;
  }
}

.pay-method-list {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &.disabled .pay-method-item {
    opacity: 0.55;
    cursor: not-allowed;
  }
}

.pay-method-item {
  display: flex;
  align-items: center;
  min-height: 56px;
  padding: 12px 14px;
  border: 1px solid #ececec;
  border-radius: 12px;
  background: #fbfbfb;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;

  &.active {
    border-color: #ee5b3f;
    background: #fff6f5;
    box-shadow: 0 2px 8px rgba(255, 68, 68, 0.12);
  }
}

.pay-icon {
  flex: 0 0 auto;
  margin-right: 12px;
}

.pay-method-label {
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 1;
  min-width: 0;
}

.pay-method-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 500;
  color: #1a1a1a;
  line-height: 1.4;
}

// 「推荐」小标只做视觉提示，不占点击区域
.pay-method-tag {
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(238, 91, 63, 0.1);
  color: #ee5b3f;
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
}

.pay-method-desc {
  margin-top: 2px;
  font-size: 12px;
  color: #999;
  line-height: 1.4;
}

.pay-method-checked {
  flex: 0 0 auto;
  color: #ee5b3f;
}

.pay-method-unchecked {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  border: 1px solid #d9d9d9;
  border-radius: 50%;
  box-sizing: border-box;
}

/* 余额不够时的差额渠道：贴着余额选项下面，视觉上从属于「余额支付」 */
.balance-extra {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fffaf8;
  border: 1px dashed rgba(238, 91, 63, 0.28);
}

.balance-extra__label {
  flex: none;
  font-size: 12.5px;
  color: #7a5a51;
}

.balance-extra__chips {
  display: flex;
  gap: 8px;
}

.balance-extra__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid #ececec;
  border-radius: 999px;
  background: #fff;
  color: #4b5563;
  font-size: 12.5px;
  line-height: 1;

  &.is-active {
    border-color: #ee5b3f;
    background: #fff1ee;
    color: #ee5b3f;
    font-weight: 600;
  }
}

.balance-full-tip {
  margin: 10px 0 0;
  padding: 9px 12px;
  border-radius: 12px;
  background: #f2fbf5;
  color: #1f7a45;
  font-size: 12.5px;
  line-height: 1.5;
}
</style>
