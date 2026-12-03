<template>
  <div class="after-sale-container">
    <HeaderTop go-back="true" head-title="售后详情"/>

    <div class="scroll-content">
      <!-- 顶部状态 -->
      <div class="status-hero" :class="statusTone">
        <div class="hero-icon">{{ statusIcon }}</div>
        <div class="hero-text">{{ statusText }}</div>
        <div class="hero-desc">{{ statusDesc }}</div>
      </div>

      <!-- 退款信息 -->
      <div class="card">
        <div class="card-title">退款信息</div>
        <div class="info-row">
          <span class="label">退款金额</span>
          <span class="value amount">¥{{ refundAmount }}</span>
        </div>
        <div class="info-row">
          <span class="label">退款单号</span>
          <span class="value">{{ refundNo }}</span>
        </div>
        <div class="info-row">
          <span class="label">退款原因</span>
          <span class="value">{{ refundReason }}</span>
        </div>
        <div class="info-row">
          <span class="label">退款方式</span>
          <span class="value">{{ refundChannelDesc }}</span>
        </div>
        <div class="info-row">
          <span class="label">申请时间</span>
          <span class="value">{{ applyTimeText }}</span>
        </div>
        <div v-if="finishTimeText" class="info-row">
          <span class="label">处理时间</span>
          <span class="value">{{ finishTimeText }}</span>
        </div>
        <div v-if="originalTradeNo" class="info-row">
          <span class="label">原支付交易号</span>
          <span class="value ellipsis">{{ originalTradeNo }}</span>
        </div>
      </div>

      <!-- 售后进度 -->
      <div class="card">
        <div class="card-title">售后进度</div>
        <div class="timeline">
          <div
              v-for="(step, index) in steps"
              :key="step.title"
              class="timeline-item"
              :class="{ done: step.done, active: step.active, error: step.error }"
          >
            <div class="timeline-axis">
              <span class="dot"></span>
              <span v-if="index !== steps.length - 1" class="line"></span>
            </div>
            <div class="timeline-content">
              <div class="step-title">{{ step.title }}</div>
              <div class="step-time">{{ step.time }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 关联订单 -->
      <div class="card">
        <div class="card-title">关联订单</div>
        <div class="order-preview">
          <div class="preview-cover">
            <img :src="productImgUrl" alt=""/>
          </div>
          <div class="preview-info">
            <div class="preview-name">{{ productName }}</div>
            <div class="preview-meta">订单号：{{ orderNo || '-' }}</div>
            <div class="preview-meta" v-if="amountPaid">实付金额：¥{{ amountPaid }}</div>
          </div>
        </div>
        <div v-if="orderId && orderNo" class="order-link" @click="goOrderDetail">
          查看订单详情
          <van-icon name="arrow"/>
        </div>
      </div>

      <!-- 联系客服 -->
      <CustomerServiceEntry @click="customerServiceVisible = true"/>

      <div v-if="loaded && !record" class="empty-tip">暂无退款记录，如有疑问请联系客服</div>
    </div>

    <!-- 客服会话 -->
    <CustomerChatPopup
        v-model:show="customerServiceVisible"
        :order-id="orderId"
        :order-no="orderNo"
        :order-status="orderStatus"
        :refund-status="refundStatus"
        :pay-amount="amountPaid"
        :product-name="productName"
        :product-img-url="productImgUrl"
    />
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";

import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import CustomerServiceEntry from "@/views/order/components/CustomerServiceEntry.vue";
import CustomerChatPopup from "@/views/order/components/CustomerChatPopup.vue";

import {useOrderStore} from "@/stores/order_store";
import {RefundRecordDTO} from "@/models/refund.ts";
import defaultCover from "@/assets/images/vip.png";

const route = useRoute();
const router = useRouter();
const {findRefundDetail} = useOrderStore();

const orderId = ref<string>((route.query.orderId as string) || '');
const orderNo = ref<string>((route.query.orderNo as string) || '');
const orderStatus = ref<string>((route.query.orderStatus as string) || '');

const record = ref<RefundRecordDTO | null>(null);
const loaded = ref(false);
const customerServiceVisible = ref(false);

/** 无退款记录时，用列表带过来的状态兜底（7=已退款） */
const fallbackStatus = computed(() => {
  const queryRefundStatus = Number(route.query.refundStatus);
  if (!Number.isNaN(queryRefundStatus) && queryRefundStatus > 0) {
    return queryRefundStatus;
  }
  return Number(route.query.orderStatus) === 7 ? 2 : 0;
});

const refundStatus = computed(() => record.value?.refundStatus ?? fallbackStatus.value);

const STATUS_TEXT: Record<number, string> = {
  0: '未申请退款',
  1: '退款处理中',
  2: '退款成功',
  3: '退款失败',
};

const STATUS_DESC: Record<number, string> = {
  0: '暂未查询到退款申请记录',
  1: '商家正在处理退款申请，请耐心等待',
  2: '退款已按原支付渠道退回，请注意查收',
  3: '退款处理失败，请联系客服协助处理',
};

const STATUS_ICON: Record<number, string> = {
  0: '📄',
  1: '⏳',
  2: '✅',
  3: '⚠️',
};

const statusText = computed(() => STATUS_TEXT[refundStatus.value] || '售后处理中');
const statusDesc = computed(() => STATUS_DESC[refundStatus.value] || '');
const statusIcon = computed(() => STATUS_ICON[refundStatus.value] || '📄');
const statusTone = computed(() => {
  if (refundStatus.value === 2) return 'success';
  if (refundStatus.value === 3) return 'failed';
  if (refundStatus.value === 1) return 'processing';
  return 'idle';
});

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const refundAmount = computed(() => record.value?.refundAmount || '0.00');
const refundNo = computed(() => record.value?.refundNo || '-');
const refundReason = computed(() => record.value?.refundReason || '-');
const refundChannelDesc = computed(() => record.value?.refundChannelDesc || '原路退回');
const applyTimeText = computed(() => formatTime(record.value?.applyTime) || '-');
const finishTimeText = computed(() => formatTime(record.value?.finishTime));
const originalTradeNo = computed(() => record.value?.originalTradeNo || '');

const productName = computed(() => record.value?.productName || '订单商品');
const productImgUrl = computed(() => record.value?.skuImgUrl || defaultCover);
const amountPaid = computed(() => record.value?.amountPaid || '');

/** 售后进度节点 */
const steps = computed(() => {
  const code = refundStatus.value;
  const applied = code >= 1 || code === 3;
  return [
    {
      title: '提交退款申请',
      time: applyTimeText.value,
      done: applied,
      active: false,
      error: false,
    },
    {
      title: '商家审核处理',
      time: code === 1 ? '处理中' : (code === 2 || code === 3 ? finishTimeText.value || '已处理' : '待处理'),
      done: code === 2 || code === 3,
      active: code === 1,
      error: code === 3,
    },
    {
      title: '退款到账',
      time: code === 2 ? '已原路退回' : (code === 3 ? '退款失败' : '等待退款'),
      done: code === 2,
      active: false,
      error: code === 3,
    },
  ];
});

const goOrderDetail = () => {
  router.push({
    path: '/orderCenter/orderDetail',
    query: {
      orderId: orderId.value,
      orderNo: orderNo.value,
    },
  });
};

const loadAfterSaleDetail = async () => {
  if (!orderNo.value) {
    loaded.value = true;
    return;
  }
  try {
    const res = await findRefundDetail(orderNo.value);
    if (res?.code !== '200') {
      showToast(res?.message || '获取售后详情失败');
      loaded.value = true;
      return;
    }
    record.value = res.data || null;
  } catch (e: any) {
    const status = e?.response?.status ?? e?.status;
    if (status === 401) {
      showToast('登录已过期，请重新登录');
    } else {
      showToast(e?.message || '获取售后详情失败');
    }
  } finally {
    loaded.value = true;
  }
};

onMounted(() => {
  loadAfterSaleDetail();
});
</script>

<style scoped lang="scss">
.after-sale-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f5f6f8;
  padding-bottom: env(safe-area-inset-bottom);
}

