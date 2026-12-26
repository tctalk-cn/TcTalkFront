<template>
  <div class="pay-result-page">
    <!-- 支付结果页是本项目的"流程终点页"，这里必须用固定落地页而不是 go-back-fallback：
         上一页通常是确认订单页/收银台，退回去会让用户重复下单 -->
    <HeaderTop go-back="true"  head-title="支付结果" go-back-url="/orderCenter/orders">
    </HeaderTop>
    <div class="content">
      <!-- 顶部状态 -->
      <div class="status-area">
        <div v-if="status === 'success'" class="success-wrapper">
          <div class="circle-bg"></div>
          <svg class="checkmark" viewBox="0 0 52 52">
            <circle class="check-circle" cx="26" cy="26" r="25" />
            <path class="check" fill="none" d="M14 27l7 7 17-17"/>
          </svg>
          <div class="status-text">支付成功</div>
        </div>

        <div v-else-if="status === 'fail'" class="fail-wrapper">
          <van-icon name="cross" size="64px" color="#ee5b3f" />
          <div class="status-text">支付失败</div>
        </div>

        <div v-else class="pending-wrapper">
          <van-loading size="32px" color="#ff9900" />
          <div class="status-text">支付中...</div>
        </div>
      </div>

      <!-- 支付明细 -->
      <div class="result-card" v-if="paymentRecord">
        <div class="order-info">
          <div>商品: {{ paymentRecord.subject }}</div>
          <div>金额: ¥ {{ paymentRecord.amount }}</div>
          <div>订单号: {{ paymentRecord.orderNo }}</div>
          <div v-if="paymentRecord.paymentTime">支付时间: {{ formattedPaymentTime }}</div>
          <div v-if="status === 'fail' && paymentRecord.errorMessage" class="fail-info">
            支付失败原因: {{ paymentRecord.errorMessage }}
          </div>
        </div>

        <div class="button-group">
          <van-button
              type="primary"
              block
              @click="onGoMember"
              :loading="loadingBenefits"
              v-if="status === 'success'"
          >查看会员权益</van-button>

          <van-button
              type="default"
              block
              @click="onRetry"
              v-if="status === 'fail'"
          >重新支付</van-button>
        </div>
      </div>
    </div>

    <!-- 会员权益弹层 -->
    <van-popup
        v-model:show="showBenefits"
        position="bottom"
        round
        closeable
        class="benefit-popup"
    >
      <div class="popup-header">我的会员权益</div>
      <div class="popup-body">
        <div v-if="vipOrder?.orderVipExtDTO?.startTime" class="validity-card">
          <div class="validity-title">会员有效期</div>
          <div class="validity-range">
            {{ formatDate(vipOrder?.orderVipExtDTO?.startTime) }}
            <span class="validity-sep">至</span>
            {{ formatDate(vipOrder?.orderVipExtDTO?.endTime) }}
          </div>
          <div v-if="vipOrder?.orderVipExtDTO?.duration" class="validity-duration">
            共 {{ vipOrder?.orderVipExtDTO?.duration }} 天
          </div>
        </div>

        <div class="benefit-section">
          <div class="benefit-section-title">权益明细</div>
          <div v-if="benefits.length" class="benefit-list">
            <div v-for="(benefit, index) in benefits" :key="index" class="benefit-item">
              <van-icon name="passed" color="#ee5b3f" size="16"/>
              <div class="benefit-content">
                <span class="benefit-name">{{ benefit.benefitName }}</span>
                <span v-if="benefit.benefitDesc" class="benefit-desc">{{ benefit.benefitDesc }}</span>
              </div>
            </div>
          </div>
          <div v-else class="benefit-empty">暂无权益明细</div>
        </div>

        <div v-if="vipOrder?.orderVipExtDTO?.renewPrice" class="renew-tip">
          续费价 ¥{{ vipOrder?.orderVipExtDTO?.renewPrice }}
        </div>
      </div>
      <div class="popup-footer">
        <van-button type="primary" block round color="#ee5b3f" @click="onGoMemberCenter">
          查看会员中心
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePayStore } from "@/stores/pay_store.ts";
import { useOrderStore } from "@/stores/order_store.ts";
import { showToast } from "vant";
import { PaymentRecord } from "@/models/pay_record.ts";
import { MemberBenefit, VipOrderDTO } from "@/models/order.ts";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {isOk} from "@/utils/result.ts";
import {PAY_FUNNEL_STEP, currentPayTraceId, trackPayFunnel} from "@/utils/pay_funnel.ts";

