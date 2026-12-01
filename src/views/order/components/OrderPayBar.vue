<template>
  <div class="bottom-pay">
    <div class="total-card">
      <div class="total-text">应付金额：</div>
      <div class="total-price">¥ {{ amountPayable }}</div>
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
          color="#ff4444"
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
import { useRouter } from 'vue-router';

const router = useRouter();

interface Props {
  amountPayable?: string;
  agree: boolean;
  submitting: boolean;
}

defineProps<Props>();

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

    .total-price {
      color: #ff4444;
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
      --van-checkbox-checked-icon-color: #ff4444;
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