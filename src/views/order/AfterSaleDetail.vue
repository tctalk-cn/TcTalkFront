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
        <div v-if="reasonCodeText" class="info-row">
          <span class="label">原因分类</span>
          <span class="value">{{ reasonCodeText }}</span>
        </div>
        <div v-if="auditRemark" class="info-row">
          <span class="label">审核意见</span>
          <span class="value">{{ auditRemark }}</span>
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

      <!-- 售后进度：优先用后端轨迹（谁在什么时间做了什么、依据是什么） -->
      <div class="card">
        <div class="card-title">售后进度</div>
        <div v-if="auditLogs.length" class="trace-list">
          <div
              v-for="(log, index) in auditLogs"
              :key="index"
              class="trace-item"
              :class="{ reject: log.approve === 0, done: index === auditLogs.length - 1 }"
          >
            <div class="trace-axis">
              <span class="dot"></span>
              <span v-if="index !== auditLogs.length - 1" class="line"></span>
            </div>
            <div class="trace-content">
              <div class="trace-title">
                {{ log.actionText || log.action }}
                <span class="trace-operator">{{ log.operator }}</span>
              </div>
              <div v-if="log.opinion" class="trace-opinion">{{ log.opinion }}</div>
              <div class="trace-time">{{ formatTime(log.createTime) }}</div>
            </div>
          </div>
        </div>
        <div v-else class="timeline">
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

        <!-- 待审核时轨迹里只有"提交申请"一条，补一句当前卡在哪，避免用户以为流程停住了 -->
        <div v-if="afterSaleStatus === 0" class="trace-pending">
          当前等待平台审核，审核通过后才会发起退款，审核期间订单权益不受影响
        </div>
      </div>

      <!-- 举证材料：用户自己上传的凭证可回看，避免"材料去哪了"的争议 -->
      <div v-if="evidenceList.length" class="card">
        <div class="card-title">举证材料</div>
        <div class="evidence-grid">
          <div
              v-for="(url, index) in evidenceList"
              :key="index"
              class="evidence-thumb"
              @click="previewIndex = index"
          >
            <img :src="url" alt=""/>
          </div>
        </div>
        <div class="evidence-hint">点击可查看大图，材料仅用于本次申诉审核</div>
      </div>

      <van-image-preview
          v-model:show="previewVisible"
          :images="evidenceList"
          :start-position="previewIndex"
      />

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
import {useFindLatestAfterSale} from "@/api/order/refund_api";
import {RefundRecordDTO} from "@/models/refund.ts";
import defaultCover from "@/assets/images/vip.png";

const route = useRoute();
const router = useRouter();
const {findRefundDetail} = useOrderStore();

const orderId = ref<string>((route.query.orderId as string) || '');
const orderNo = ref<string>((route.query.orderNo as string) || '');
const orderStatus = ref<string>((route.query.orderStatus as string) || '');

const record = ref<RefundRecordDTO | null>(null);
/**
 * 售后工单（打赏申诉等审核类工单在审核通过前没有退款记录，
 * 只看 record 会一直显示「未申请退款」，这里单独兜一层）
 */
const afterSale = ref<any>(null);
const loaded = ref(false);
const customerServiceVisible = ref(false);

/** 举证材料预览（下标 + 显隐） */
const previewIndex = ref(0);
const previewVisible = ref(false);

/** 无退款记录时，用列表带过来的状态兜底（7=已退款） */
const fallbackStatus = computed(() => {
  const queryRefundStatus = Number(route.query.refundStatus);
  if (!Number.isNaN(queryRefundStatus) && queryRefundStatus > 0) {
    return queryRefundStatus;
  }
  return Number(route.query.orderStatus) === 7 ? 2 : 0;
});

const refundStatus = computed(() => record.value?.refundStatus ?? fallbackStatus.value);

/** 是否会员订单：会员没有"商家"，退款由平台客服处理，且通过后订阅立即终止 */
const isVipOrder = computed(() => ['VIP', 'MEMBERSHIP_OPEN', 'MEMBERSHIP_RENEW']
    .includes(String(record.value?.orderType || '').toUpperCase()));

const STATUS_TEXT: Record<number, string> = {
  0: '未申请退款',
  1: '退款处理中',
  2: '退款成功',
  3: '退款失败',
  4: '审核中',
};