const route = useRoute();
const router = useRouter();
const { findPayment } = usePayStore();
const { findVipOrderDetail } = useOrderStore();

const status = ref<'success' | 'fail' | 'pending'>('pending');
const paymentRecord = ref<PaymentRecord | null>(null);
const pollingInterval = ref<number | null>(null);
// 会员权益弹层
const showBenefits = ref(false);
const loadingBenefits = ref(false);
const vipOrder = ref<VipOrderDTO | null>(null);

const formattedPaymentTime = computed(() =>
    paymentRecord.value?.paymentTime
        ? new Date(paymentRecord.value.paymentTime).toLocaleString()
        : ''
);

const fetchPayment = async () => {
  const paymentRecordId = route.query.paymentRecordId as string;
  if (!paymentRecordId) return;

  const res = await findPayment(paymentRecordId);
  if (!isOk(res)) {
    showToast(res?.message || "获取支付单失败");
    return;
  }

  paymentRecord.value = res.data;
  const statusCode = paymentRecord.value.tradeStatus;
  status.value = mapPaymentStatus(statusCode);

  if (status.value === 'success' || status.value === 'fail') {
    stopPolling();
  } else {
    startPolling();
  }
};

const mapPaymentStatus = (statusCode: number): 'success' | 'fail' | 'pending' => {
  switch (statusCode) {
    case 2: // PAID
      return 'success';
    case 3: // FAILED
    case 4: // CLOSED
      return 'fail';
    default: // UNPAID(0), INTERNAL_DEDUCTING(10), INTERNAL_DEDUCTED(11), EXTERNAL_PAYING(20), MANUAL_PROCESSING(50)
      return 'pending';
  }
};

const startPolling = () => {
  if (pollingInterval.value) return;
  pollingInterval.value = window.setInterval(async () => {
    const paymentRecordId = paymentRecord.value?.id;
    if (!paymentRecordId) return;

    const res = await findPayment(paymentRecordId);
    if (!isOk(res)) return;

    paymentRecord.value = res.data;

    if (paymentRecord.value.tradeStatus === 2) {
      status.value = 'success';
      stopPolling();
    } else if (paymentRecord.value.tradeStatus === 3) {
      status.value = 'fail';
      stopPolling();
    }
  }, 1000);
};

const stopPolling = () => {
  if (pollingInterval.value) {
    clearInterval(pollingInterval.value);
    pollingInterval.value = null;
  }
};

/**
 * 上报付费漏斗的最后一步 "pay_success"。
 *
 * <p>为什么放在结果页而不是下单页：扫码/跳转支付的最终结果只有结果页（或轮询）才知道，
 * 下单页上报成功会把"拉起收银台"当成"付款完成"，转化率会虚高。
 * 用 paySuccessTracked 去重，避免轮询多次命中把成功量刷成多条。</p>
 */
const paySuccessTracked = ref(false);

const trackPaySuccess = () => {
  if (paySuccessTracked.value) return;
  paySuccessTracked.value = true;
  trackPayFunnel('member_pay_success', {
    step: PAY_FUNNEL_STEP.PAY_SUCCESS,
    orderId: vipOrder.value?.id ?? paymentRecord.value?.orderId,
    amount: vipOrder.value?.payAmount ?? paymentRecord.value?.amount,
    channel: paymentRecord.value?.channel,
    traceId: currentPayTraceId() || undefined,
  });
};

onMounted(() => {
  fetchPayment();
});

// 支付成功既可能来自首次查询，也可能来自轮询，统一在这里收口上报
watch(status, (current) => {
  if (current === 'success') trackPaySuccess();
});

const benefits = computed<MemberBenefit[]>(
    () => vipOrder.value?.orderVipExtDTO?.benefits ?? []
);

const formatDate = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

// 查看会员权益：拉取本次支付的 VIP 订单，展示有效期与权益明细
const onGoMember = async () => {
  const record = paymentRecord.value;
  if (!record?.orderId) {
    await router.push('/member');
    return;
  }

  if (loadingBenefits.value) return;
  loadingBenefits.value = true;
  try {
    const res = await findVipOrderDetail(String(record.orderId), record.orderNo);
    if (!isOk(res) || !res.data) {
      showToast(res?.message || '暂未获取到权益信息');
      return;
    }
    vipOrder.value = res.data;
    showBenefits.value = true;
  } catch (error) {
    console.error('获取会员权益失败:', error);
    showToast('网络异常，请稍后重试');
  } finally {
    loadingBenefits.value = false;
  }
};

