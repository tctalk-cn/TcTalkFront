<template>
  <div class="learn-order-confirm">
    <HeaderTop go-back="true" head-title="确认订单"></HeaderTop>

    <div class="product-card">
      <div class="product-card__title">{{ title || '课程' }}</div>
      <div class="product-card__sku" v-if="skuName">{{ skuName }}</div>
      <div class="product-card__price">¥{{ amountText }}</div>
    </div>

    <OrderPayMethods :pay-method="payMethod" @update:pay-method="payMethod = $event"/>

    <div class="tip">支付成功后课程权益将自动开通（当前为模拟支付，可直接完成）。</div>

    <div class="pay-bar">
      <van-checkbox v-model="agree" shape="round" class="pay-bar__agree">
        我已阅读并同意<span @click.stop="router.push('/vipOrder/protocol')" class="pay-bar__link">《会员服务协议》</span>
      </van-checkbox>
      <div class="pay-bar__submit">
        <span class="pay-bar__amount">¥{{ amountText }}</span>
        <van-button type="primary" round :loading="submitting" :disabled="!agree" @click="onSubmitOrder">
          立即支付
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {closeToast, showLoadingToast, showToast} from 'vant';
import HeaderTop from '@/components/layout/header/HeaderTop.vue';
import OrderPayMethods from '@/views/order/components/OrderPayMethods.vue';
import {usePayStore} from '@/stores/pay_store.ts';
import {checkAccess, currentUserId} from '@/api/learn/learn_api.ts';
import {useLearnStore} from '@/stores/learn_store.ts';
import {isOk} from '@/utils/result.ts';

const route = useRoute();
const router = useRouter();
const learnStore = useLearnStore();
const {generateRequestId, createAndPay} = usePayStore();

const orderId = String(route.query.orderId || '');
const orderNo = String(route.query.orderNo || '');
const amount = computed(() => Number(route.query.amount || 0));
const amountText = computed(() => amount.value.toFixed(2));
const title = String(route.query.title || '课程');
const skuName = String(route.query.skuName || '');
const curriculumId = String(route.query.curriculumId || '');
const productCode = String(route.query.productCode || '');

// 轮询课程权益是否已发放（内部支付通常已同步发放，外部渠道走回调有延迟）
const pollAccessGranted = async (times = 6, intervalMs = 1000): Promise<boolean> => {
  const userId = currentUserId();
  if (!userId || !productCode) return false;
  const familyId = learnStore.currentChild?.familyId;
  for (let i = 0; i < times; i++) {
    try {
      const access = await checkAccess({userId, productCode, familyId});
      if (access?.allowed) return true;
    } catch (e) {
      // 忽略单次失败，继续轮询
    }
    await new Promise(res => setTimeout(res, intervalMs));
  }
  return false;
};

const agree = ref(false);
const payMethod = ref<'WECHAT' | 'ALIPAY'>('ALIPAY');
const submitting = ref(false);

const goBackToCourse = () => {
  if (curriculumId) {
    router.replace(`/learn/curriculum/${curriculumId}`);
  } else {
    router.replace('/learn');
  }
};

const onSubmitOrder = async () => {
  if (!agree.value) {
    showToast('请阅读并同意服务协议');
    return;
  }
  if (!orderId || !orderNo) {
    showToast('订单信息缺失，请重新下单');
    return;
  }
  if (submitting.value) return;
  submitting.value = true;
  const loading = showLoadingToast({message: '创建支付单中...', forbidClick: true, duration: 0});
  try {
    const reqRes = await generateRequestId({
      orderId,
      orderNo,
      channelCode: payMethod.value,
      bizType: 'PAY',
    } as any);
    if (!isOk(reqRes)) {
      showToast(reqRes?.message || '生成支付请求失败');
      return;
    }
    const requestId = reqRes.data;

    const payRes = await createAndPay({
      orderId,
      orderNo,
      channelCode: payMethod.value,
      requestId,
      clientType: 'H5',
      bizType: 'PAY',
    } as any);
    if (!isOk(payRes)) {
      showToast(payRes?.message || '创建支付单失败');
      return;
    }
    const payResponse = payRes.data;

    if (payResponse.internalPaySuccess) {
      // 内部/模拟支付：权益通常已随 createAndPay 同步发放，主动确认一次后回课程即可继续学习
      const granted = await pollAccessGranted();
      if (granted && curriculumId) {
        showToast('支付成功，课程已开通');
        await router.replace(`/learn/curriculum/${curriculumId}`);
      } else {
        await router.replace(`/pay/paymentResult?paymentRecordId=${payResponse.paymentRecordId}`);
      }
    } else if (payResponse.payUrl) {
      const payWindow = window.open('', '_blank');
      if (payWindow) {
        payWindow.document.write(payResponse.payUrl);
        payWindow.document.close();
      } else {
        showToast('支付页面未能自动打开，请检查浏览器设置');
      }
      await router.replace({path: '/pay/paymentResult', query: {paymentRecordId: payResponse.paymentRecordId}});
    } else {
      showToast('支付结果获取失败');
    }
  } catch (e) {
    console.error('课程支付异常:', e);
    showToast('网络错误，请稍后重试');
  } finally {
    closeToast();
    submitting.value = false;
  }
};

// 未拿到订单信息时兜底返回
if (!orderId || !orderNo) {
  goBackToCourse();
}
</script>

<style lang="scss" scoped>
.learn-order-confirm {
  min-height: 100vh;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
  padding-bottom: calc(6.5rem + env(safe-area-inset-bottom));
}

.product-card {
  margin: 0.3rem;
  padding: 0.7rem 0.8rem;
  background: #fff;
  border-radius: 0.5rem;

  &__title {
    @include sc(0.78rem, #222);
    font-weight: 700;
  }

  &__sku {
    margin-top: 0.16rem;
    @include sc(0.6rem, #999);
  }

  &__price {
    margin-top: 0.3rem;
    @include sc(1.05rem, #ee5b3f);
    font-weight: 700;
  }
}

.tip {
  margin: 0.3rem 0.5rem;
  @include sc(0.58rem, #98a2b3);
}

.pay-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  background: #fff;
  padding: 0.5rem 0.8rem calc(0.5rem + env(safe-area-inset-bottom));
  box-shadow: 0 -0.1rem 0.5rem rgba(31, 51, 82, 0.06);

  &__agree {
    margin-bottom: 0.4rem;
    :deep(.van-checkbox__label) {
      font-size: 0.6rem;
      color: #666;
    }
  }

  &__link {
    color: $blue;
  }

  &__submit {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__amount {
    @include sc(0.9rem, #ee5b3f);
    font-weight: 700;
  }
}
</style>