const STATUS_DESC: Record<number, string> = {
  0: '暂未查询到退款申请记录',
  1: '平台客服正在处理退款申请，请耐心等待',
  2: '退款已按原支付渠道退回，请注意查收',
  3: '退款处理失败，请联系客服协助处理',
  4: '申请已提交，等待平台审核；审核通过后才会发起退款',
};

const STATUS_ICON: Record<number, string> = {
  0: '📄',
  1: '⏳',
  2: '✅',
  3: '⚠️',
  4: '🕒',
};

/**
 * 售后单原始状态 → 文案。
 * 四档退款状态表达不了"待审核/待退款/已驳回"，所以有售后单时以它为准。
 */
const AFTER_SALE_STATUS_TEXT: Record<number, string> = {
  0: '售后审核中',
  1: '审核通过，待退款',
  2: '审核未通过',
  3: '退款处理中',
  4: '退款成功',
  5: '退款失败',
  6: '售后已关闭',
}

/** 当前售后单状态：优先用详情接口下发的 afterSaleStatus，其次兜底单独查到的工单 */
const afterSaleStatus = computed<number | undefined>(() => {
  const fromRecord = record.value?.afterSaleStatus
  if (fromRecord !== undefined && fromRecord !== null) return Number(fromRecord)
  const fromAfterSale = afterSale.value?.status
  return fromAfterSale === undefined || fromAfterSale === null ? undefined : Number(fromAfterSale)
})

const statusText = computed(() => {
  if (afterSaleStatus.value !== undefined) {
    return AFTER_SALE_STATUS_TEXT[afterSaleStatus.value] || '售后处理中'
  }
  return STATUS_TEXT[refundStatus.value] || '售后处理中'
})
const statusDesc = computed(() => {
  // 待审核：必须讲清"还没退、也没结论"，并说明权益此时不受影响
  if (afterSaleStatus.value === 0) {
    return isVipOrder.value
        ? '已提交申诉，等待平台审核；审核通过并退款成功后会员权益才会终止，审核期间权益正常可用'
        : '已提交申诉，等待平台审核；审核通过后才会发起退款，审核期间不影响订单已有权益'
  }
  if (afterSaleStatus.value !== undefined) {
    return record.value?.afterSaleStatusDesc || afterSale.value?.statusDesc || ''
  }
  // 会员单：退款成功即终止订阅，必须直说后果，避免用户以为"钱退了、会员还能用"
  if (isVipOrder.value) {
    if (refundStatus.value === 1) return '平台客服正在处理，退款成功后会员权益立即失效'
    if (refundStatus.value === 4) return '已提交申诉，等待平台审核；审核期间会员权益不受影响'
    if (refundStatus.value === 2) return '退款已原路退回，本次会员权益已同步终止（部分退款按剩余时长折算）'
  }
  return STATUS_DESC[refundStatus.value] || ''
})
const statusIcon = computed(() => STATUS_ICON[refundStatus.value] || '📄');
const statusTone = computed(() => {
  if (refundStatus.value === 2) return 'success';
  if (refundStatus.value === 3) return 'failed';
  if (refundStatus.value === 1) return 'processing';
  if (refundStatus.value === 4) return 'auditing';
  return 'idle';
});

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const refundAmount = computed(() => record.value?.refundAmount || afterSale.value?.applyAmount || '0.00');
const refundNo = computed(() => record.value?.refundNo || afterSale.value?.afterSaleNo || '-');
const refundReason = computed(() => record.value?.refundReason || afterSale.value?.reason || '-');
const reasonCodeText = computed(() => record.value?.refundReasonCodeText || afterSale.value?.reasonCodeText || '');
const auditRemark = computed(() => record.value?.auditRemark || afterSale.value?.auditRemark || '');
/** 售后轨迹：后端返回时间正序，直接渲染 */
const auditLogs = computed(() => record.value?.auditLogs || afterSale.value?.auditLogs || []);
/** 举证材料地址列表 */
const evidenceList = computed(() => {
  const raw = record.value?.evidenceUrls || afterSale.value?.evidenceUrls || '';
  return raw.split(',').map((item) => item.trim()).filter((item) => item.length > 0);
});
const refundChannelDesc = computed(() => record.value?.refundChannelDesc || '原路退回');
const applyTimeText = computed(() => formatTime(record.value?.applyTime) || formatTime(afterSale.value?.createTime) || '-');
const finishTimeText = computed(() => formatTime(record.value?.finishTime));
const originalTradeNo = computed(() => record.value?.originalTradeNo || '');

