<template>
  <div v-if="orderForConfirm" class="order-confirm-container">
    <HeaderTop go-back="true" head-title="确认订单">
    </HeaderTop>
    <div class="scroll-content">
      <OrderProductCard
          :productName="orderForConfirm.productName"
          :skuImgUrl="orderForConfirm.orderItemDTO?.skuImgUrl || orderForConfirm.orderImgUrl"
          :promotionAmount="promotionAmountValue"
          :originalPrice="orderForConfirm.orderItemDTO?.originalPrice || orderForConfirm.amountTotal"
          :promotionLabelDesc="orderForConfirm.orderVipExtDTO?.promotionLabelDesc"
          :productDesc="orderForConfirm.productDesc"
          :countdownText="countdownText"
      />

      <OrderDurationCard :duration="orderForConfirm.orderVipExtDTO?.duration"/>

      <BenefitList :benefits="orderForConfirm.orderVipExtDTO?.benefits || []" class="card benefit-list"/>

      <AutoRenewNotice v-if="showAutoRenew"
                       :renewPrice="orderForConfirm.orderVipExtDTO.renewPrice"
      />

      <!-- 余额优先：先把可用余额和差额展示清楚，用户才知道这次到底付多少 -->
      <OrderBalanceCard
          :balance="balance"
          :amount-payable="amountPayableNumber"
      />

      <OrderPayMethods
          :pay-method="payMethod"
          :disabled="externalPay === 0 && walletUse > 0"
          :tip="payMethodTip"
          @update:pay-method="handlePayMethodChange"
      />
    </div>

    <OrderPayBar
        :amountPayable="String(amountPayableNumber)"
        :original-amount="originalAmountNumber"
        :discount-amount="discountAmountNumber"
        :balance-deduct="walletUse"
        :external-pay="externalPay"
        :agree="agree"
        :submitting="submitting"
        @update:agree="handleAgreeChange"
        @submit-order="onSubmitOrder"
    />
  </div>
</template>

