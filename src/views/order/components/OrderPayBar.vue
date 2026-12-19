<template>
  <div class="bottom-pay">
    <div class="total-card">
      <div class="total-text">
        <span class="total-label">
          <span>{{ mainLabel }}</span>
          <span v-if="balanceDeduct > 0" class="deduct-tag">余额已抵 ¥{{ money(balanceDeduct) }}</span>
        </span>
        <!-- 原价/优惠单列一行：只给一个"720"再让用户自己减，很容易被读成"要付 720" -->
        <span v-if="discountValue > 0" class="discount-line">
          原价 ¥{{ money(originalValue) }}
          <span class="dash">－</span>
          已优惠 ¥{{ money(discountValue) }}
        </span>
      </div>
      <div class="total-price">¥ {{ money(mainAmount) }}</div>
    </div>

    <div class="agreement-wrapper">
      <van-checkbox :model-value="agree" @update:model-value="$emit('update:agree', $event)" shape="round" class="agree-checkbox">
        <span>我已阅读并同意</span>
        <span @click.stop="router.push('/vipOrder/protocol')" class="agreement-link">《会员服务协议》</span>
      </van-checkbox>
    </div>

    <div class="submit-wrapper">
      <van-button
          type="primary"
          block
          round
          color="#ee5b3f"
          :disabled="!agree || submitting"
          :loading="submitting"
          @click="$emit('submit-order')"
      >
        提交订单
      </van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

interface Props {
  /** 订单应付总额（用于展示原始金额） */
  amountPayable?: string;
  /** 订单原价（优惠前），用于"原价 - 优惠"对比 */
  originalAmount?: number;
  /** 优惠金额，0 表示无优惠、不展示对比行 */
  discountAmount?: number;
  /** 本次余额抵扣金额，没有余额时为 0 */
  balanceDeduct?: number;
  /** 余额抵扣后还要付的钱；为 0 表示全额余额支付 */
  externalPay?: number;
  agree: boolean;
  submitting: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  balanceDeduct: 0,
  externalPay: -1,
  originalAmount: 0,
  discountAmount: 0,
});

/** 主金额：本次实际要付的钱（余额抵扣后）。老调用方不传 externalPay 时退化为应付金额 */
const mainAmount = computed(() =>
    props.externalPay < 0 ? Number(props.amountPayable || 0) : Number(props.externalPay || 0),
);

/** 主金额的口径文案：余额全抵时应说"本次支付 0"，而不是让人以为还有一笔应付没付 */
const mainLabel = computed(() => {
  if (props.externalPay < 0) {
    return '应付金额：';
  }
  if (props.balanceDeduct > 0 && props.externalPay === 0) {
    return '本次支付（余额全额抵扣）：';
  }
  return props.balanceDeduct > 0 ? '还需支付：' : '应付金额：';
});

const originalValue = computed(() => Number(props.originalAmount || 0));
const discountValue = computed(() => Number(props.discountAmount || 0));

function money(value: number | undefined) {
  return Number(value || 0).toFixed(2);
}

// 定义 Emits
defineEmits<{
  (e: 'update:agree', value: boolean): void;
  (e: 'submit-order'): void;
}>();
</script>

<style scoped lang="scss">
.bottom-pay {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  box-sizing: border-box;
  background: #fff;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.08);

  .submit-wrapper {
    margin-top: 4px;
  }

  .total-card {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 16px;
    font-weight: 600;
    color: #1a1a1a;

    .total-text {
      display: flex;
      flex-direction: column;
      gap: 2px;

      .total-label {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }

      .deduct-tag {
        padding: 0 6px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 500;
        line-height: 1.6;
        color: #ee5b3f;
        background: #fff1ec;
      }

      .discount-line {
        font-size: 11.5px;
        font-weight: 400;
        color: #999;

        .dash {
          margin: 0 2px;
        }
      }
    }

    .total-price {
      color: #ee5b3f;
      font-size: 22px;
      font-weight: 700;
    }
  }

  .agreement-wrapper {
    margin: 8px 0 10px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: flex-start;

    .agree-checkbox {
      --van-checkbox-icon-size: 16px;
      --van-checkbox-checked-icon-color: #ee5b3f;
      font-size: 13px;
      line-height: 1.5;
    }

    .agreement-link {
      color: #1677FF;
      cursor: pointer;
    }
  }
}
</style>