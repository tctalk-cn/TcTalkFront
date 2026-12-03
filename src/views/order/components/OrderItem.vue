<template>
  <div class="order-item">
    <!-- 订单头 -->
    <div class="order-header">
      <div class="header-top">
        <span class="order-no">
          <van-icon name="orders-o"/>
          <span class="order-no-text">{{ order.orderNo }}</span>
        </span>
        <span class="order-status" :class="statusTone">{{ statusText }}</span>
      </div>

      <!-- 倒计时 / 时间展示 -->
      <span v-if="statusTimeText" class="order-time"
            :class="{warning: isWarning && !isOrderCompleted, flashing: flashing && !isOrderCompleted}">
        <van-icon name="clock-o"/>
        {{ statusTimeText }}
      </span>
    </div>

    <!-- 商品列表 -->
    <div class="order-body">
      <div v-for="item in order.items" :key="item.skuId" class="sku-item">
        <div class="sku-cover">
          <img :src="item?.skuImgUrl || defaultCover" alt=""/>
        </div>
        <div class="sku-info">
          <div class="sku-name">{{ item.skuName }}</div>
          <div class="sku-meta">
            <span class="sku-quantity">x{{ item.quantity }}</span>
            <span class="sku-price">¥{{ item.price }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部栏 -->
    <div class="order-footer">
      <span class="order-summary">
        共 {{ order.items.length }} 件商品，合计
        <span class="order-amount">¥{{ order.amountTotal }}</span>
      </span>

      <div class="actions">
        <van-button
            v-if="showPayBtn && showPay !== false"
            size="small"
            type="primary"
            round
            color="#ff4444"
            @click="$emit('pay', order)"
        >去支付
        </van-button>
        <van-button
            v-if="showRefundBtn"
            size="small"
            type="default"
            round
            @click="$emit('refund', order)"
        >申请退款
        </van-button>

        <van-button
            v-if="showAfterSaleBtn"
            size="small"
            type="default"
            round
            class="after-sale-btn"
            @click="$emit('aftersale', order)"
        >售后详情
        </van-button>

        <van-button
            v-if="showDetailBtn && showDetail !== false"
            size="small"
            type="default"
            round
            @click="$emit('detail', order)"
        >查看详情
        </van-button>

        <van-button
            v-if="showCommentBtn"
            size="small"
            round
            color="linear-gradient(to right, #ff6034, #ee0a24)"
            @click="$emit('comment', order)"
        >{{ order.commentStatus === 0 ? '立即评价' : '追加评价' }}
        </van-button>

      </div>
    </div>

    <!-- 评论星级区域 -->
    <div class="comment-preview" v-if="showCommentStar">
      <!-- 已评价 -->
      <template v-if="order.commentStatus === 1 || order.commentStatus === 2">
        <div class="comment-stars">
          <van-rate
              v-model="order.userScore"
              :readonly="true"
              :count="5"
              void-icon="star-o"
              icon="star"
              color="#FFB800"
              void-color="#CCC"
              :size="20"
          />
          <span class="commented-text">已评价</span>
        </div>
      </template>

      <!-- 未评价 -->
      <template v-else>
        <div class="comment-stars placeholder" @click="$emit('comment', order)">
          <span class="comment-placeholder-text">商品好不好，评价一下吧</span>
          <van-rate
              v-model="order.userScore"
              :readonly="false"
              :count="5"
              void-icon="star-o"
              icon="star"
              color="#FFB800"
              void-color="#CCC"
              :size="20"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import defaultCover from "@/assets/images/vip.png";
import type {OrderDTO} from "@/models/order.ts";
import {computed} from "vue";
import {useOrderCountdown} from "@/views/order/components/useOrderCountdown.ts";

const props = defineProps<{
  order: OrderDTO;
  showPay?: boolean;
  showDetail?: boolean;
  showComment?: boolean;
  showRefund?: boolean;
  showAfterSale?: boolean;
}>();
const emit = defineEmits(["pay", "comment", "detail", "refund", "aftersale"]);

// ================== 状态文案 ===================
const OrderStatusMap: Record<number, string> = {
  0: "创建",
  1: "待支付",
  2: "支付中",
  3: "支付成功",
  4: "支付失败",
  5: "取消",
  6: "关闭",
  7: "已退款",
  8: "交易完结",
};

const PaymentStatusMap: Record<number, string> = {
  0: "待支付",
  10: "内部扣款中",
  11: "内部扣款完成",
  20: "外部支付中",
  2: "已支付",
  3: "支付失败",
  4: "关闭",
  50: "手动处理流程",
};

// ================== 倒计时 ===================
const {countdownText, flashing, isWarning} = useOrderCountdown(props.order);

// ================== 订单完成态 ===================
const isOrderCompleted = computed(() => {
  const {orderStatus, paymentStatus} = props.order;
  return paymentStatus === 2 || orderStatus === 3 || orderStatus === 8;
});

// ================== 退款状态 ===================
const REFUND_STATUS_NONE = 0;
const REFUND_STATUS_REFUNDING = 1;
const REFUND_STATUS_REFUNDED = 2;
const REFUND_STATUS_FAILED = 3;

// 后端未返回 refundStatus 时，已退款订单（orderStatus=7）兜底为已退款
const refundStatus = computed(() => {
  if (props.order.refundStatus !== undefined && props.order.refundStatus !== null) {
    return props.order.refundStatus;
  }
  return props.order.orderStatus === 7 ? REFUND_STATUS_REFUNDED : REFUND_STATUS_NONE;
});

// ================== 状态文本 ===================
const statusText = computed(() => {
  const {paymentStatus, orderStatus} = props.order;
  if (refundStatus.value === REFUND_STATUS_REFUNDING) return "退款中";
  if (refundStatus.value === REFUND_STATUS_FAILED) return "退款失败";
  if (refundStatus.value === REFUND_STATUS_REFUNDED) return "已退款";
  if ([10, 11, 20, 50].includes(paymentStatus)) return PaymentStatusMap[paymentStatus];
  return OrderStatusMap[orderStatus] || "未知状态";
});

// 状态配色：待支付/处理中/已完成/已关闭
const statusTone = computed(() => {
  const {paymentStatus, orderStatus} = props.order;
  if (refundStatus.value === REFUND_STATUS_REFUNDING) return 'processing';
  if (refundStatus.value === REFUND_STATUS_REFUNDED) return 'closed';
  if (refundStatus.value === REFUND_STATUS_FAILED) return 'failed';
  if (paymentStatus === 2 || [3, 8].includes(orderStatus)) return 'success';
  if ([5, 6, 7].includes(orderStatus) || [3, 4].includes(paymentStatus)) return 'closed';
  if ([10, 11, 20, 50].includes(paymentStatus)) return 'processing';
  return 'pending';
});

// ================== 时间文案 ===================
const statusTimeText = computed(() => {
  const {orderStatus, paymentStatus, paymentTime, updateTime, expireTime} = props.order;
  const now = new Date();

  if (refundStatus.value === REFUND_STATUS_REFUNDING) return "退款申请已提交，等待商家处理";
  if (refundStatus.value === REFUND_STATUS_FAILED) return "退款处理失败，请联系客服";
  if (refundStatus.value === REFUND_STATUS_REFUNDED) return "退款已按原路退回";

  if (paymentStatus === 2 || orderStatus === 3) {
    return paymentTime ? `支付时间：${new Date(paymentTime).toLocaleString()}` : "";
  }

  if (orderStatus === 8) return "交易已完成";

  if ([5, 6].includes(orderStatus)) {
    return updateTime ? `关闭时间：${new Date(updateTime).toLocaleString()}` : "";
  }

  if ([0, 1].includes(orderStatus) && expireTime && new Date(expireTime) > now) {
    return `剩余支付时间 ${countdownText.value}`;
  }

  if (orderStatus === 1 && expireTime && new Date(expireTime) < now) {
    return "订单已过期";
  }

  return "";
});

// ================== 按钮逻辑 ===================
const showPayBtn = computed(() => {
  const {orderStatus, paymentStatus, expireTime} = props.order;
  const notExpired = expireTime && new Date(expireTime) > new Date();
  return [0, 1, 4].includes(orderStatus) && [0, 3].includes(paymentStatus) && notExpired;
});

const showCommentBtn = computed(() => {
  const {orderStatus, paymentStatus, commentStatus, commentCount, maxCommentCount, commentDeadline} = props.order;

  if (orderStatus !== 3 || paymentStatus !== 2) return false;
  if (commentStatus === 2) return false;
  if (maxCommentCount !== undefined && commentCount >= maxCommentCount) return false;
  if (commentDeadline && new Date(commentDeadline) < new Date()) return false;

  return true;
});

const showDetailBtn = computed(() => true);

// 申请退款：已支付成功、且没有进行中/已完成的退款
const showRefundBtn = computed(() => {
  const {orderStatus, paymentStatus} = props.order;
  const isPaidOrder = [3, 8].includes(orderStatus) && paymentStatus === 2;
  const refundable = refundStatus.value !== REFUND_STATUS_REFUNDING
      && refundStatus.value !== REFUND_STATUS_REFUNDED;
  return props.showRefund !== false && isPaidOrder && refundable;
});

// 售后详情：存在退款记录（退款中/已退款/退款失败）
const showAfterSaleBtn = computed(() => {
  const hasRefundRecord = [
    REFUND_STATUS_REFUNDING,
    REFUND_STATUS_REFUNDED,
    REFUND_STATUS_FAILED,
  ].includes(refundStatus.value);
  return props.showAfterSale !== false && hasRefundRecord;
});

// ================== 评论星级显示 ===================
const showCommentStar = computed(() => {
  const {commentStatus} = props.order;
  return (commentStatus === 0 || commentStatus == 1 )&& props.showComment;
});
</script>

<style scoped lang="scss">
.order-item {
  background: #fff;
  border-radius: 12px;
  padding: 0.8rem;
  margin-bottom: 1rem;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.08);

  .order-header {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    margin-bottom: 0.7rem;

    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .order-status {
      color: #ff5722;
      font-weight: 600;
      background: rgba(255, 87, 34, 0.1);
      padding: 0.1rem 0.4rem;
      border-radius: 12px;
      font-size: 0.75rem;
      white-space: nowrap;
    }

    .order-time {
      font-size: 0.7rem;
      color: #666;
      white-space: nowrap;

      &.warning {
        color: #ff9800;
        font-weight: 600;
      }

      &.flashing {
        color: red;
        animation: flash 1s infinite;
        font-weight: bold;
      }
    }

    @keyframes flash {
      50% {
        opacity: 0.2;
      }
    }
  }

  .order-body {
    display: flex;
    flex-direction: column;

    .sku-item {
      display: flex;
      align-items: center;
      padding: 0.4rem 0;
      border-bottom: 1px solid #f2f2f2;

      &:last-child {
        border-bottom: none;
      }

      img {
        width: 2.6rem;
        height: 2.6rem;
        border-radius: 6px;
        object-fit: cover;
        margin-right: 0.6rem;
      }

      .sku-info {
        flex: 1;

        .sku-name {
          font-size: 0.88rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .sku-meta {
          display: flex;
          justify-content: space-between;
          margin-top: 0.2rem;
          font-size: 0.75rem;

          .sku-price {
            color: #333;
            font-weight: 600;
          }
        }
      }
    }
  }

  .order-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    margin-top: 0.7rem;

    .order-summary {
      font-size: 0.78rem;
      margin-bottom: 0.4rem;
    }

    .actions {
      display: flex;
      gap: 0.6rem;

      .van-button {
        padding: 0 0.7rem;
        font-size: 0.78rem;
      }
    }
  }

  .comment-preview {
    margin-top: 0.8rem;
    padding: 0.6rem 0.8rem;
    background: #fdf7f0;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;

    .comment-stars {
      display: flex;
      align-items: center;
      gap: 0.5rem;

      &.placeholder {
        cursor: pointer;
        transition: background 0.2s;

        &:hover {
          background: rgba(255, 215, 30, 0.1);
          border-radius: 8px;
        }

        .comment-placeholder-text {
          font-size: 0.82rem;
          color: #ff9800;
        }
      }

      .commented-text {
        font-size: 0.78rem;
        color: #999;
      }
    }
  }

}
/* ---------- 列表卡片视觉优化（后置覆盖） ---------- */
.order-item {
  padding: 14px 16px;
  margin-bottom: 12px;
  border-radius: 16px;
  border: 1px solid #f0f0f0;
  box-shadow: 0 2px 10px rgba(17, 17, 17, 0.04);

  .order-header {
    padding-bottom: 12px;
    margin-bottom: 0;
    border-bottom: 1px dashed #f2f2f2;

    .header-top {
      gap: 8px;
      align-items: center;
    }

    .order-no {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      font-size: 12px;
      color: #999;

      .van-icon {
        flex: none;
        font-size: 13px;
        color: #bbb;
      }

      .order-no-text {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .order-status {
      flex: none;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      background: rgba(255, 143, 31, 0.1);
      color: #ff8f1f;

      &.success {
        color: #12b76a;
        background: rgba(18, 183, 106, 0.1);
      }

      &.processing {
        color: #1677ff;
        background: rgba(22, 119, 255, 0.1);
      }

      &.closed {
        color: #999;
        background: #f2f3f5;
      }

      &.failed {
        color: #f04438;
        background: rgba(240, 68, 56, 0.1);
      }
    }

    .order-time {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 8px;
      font-size: 12px;
      line-height: 1.4;
      color: #999;

      .van-icon {
        font-size: 12px;
        flex: none;
      }

      &.warning {
        color: #ff9800;
        font-weight: 600;
      }

      &.flashing {
        color: #ff4444;
        font-weight: 600;
      }
    }
  }

  .order-body {
    padding: 4px 0;

    .sku-item {
      align-items: center;
      padding: 10px 0;
      border-bottom: none;

      & + .sku-item {
        border-top: 1px solid #f7f7f7;
      }

      .sku-cover {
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
          margin-right: 0;
          border-radius: 0;
          object-fit: cover;
        }
      }

      .sku-info {
        min-width: 0;

        .sku-name {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          font-size: 14px;
          font-weight: 500;
          line-height: 1.4;
          color: #1a1a1a;
          white-space: normal;
        }

        .sku-meta {
          margin-top: 6px;
          align-items: center;

          .sku-quantity {
            font-size: 12px;
            color: #999;
          }

          .sku-price {
            font-size: 15px;
            font-weight: 600;
            color: #1a1a1a;
          }
        }
      }
    }
  }

  .order-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
    padding-top: 12px;
    border-top: 1px dashed #f2f2f2;

    .order-summary {
      margin-bottom: 0;
      font-size: 12px;
      color: #999;

      .order-amount {
        margin-left: 2px;
        font-size: 17px;
        font-weight: 700;
        color: #ff4444;
      }
    }

    .actions {
      display: flex;
      align-items: center;
      gap: 8px;

      .van-button {
        height: 30px;
        padding: 0 14px;
        font-size: 12px;
      }

      .van-button--default {
        border-color: #e5e6eb;
        color: #666;
      }

      .after-sale-btn {
        border-color: rgba(255, 68, 68, 0.35);
        color: #ff4444;
      }
    }
  }

  .comment-preview {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background: #fdf8f2;

    .comment-stars {
      gap: 8px;

      .comment-placeholder-text {
        font-size: 12px;
        color: #f08c00;
      }

      .commented-text {
        font-size: 12px;
        color: #999;
      }
    }
  }
}
</style>
