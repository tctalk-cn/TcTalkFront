<template>
  <div class="pay-methods-card">
    <div class="section-title">支付方式</div>
    <div class="pay-method-list">
      <div
          v-for="method in methods"
          :key="method.value"
          class="pay-method-item"
          :class="{ active: payMethod === method.value }"
          @click="$emit('update:payMethod', method.value)"
      >
        <van-icon :name="method.icon" :color="method.color" size="24" class="pay-icon"/>
        <div class="pay-method-label">
          <span class="pay-method-name">{{ method.label }}</span>
          <span class="pay-method-desc">{{ method.desc }}</span>
        </div>
        <van-icon v-if="payMethod === method.value" name="success" size="20" class="pay-method-checked"/>
        <span v-else class="pay-method-unchecked"/>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {PropType} from 'vue';

type PayMethod = 'WECHAT' | 'ALIPAY';

interface PayMethodOption {
  value: PayMethod;
  label: string;
  desc: string;
  icon: string;
  color: string;
}

const methods: PayMethodOption[] = [
  {value: 'ALIPAY', label: '支付宝', desc: '推荐使用支付宝支付', icon: 'alipay', color: '#1677FF'},
  {value: 'WECHAT', label: '微信支付', desc: '支持微信扫码/H5 支付', icon: 'wechat', color: '#1AAD19'},
];

defineProps({
  payMethod: {
    type: String as PropType<PayMethod>,
    default: 'ALIPAY',
  },
});

defineEmits<{
  (e: 'update:payMethod', method: PayMethod): void;
}>();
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
}

.pay-method-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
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
    border-color: #ff4444;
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
  font-size: 15px;
  font-weight: 500;
  color: #1a1a1a;
  line-height: 1.4;
}

.pay-method-desc {
  margin-top: 2px;
  font-size: 12px;
  color: #999;
  line-height: 1.4;
}

.pay-method-checked {
  flex: 0 0 auto;
  color: #ff4444;
}

.pay-method-unchecked {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  border: 1px solid #d9d9d9;
  border-radius: 50%;
  box-sizing: border-box;
}
</style>
