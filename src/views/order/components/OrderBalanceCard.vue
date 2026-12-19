<template>
  <div class="balance-card">
    <div class="section-title">
      <span>余额支付</span>
      <span class="balance-amount">可用 ¥{{ format(balance) }}</span>
    </div>

    <!-- 余额充足：全额抵扣，不需要走第三方渠道 -->
    <div v-if="walletUse > 0 && externalPay === 0" class="balance-hint success">
      <van-icon name="passed" size="16"/>
      <span>余额充足，本次将全额使用余额支付，无需选择支付渠道</span>
    </div>

    <!-- 余额不足：余额抵扣 + 差额联合支付 -->
    <div v-else-if="walletUse > 0" class="balance-hint">
      <van-icon name="gold-coin-o" size="16"/>
      <span>余额不足，先用余额抵扣 <b>¥{{ format(walletUse) }}</b>，剩余 <b>¥{{ format(externalPay) }}</b> 使用下方渠道支付</span>
    </div>

    <!-- 没有余额：直接走第三方 -->
    <div v-else class="balance-hint warn">
      <van-icon name="info-o" size="16"/>
      <span>当前余额为 0，本次全部使用第三方渠道支付</span>
    </div>

    <div v-if="walletUse > 0" class="balance-detail">
      <div class="detail-row">
        <span>订单应付</span>
        <span>¥{{ format(amountPayable) }}</span>
      </div>
      <div class="detail-row deduct">
        <span>余额抵扣</span>
        <span>-¥{{ format(walletUse) }}</span>
      </div>
      <div class="detail-row total">
        <span>还需支付</span>
        <span>¥{{ format(externalPay) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue';

interface Props {
  /** 会员钱包可用余额（元） */
  balance: number;
  /** 订单应付金额 */
  amountPayable: number;
}

const props = defineProps<Props>();

/** 本次用余额抵扣多少：能全付就全付，不够就把余额用光 */
const walletUse = computed(() => {
  if (!props.balance || props.balance <= 0) {
    return 0;
  }
  return Math.min(props.balance, props.amountPayable || 0);
});

/** 需要走第三方渠道的差额 */
const externalPay = computed(() => {
  const diff = (props.amountPayable || 0) - walletUse.value;
  // 浮点减法会留 1e-13 这类尾巴，统一收敛到分
  return diff > 0 ? Math.round(diff * 100) / 100 : 0;
});

function format(value: number | undefined) {
  return Number(value || 0).toFixed(2);
}
</script>

<style scoped lang="scss">
.balance-card {
  background: #fff;
  margin: 12px;
  padding: 16px;
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 12px;

  .balance-amount {
    font-size: 13px;
    font-weight: 500;
    color: #ee5b3f;
  }
}

.balance-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff8ef;
  color: #a8641f;
  font-size: 13px;
  line-height: 1.5;

  b {
    color: #ee5b3f;
  }

  &.success {
    background: #f0f9f2;
    color: #217a3c;
  }

  &.warn {
    background: #f7f7f7;
    color: #8c8c8c;
  }
}

.balance-detail {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed #f0f0f0;
  font-size: 13px;
  color: #666;

  .detail-row {
    display: flex;
    justify-content: space-between;
    line-height: 24px;

    &.deduct {
      color: #ee5b3f;
    }

    &.total {
      font-weight: 600;
      color: #1a1a1a;
    }
  }
}
</style>