const onGoMemberCenter = async () => {
  showBenefits.value = false;
  await router.push('/member');
};
const onRetry = () => router.replace('/order/pay' + window.location.search);
</script>

<style scoped lang="scss">
.pay-result-page {
  background: #f8f8f8;
  min-height: 100vh;

  .content {
    margin-top: 60px; /* 保留 NavBar 高度 */
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .status-area {
    margin-bottom: 40px;
    text-align: center;
    padding:1rem;

    .status-text {
      font-size: 22px;
      font-weight: bold;
      margin-top: 12px;
      word-break: break-word;
    }

    .success-wrapper {
      position: relative;
      width: 140px;
      height: 140px;
      margin: 0 auto;

      .circle-bg {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        background: #4cd964;
        box-shadow: 0 10px 20px rgba(0,0,0,0.15);
        animation: pulse 1.5s infinite;
      }

      .checkmark {
        position: absolute;
        top: 50%; left: 50%;
        transform: translate(-50%, -50%);
        width: 80px; height: 80px;

        .check-circle {
          fill: none;
          stroke: rgba(255,255,255,0.3);
          stroke-width: 4;
        }

        .check {
          stroke: #fff;
          stroke-width: 4;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 48;
          stroke-dashoffset: 48;
          animation: drawCheck 0.6s 0.4s forwards;
        }
      }
    }

    .fail-wrapper, .pending-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
  }

  .result-card {
    margin: 0 12px 60px;
    background: #fff;
    padding: 24px;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    width: 95%;
    max-width: 500px;
    text-align: left;

    .order-info {
      font-size: 16px;
      color: #555;
      margin: 12px 0;
      line-height: 1.6;

      div {
        word-break: break-word;
        white-space: normal;
        overflow: visible;
        text-overflow: clip;
        margin-bottom: 8px;
      }

      .fail-info { color: #ee5b3f; }
    }

    .button-group { margin-top: 16px; }
  }

  // 会员权益弹层
  .benefit-popup {
    max-height: 80vh;
    display: flex;
    flex-direction: column;
    padding-bottom: env(safe-area-inset-bottom);

    .popup-header {
      padding: 20px 20px 12px;
      font-size: 18px;
      font-weight: 600;
      color: #1a1a1a;
      text-align: center;
    }

    .popup-body {
      flex: 1;
      overflow-y: auto;
      padding: 0 20px 12px;
    }

    .validity-card {
      padding: 14px 16px;
      border-radius: 12px;
      background: linear-gradient(135deg, #fff2f0, #fff8f6);
      border: 1px solid #ffe0db;

      .validity-title {
        font-size: 13px;
        color: #999;
      }

      .validity-range {
        margin-top: 6px;
        font-size: 16px;
        font-weight: 600;
        color: #1a1a1a;

        .validity-sep {
          margin: 0 6px;
          font-size: 13px;
          font-weight: 400;
          color: #999;
        }
      }

      .validity-duration {
        margin-top: 4px;
        font-size: 12px;
        color: #ff7a45;
      }
    }

    .benefit-section {
      margin-top: 18px;

      .benefit-section-title {
        font-size: 15px;
        font-weight: 600;
        color: #1a1a1a;
        margin-bottom: 10px;
      }

      .benefit-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .benefit-item {
        display: flex;
        align-items: flex-start;
        padding: 12px 14px;
        border-radius: 10px;
        background: #fafafa;

        .benefit-content {
          margin-left: 8px;
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .benefit-name {
          font-size: 14px;
          font-weight: 500;
          color: #1a1a1a;
          line-height: 1.4;
        }

        .benefit-desc {
          margin-top: 2px;
          font-size: 12px;
          color: #999;
          line-height: 1.4;
          word-break: break-all;
        }
      }

      .benefit-empty {
        padding: 24px 0;
        text-align: center;
        font-size: 13px;
        color: #999;
      }
    }

    .renew-tip {
      margin-top: 12px;
      font-size: 13px;
      color: #999;
    }

    .popup-footer {
      padding: 12px 20px 16px;
      border-top: 1px solid #f2f2f2;
    }
  }
}

@keyframes drawCheck {
  to { stroke-dashoffset: 0; }
}

@keyframes pulse {
  0%, 100% { transform: scale(0.95); opacity: 0.7; }
  50% { transform: scale(1.05); opacity: 1; }
}
</style>