<script setup lang="ts">
import {ref, computed, onMounted, onUnmounted, type Ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {closeToast, showLoadingToast, showToast} from 'vant';
import {useOrderStore} from "@/stores/order_store.ts";
import {VipOrderDTO} from "@/models/order.ts";
import AutoRenewNotice from "@/views/order/components/AutoRenewNotice.vue";
import BenefitList from "@/views/order/components/BenefitList.vue";
import {usePayStore} from "@/stores/pay_store.ts";
import {useMemberBalanceSummary} from "@/api/member/asset_api.ts";

// 导入抽象的子组件
import OrderProductCard from '@/views/order/components/OrderProductCard.vue';
import OrderDurationCard from '@/views/order/components/OrderDurationCard.vue';
import OrderPayBar from '@/views/order/components/OrderPayBar.vue';
import OrderPayMethods from '@/views/order/components/OrderPayMethods.vue';
import OrderBalanceCard from '@/views/order/components/OrderBalanceCard.vue';
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {isOk} from "@/utils/result.ts";
import {openCashier} from "@/utils/pay.ts";

const route = useRoute();
const router = useRouter();
const {findPendingVipOrderDetail} = useOrderStore();
const {generateRequestId, createAndPay} = usePayStore();

const showAutoRenew = ref(false);
const orderForConfirm: Ref<VipOrderDTO | null> = ref(null);
const agree = ref(false);
const payMethod = ref<'WECHAT' | 'ALIPAY'>('ALIPAY');
const submitting = ref(false);

// --- 余额优先支付 ---
/** 会员钱包可用余额（元），查不到按 0 处理，不影响下单 */
const balance = ref(0);

const amountPayableNumber = computed(() => {
  const order = orderForConfirm.value;
  if (!order) {
    return 0;
  }
  // 应付金额是页面所有金额展示的基准，字段缺失时绝不能算成 0（会让用户以为免费）
  const payable = Number(order.amountPayable ?? NaN);
  if (Number.isFinite(payable) && payable > 0) {
    return payable;
  }
  const paid = Number(order.amountPaid ?? NaN);
  if (Number.isFinite(paid) && paid > 0) {
    return paid;
  }
  return Math.max(originalAmountNumber.value - discountAmountNumber.value, 0);
});

/** 原价（优惠前）：展示"原价 720 → 实付 360"的对比，避免用户把原价当成要付的钱 */
const originalAmountNumber = computed(() => {
  const order = orderForConfirm.value;
  if (!order) {
    return 0;
  }
  const total = Number(order.amountTotal || 0);
  if (total > 0) {
    return total;
  }
  // 总额缺失时用「明细原价 + 优惠」反推，保证对比行不会出现 0
  return Number(order.orderItemDTO?.originalPrice || 0) + Number(order.amountDiscount || 0);
});

/** 优惠金额：订单级字段优先；为空时用「原价 - 应付」反推 */
const discountAmountNumber = computed(() => {
  const order = orderForConfirm.value;
  if (!order) {
    return 0;
  }
  const discount = Number(order.amountDiscount ?? 0);
  if (discount > 0) {
    return discount;
  }
  const payable = Number(order.amountPayable ?? order.amountPaid ?? 0);
  return Math.max(originalAmountNumber.value - payable, 0);
});

/**
 * 商品卡上的立减金额。
 *
 * <p>后端把促销信息分成两处：订单级 promotionAmount/amountDiscount 有值，
 * 而明细 orderItemDTO 的 promotionAmount 常常是空 —— 只看明细会导致
 * 卡片按原价 720 显示现价、且没有划线对比，看起来像要付 720 却只扣 360。</p>
 */
const promotionAmountValue = computed(() => {
  const order = orderForConfirm.value;
  if (!order) {
    return '';
  }
  const fromOrder = Number(order.promotionAmount || 0) || Number(order.amountDiscount || 0);
  return fromOrder > 0 ? fromOrder.toFixed(2) : '';
});

/** 本次余额抵扣金额：与后端 PayServiceImpl 的拆分口径一致（能全付就全付） */
const walletUse = computed(() => {
  if (balance.value <= 0) {
    return 0;
  }
  const use = Math.min(balance.value, amountPayableNumber.value);
  return Math.round(use * 100) / 100;
});

/** 还需要走第三方渠道的差额；为 0 说明余额已全额支付 */
const externalPay = computed(() => {
  const diff = amountPayableNumber.value - walletUse.value;
  return diff > 0 ? Math.round(diff * 100) / 100 : 0;
});

const payMethodTip = computed(() => {
  if (walletUse.value > 0 && externalPay.value === 0) {
    return '余额已全额抵扣，无需选择';
  }
  if (walletUse.value > 0) {
    return `仅需支付差额 ¥${externalPay.value.toFixed(2)}`;
  }
  return '';
});

// 倒计时状态
const remainingSeconds = ref(0);
const countdownText = ref('');
let timer: number | undefined;

// --- 生命周期与数据获取 ---

onMounted(async () => {
  const orderId = route.query.orderId as string;
  const orderNo = route.query.orderNo as string;

  if (timer) clearInterval(timer);

  const res = await findPendingVipOrderDetail(orderId, orderNo);

  if (!isOk(res) || !res.data) {
    showToast(res?.message || "获取订单明细失败，请重试");
    await router.replace("/orderCenter/orders");
    return;
  }

  orderForConfirm.value = res.data;

  // 余额查询与订单查询并行发起更省时间，这里放在订单落地之后再读一次，
  // 失败不阻断下单（余额查不到就当 0，走第三方渠道）
  loadBalance();

  // 自动续费显示
  if (orderForConfirm.value.orderVipExtDTO?.billingMode === 'RECURRING') {
    showAutoRenew.value = true;
  }

  // 支付倒计时
  if (orderForConfirm.value.expireTime) {
    const expireTimestamp = new Date(orderForConfirm.value.expireTime).getTime();
    const now = Date.now();
    // 确保剩余秒数不为负
    remainingSeconds.value = Math.max(Math.floor((expireTimestamp - now) / 1000), 0);

    updateCountdown();

    if (remainingSeconds.value > 0) {
      timer = window.setInterval(() => {
        if (remainingSeconds.value > 0) {
          remainingSeconds.value--;
          updateCountdown();
        } else {
          countdownText.value = '已过期';
          clearInterval(timer);
          // 订单过期后，可以考虑禁用按钮或弹出提示
        }
      }, 1000);
    } else {
      countdownText.value = '已过期';
    }
  }
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

// --- 事件与逻辑处理 ---

/**
 * 读充值余额（会员钱包）。
 *
 * <p>只用于展示拆分，真正的扣减在订单域 PayServiceImpl 里做：
 * 前端算得再准也不能作为扣款依据，否则绕过接口就能白拿。</p>
 */
async function loadBalance() {
  try {
    const res = await useMemberBalanceSummary();
    if (isOk(res) && res.data) {
      balance.value = Number(res.data.balance || 0);
    }
  } catch (e) {
    // 余额接口异常不影响下单流程
    console.warn('查询余额失败，按 0 处理', e);
    balance.value = 0;
  }
}

function updateCountdown() {
  const minutes = Math.floor(remainingSeconds.value / 60);
  const seconds = remainingSeconds.value % 60;
  countdownText.value = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// 子组件 emit 更新
const handlePayMethodChange = (method: 'WECHAT' | 'ALIPAY') => {
  payMethod.value = method;
};
const handleAgreeChange = (value: boolean) => {
  agree.value = value;
};

const onSubmitOrder = async () => {
  if (!agree.value) {
    showToast('请阅读并同意《会员服务协议》');
    return;
  }

  if (submitting.value) {
    return;
  }

  if (remainingSeconds.value <= 0) {
    showToast('当前订单已过期，请重新下单');
    return;
  }

  submitting.value = true;

  const loading = showLoadingToast({
    message: "创建支付单中...",
    forbidClick: true,
    duration: 0
  });

  try {
    const order = orderForConfirm.value!;

    // 1. 生成支付请求 ID
    const reqRes = await generateRequestId({
      orderId: order.id,
      orderNo: order.orderNo,
      channelCode: payMethod.value,
      bizType: 'PAY'
    });

    if (!isOk(reqRes)) {
      showToast(reqRes?.message || '生成支付请求失败');
      return;
    }
    const requestId = reqRes.data;

    // 2. 创建支付单并支付
    const payRes = await createAndPay({
      orderId: order.id,
      orderNo: order.orderNo,
      channelCode: payMethod.value,
      requestId: requestId,
      clientType: 'H5',
      bizType: 'PAY',
    });

    if (!isOk(payRes)) {
      showToast(payRes?.message || '创建支付单失败');
      return;
    }

    const payResponse = payRes.data;

    if (payResponse.internalPaySuccess) {
      // 内部支付成功（余额/溢缴款）：统一回支付结果页，参数名用 paymentRecordId，
      // 和外部支付分支、OrderPayResult 的读取口径保持一致
      await router.push({
        path: '/pay/paymentResult',
        query: {paymentRecordId: payResponse.paymentRecordId},
      });
    } else if (payResponse.payUrl) {
      // 外部 H5 支付：按地址打开收银台（此处曾把 payUrl 当 HTML 写入空窗口，只显示一串地址）
      if (!openCashier(payResponse.payUrl)) {
        showToast('支付页面未能自动打开，请检查浏览器设置');
      }

      // 自身跳转到支付状态页
      await router.replace({
        path: '/pay/paymentResult',
        query: {
          paymentRecordId: payResponse.paymentRecordId,
        }
      });
    }

  } catch (error) {
    console.error("支付提交异常:", error);
    showToast("网络错误，请稍后重试");
  } finally {
    closeToast();
    submitting.value = false;
  }
};
</script>

<style scoped lang="scss">
.order-confirm-container {
  background: #f5f5f5;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  height: 100vh;

  .scroll-content {
    flex: 1;
    overflow-y: auto;
    // 给底部固定的金额+提交栏留出空间，避免最后一张卡片被遮挡
    padding-bottom: calc(10rem + env(safe-area-inset-bottom));
    -webkit-overflow-scrolling: touch;
  }

  .card {
    background: #fff;
    margin: 12px;
    padding: 16px;
    border-radius: 16px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  }

  .benefit-list {
    margin: 12px;
    padding: 12px;
    border-radius: 16px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  }
}
</style>