.scroll-content {
  flex: 1;
  padding: 12px;
  padding-bottom: calc(16px + env(safe-area-inset-bottom));
}

.status-hero {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 18px 16px;
  margin-bottom: 12px;
  border-radius: 16px;
  background: #fff;
  border: 1px solid #f0f0f0;

  .hero-icon {
    font-size: 22px;
  }

  .hero-text {
    font-size: 17px;
    font-weight: 700;
    color: #1a1a1a;
  }

  .hero-desc {
    font-size: 12px;
    line-height: 1.6;
    color: #999;
  }

  &.processing {
    background: #fff8ef;
    border-color: #ffe6c7;

    .hero-text {
      color: #ff8f1f;
    }
  }

  &.success {
    background: #f2fcf6;
    border-color: #d6f5e3;

    .hero-text {
      color: #12b76a;
    }
  }

  &.failed {
    background: #fff1f0;
    border-color: #ffd9d6;

    .hero-text {
      color: #f04438;
    }
  }
}

.card {
  background: #fff;
  border-radius: 16px;
  padding: 14px 16px;
  margin-bottom: 12px;
  border: 1px solid #f0f0f0;

  .card-title {
    margin-bottom: 10px;
    font-size: 14px;
    font-weight: 600;
    color: #1a1a1a;
  }

  .info-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;

    .label {
      flex: none;
      font-size: 12px;
      color: #999;
    }

    .value {
      flex: 1;
      min-width: 0;
      text-align: right;
      font-size: 12px;
      line-height: 1.5;
      color: #333;
      word-break: break-all;

      &.amount {
        font-size: 16px;
        font-weight: 700;
        color: #ff4444;
      }

      &.ellipsis {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  .timeline {
    .timeline-item {
      display: flex;
      gap: 10px;

      .timeline-axis {
        flex: none;
        width: 10px;
        display: flex;
        flex-direction: column;
        align-items: center;

        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #dcdfe6;
        }

        .line {
          flex: 1;
          width: 1px;
          min-height: 34px;
          background: #eceef1;
        }
      }

      .timeline-content {
        flex: 1;
        padding-bottom: 18px;

        .step-title {
          font-size: 13px;
          font-weight: 500;
          color: #999;
        }

        .step-time {
          margin-top: 2px;
          font-size: 11px;
          color: #bbb;
        }
      }

      &.done .dot {
        background: #12b76a;
      }

      &.done .step-title {
        color: #1a1a1a;
      }

      &.active .dot {
        background: #ff8f1f;
        box-shadow: 0 0 0 3px rgba(255, 143, 31, 0.15);
      }

      &.active .step-title {
        color: #ff8f1f;
      }

      &.error .dot {
        background: #f04438;
      }

      &.error .step-title,
      &.error .step-time {
        color: #f04438;
      }
    }
  }

  .order-preview {
    display: flex;
    align-items: center;

    .preview-cover {
      flex: none;
      width: 56px;
      height: 56px;
      margin-right: 12px;
      border-radius: 10px;
      overflow: hidden;
      background: #f7f8fa;

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .preview-info {
      flex: 1;
      min-width: 0;

      .preview-name {
        font-size: 13px;
        font-weight: 500;
        color: #1a1a1a;
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .preview-meta {
        margin-top: 4px;
        font-size: 11px;
        color: #999;
      }
    }
  }

  .order-link {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px dashed #f2f2f2;
    font-size: 12px;
    color: #666;
    cursor: pointer;

    .van-icon {
      font-size: 12px;
      color: #c8c9cc;
    }
  }
}

.empty-tip {
  margin-top: 4px;
  text-align: center;
  font-size: 12px;
  color: #999;
}
</style>