const productName = computed(() => record.value?.productName || '订单商品');
const productImgUrl = computed(() => record.value?.skuImgUrl || defaultCover);
const amountPaid = computed(() => record.value?.amountPaid || '');

/**
 * 售后进度节点。
 * 审核中(4) 必须体现"钱还没动"：第 2 步只是等待审核，而不是"处理中"。
 */
const steps = computed(() => {
  const code = refundStatus.value;
  const applied = code >= 1;
  const auditing = code === 4;
  return [
    {
      title: '提交退款申请',
      time: applyTimeText.value,
      done: applied,
      active: false,
      error: false,
    },
    {
      title: auditing ? '等待平台审核' : '平台客服审核处理',
      time: auditing ? '审核中' : (code === 1 ? '处理中' : (code === 2 || code === 3 ? finishTimeText.value || '已处理' : '待处理')),
      done: code === 2 || code === 3,
      active: auditing || code === 1,
      error: code === 3,
    },
    {
      title: '退款到账',
      time: code === 2 ? '已原路退回' : (code === 3 ? '退款失败' : (auditing ? '审核通过后发起' : '等待退款')),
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
    record.value = res.data || null
    // 没有退款记录时补查售后工单：打赏申诉在审核通过前只有工单、没有退款单
    if (!record.value) {
      try {
        const sr = await useFindLatestAfterSale(orderNo.value)
        if (sr?.code === '200' && sr.data) {
          afterSale.value = sr.data
        }
      } catch (e) {
        // 工单查询失败按无记录处理，不阻断页面
      }
    };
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

  // 审核中：与"正在退款"区分开，用中性蓝提示"等审批"，避免误读成钱已在路上
  &.auditing {
    background: #f3f7ff;
    border-color: #dbe7ff;

    .hero-text {
      color: #2f6bff;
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
        color: #ee5b3f;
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

  // 轨迹时间轴：动作 + 操作人 + 依据，最后一条高亮为当前进展
  .trace-list {
    .trace-item {
      display: flex;

      .trace-axis {
        flex: none;
        width: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;

        .dot {
          width: 7px;
          height: 7px;
          margin-top: 5px;
          border-radius: 50%;
          background: #d6d8de;
        }

        .line {
          flex: 1;
          width: 1px;
          margin: 3px 0;
          background: #eceef1;
        }
      }

      .trace-content {
        flex: 1;
        min-width: 0;
        padding: 0 0 16px 10px;
      }

      .trace-title {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 13px;
        font-weight: 500;
        color: #4a4f5c;

        .trace-operator {
          padding: 1px 6px;
          border-radius: 6px;
          background: #f2f4f7;
          font-size: 10px;
          font-weight: 400;
          color: #8a909c;
        }
      }

      .trace-opinion {
        margin-top: 4px;
        padding: 6px 9px;
        border-radius: 8px;
        background: #fafbfc;
        font-size: 11.5px;
        line-height: 1.6;
        color: #666d7a;
        word-break: break-all;
      }

      .trace-time {
        margin-top: 4px;
        font-size: 11px;
        color: #a8adb8;
      }

      &.reject .dot {
        background: #f04438;
      }

      &.reject .trace-opinion {
        background: #fef3f2;
        color: #b42318;
      }

      &.done .dot {
        background: #12b76a;
        box-shadow: 0 0 0 3px rgba(18, 183, 106, 0.12);
      }

      &.done .trace-title {
        color: #1a1a1a;
      }
    }
  }

  // 待审核提示：接在轨迹下方，语气克制，只说明"卡在哪 + 权益没动"
  .trace-pending {
    margin-top: 8px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #f3f7ff;
    font-size: 11.5px;
    line-height: 1.6;
    color: #2f6bff;
  }

  // 举证材料缩略图网格
  .evidence-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;

    .evidence-thumb {
      position: relative;
      padding-top: 100%;
      border-radius: 10px;
      overflow: hidden;
      background: #f7f8fa;
      cursor: pointer;

      img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }
  }

  .evidence-hint {
    margin-top: 8px;
    font-size: 11px;
    color: #a8adb8;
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
