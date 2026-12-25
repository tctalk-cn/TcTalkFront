<template>
  <div class="order-item" :class="statusTone">
    <!-- 订单头：订单号 + 状态 -->
    <div class="order-header">
      <div class="header-top">
        <span class="order-no">
          <van-icon name="orders-o"/>
          <span class="order-no-text">{{ order.orderNo }}</span>
        </span>
        <span class="order-status" :class="statusTone">{{ statusText }}</span>
      </div>
      <div class="header-meta">
        <span v-if="createTimeText" class="meta-item">
          <van-icon name="underway-o"/>{{ createTimeText }}
        </span>
        <span v-if="paymentMethodText" class="meta-item">{{ paymentMethodText }}</span>
      </div>
    </div>

    <!-- 商品列表 -->
    <div class="order-body">
      <div v-for="item in order.items" :key="item.skuId" class="sku-item">
        <div class="sku-cover">
          <!-- 明细图空串的历史订单回落到主单图；打赏单没有商品图，用"赏"字块代替 VIP 皇冠图 -->
          <img v-if="coverSrc(item)" :src="coverSrc(item)" alt=""/>
          <span v-else class="sku-cover__reward">赏</span>
        </div>
        <div class="sku-info">
          <div class="sku-name">{{ item.skuName }}</div>
          <div v-if="itemSaving(item) > 0" class="sku-tag">
            限时优惠 立减 ¥{{ money(itemSaving(item)) }}
          </div>
          <div class="sku-meta">
            <span class="sku-price">
              ¥{{ money(item.price) }}
              <em v-if="Number(item.originalPrice) > Number(item.price)" class="sku-origin">¥{{ money(item.originalPrice) }}</em>
            </span>
            <span v-if="!isRewardOrder" class="sku-quantity">x{{ item.quantity }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 优惠信息：这一单参加了什么优惠 -->
    <div v-if="discountRows.length" class="discount-box">
      <div class="discount-head" @click="discountExpanded = !discountExpanded">
        <span class="discount-title">
          <van-icon name="coupon-o"/>
          已优惠 <b>¥{{ money(discountTotal) }}</b>
        </span>
        <span class="discount-more">
          {{ discountRows.length }}项优惠
          <van-icon :name="discountExpanded ? 'arrow-up' : 'arrow-down'"/>
        </span>
      </div>
      <div v-show="discountExpanded" class="discount-list">
        <div v-for="(row, index) in discountRows" :key="index" class="discount-row">
          <span class="discount-name">
            <em class="discount-type">{{ row.typeName }}</em>{{ row.description }}
          </span>
          <span class="discount-amount">-¥{{ money(row.amount) }}</span>
        </div>
      </div>
    </div>

    <!-- 金额汇总 -->
    <div class="amount-box">
      <div class="amount-detail">
        <span v-if="!isRewardOrder">共 {{ totalQuantity }} 件</span>
        <span>商品总额 ¥{{ money(order.amountTotal) }}</span>
        <span v-if="Number(discountTotal) > 0" class="discount">优惠 -¥{{ money(discountTotal) }}</span>
      </div>
      <div class="amount-pay">
        实付 <b>¥{{ money(paidAmount) }}</b>
      </div>
    </div>

    <!-- 待支付倒计时：超时自动关闭 -->
    <div v-if="isWaitPay && !expired" class="countdown-bar" :class="{urgent: flashing, warning: isWarning && !flashing}">
      <van-icon name="clock-o"/>
      <span class="countdown-text">剩余支付时间 <b>{{ countdownText }}</b></span>
      <span class="countdown-tip">超时订单将自动关闭</span>
    </div>
    <div v-else-if="expired" class="countdown-bar closed">
      <van-icon name="close"/>
      <span class="countdown-text">订单已超时关闭</span>
      <span class="countdown-tip">优惠已释放，可重新下单</span>
    </div>
    <div v-else-if="showRefundTip" class="countdown-bar refunding">
      <van-icon name="revoke"/>
      <span class="countdown-text">{{ statusTimeText }}</span>
    </div>
    <div v-else-if="statusTimeText" class="order-time">
      <van-icon name="clock-o"/>{{ statusTimeText }}
    </div>

    <!-- 操作栏 -->
    <div class="order-footer">
      <div class="actions">
        <van-button
            v-if="showCancelBtn"
            size="small"
            type="default"
            round
            @click="$emit('cancel', order)"
        >取消订单
        </van-button>
        <van-button
            v-if="showPayBtn && showPay !== false"
            size="small"
            type="primary"
            round
            color="#ee5b3f"
            @click="$emit('pay', order)"
        >去支付
        </van-button>
        <van-button
            v-if="showRefundBtn"
            size="small"
            type="default"
            round
            class="refund-btn"
            @click="$emit('refund', order)"
        >{{ isVipOrder ? '退款 / 取消会员' : '申请退款' }}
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
            color="linear-gradient(to right, #ee5b3f, #d9432c)"
            @click="$emit('comment', order)"
        >{{ order.commentStatus === 0 ? '立即评价' : '追加评价' }}
        </van-button>
      </div>

      <!--
        打赏订单：不放"退款申诉"按钮，只保留一行弱化的文字入口。
        打赏是已完成的赠予消费，按钮越显眼、冲动申诉越多，入口放在操作区下方的小字里，
        并受 24h 冷静期 + 单笔一次 + 月度上限约束（规则见 utils/reward_appeal.ts）
      -->
      <div v-if="showRewardAppealEntry" class="appeal-entry">
        <span class="appeal-entry__link" @click="$emit('refund', order)">
          <van-icon name="question-o"/>对这笔打赏有异议？提交申诉
        </span>
        <span class="appeal-entry__note">打赏默认不支持退款，仅特殊情形受理</span>
      </div>
    </div>

    <!-- 评论星级区域 -->
    <div v-if="showCommentStar" class="comment-preview">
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
import type {OrderDTO, OrderItemDTO} from "@/models/order.ts";
import {computed, ref, watch} from "vue";
import {useOrderCountdown} from "@/views/order/components/useOrderCountdown.ts";
import {checkRewardAppeal} from "@/utils/reward_appeal.ts";

const props = defineProps<{
  order: OrderDTO;
  showPay?: boolean;
  showDetail?: boolean;
  showComment?: boolean;
  showRefund?: boolean;
  showAfterSale?: boolean;
}>();
const emit = defineEmits(["pay", "comment", "detail", "refund", "aftersale", "cancel", "expired"]);

const discountExpanded = ref(false);

// ================== 工具 ===================
const money = (value: string | number | undefined | null) => {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num.toFixed(2) : "0.00";
};

const formatDateTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// ================== 状态文案 ===================
const OrderStatusMap: Record<number, string> = {
  0: "待提交",
  1: "待支付",
  2: "支付中",
  3: "支付成功",
  4: "支付失败",
  5: "已取消",
  6: "已关闭",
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

const PaymentMethodMap: Record<string, string> = {
  WECHAT: "微信支付",
  ALIPAY: "支付宝",
  // 银行卡是收银台的可选项之一，之前没登记会直接把 "BANK" 原文吐给用户
  BANK: "银行卡",
  BALANCE: "余额支付",
  APPLE: "Apple 支付",
  MOCK: "模拟支付",
};

// ================== 倒计时 ===================
const {countdownText, flashing, isWarning, expired} = useOrderCountdown(props.order);

// 倒计时归零：通知列表同步一次后端状态（后端定时任务会兜底关单）
watch(expired, (value) => {
  if (value) {
    emit("expired", props.order);
  }
});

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
/** 审核中：售后单已提交、等平台审批，尚未发起任何退款 */
const REFUND_STATUS_AUDITING = 4;

const refundStatus = computed(() => {
  if (props.order.refundStatus !== undefined && props.order.refundStatus !== null) {
    return props.order.refundStatus;
  }
  return props.order.orderStatus === 7 ? REFUND_STATUS_REFUNDED : REFUND_STATUS_NONE;
});

// ================== 状态文本 ===================
const statusText = computed(() => {
  const {paymentStatus, orderStatus} = props.order;
  if (expired.value && [0, 1].includes(orderStatus)) return "已关闭";
  // 审核中不能显示"退款中"：审核通过后才发起退款，否则用户会以为钱已在路上
  if (refundStatus.value === REFUND_STATUS_AUDITING) return "售后审核中";
  if (refundStatus.value === REFUND_STATUS_REFUNDING) return "退款中";
  if (refundStatus.value === REFUND_STATUS_FAILED) return "退款失败";
  if (refundStatus.value === REFUND_STATUS_REFUNDED) return "已退款";
  if ([10, 11, 20, 50].includes(paymentStatus)) return PaymentStatusMap[paymentStatus];
  return OrderStatusMap[orderStatus] || "未知状态";
});

// 状态配色：待支付/处理中/已完成/已关闭
const statusTone = computed(() => {
  const {paymentStatus, orderStatus} = props.order;
  if (expired.value && [0, 1].includes(orderStatus)) return "closed";
  if (refundStatus.value === REFUND_STATUS_AUDITING) return "processing";
  if (refundStatus.value === REFUND_STATUS_REFUNDING) return "processing";
  if (refundStatus.value === REFUND_STATUS_REFUNDED) return "closed";
  if (refundStatus.value === REFUND_STATUS_FAILED) return "failed";
  if (paymentStatus === 2 || [3, 8].includes(orderStatus)) return "success";
  if ([5, 6, 7].includes(orderStatus) || [3, 4].includes(paymentStatus)) return "closed";
  if ([10, 11, 20, 50].includes(paymentStatus)) return "processing";
  return "pending";
});

// ================== 基础信息 ===================
const createTimeText = computed(() => {
  const value = formatDateTime(props.order.createTime);
  return value ? `下单 ${value}` : "";
});

const paymentMethodText = computed(() => {
  const method = props.order.paymentMethod;
  if (!method) return "";
  const code = method.toUpperCase();
  if (PaymentMethodMap[code]) return PaymentMethodMap[code];
  // 联合支付：后端把"余额 + 渠道"写成 BALANCE_WECHAT，拆开拼成人话
  if (code.startsWith("BALANCE_")) {
    const channel = code.slice("BALANCE_".length);
    return `余额 + ${PaymentMethodMap[channel] || channel}`;
  }
  return method;
});

/**
 * 列表封面：明细图 → 主单图 → 默认图。
 * 打赏单两者都是空，historically 回落到 vip.png 的皇冠图，看起来像"买了会员"，
 * 所以打赏单返回空串，由模板渲染"赏"字块。
 */
const coverSrc = (item: OrderItemDTO) => {
  const url = item?.skuImgUrl || props.order.orderImgUrl;
  if (url) return url;
  return isRewardOrder.value ? "" : defaultCover;
};

const totalQuantity = computed(() => {
  return (props.order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
});

const isWaitPay = computed(() => [0, 1].includes(props.order.orderStatus));

const paidAmount = computed(() => {
  const {paymentStatus, orderStatus, amountPaid, amountPayable, amountTotal} = props.order;
  if (paymentStatus === 2 || [3, 8].includes(orderStatus)) {
    return amountPaid || amountPayable || amountTotal;
  }
  return amountPayable || amountTotal;
});

const itemSaving = (item: OrderItemDTO) => {
  const origin = Number(item.originalPrice || 0);
  const price = Number(item.price || 0);
  const diff = origin - price;
  return diff > 0 ? diff : 0;
};

// ================== 优惠明细 ===================
interface DiscountRow {
  typeName: string;
  description: string;
  amount: string;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * 本单真实优惠 = 商品总额 - 应付金额（后端 discounts 有明细时以明细合计为准）。
 *
 * 不能用 promotionAmount 兜底：这个字段在后端是"促销价快照"（buildOmsOrder 里直接写成应付金额），
 * 打赏单里它等于 5.00，被当成优惠展示后就会出现"已优惠 ¥5.00、实付 ¥5.00"的自相矛盾。
 */
const discountTotal = computed(() => {
  const detailSum = (props.order.discounts || [])
      .reduce((sum, d) => sum + Number(d.discountAmount || 0), 0);
  if (detailSum > 0) return round2(detailSum);
  const diff = Number(props.order.amountTotal || 0) - Number(props.order.amountPayable || 0);
  if (diff > 0) return round2(diff);
  // 兜底：历史订单可能只写了 amountDiscount（总额已是折后价，差额算不出来）
  return round2(Number(props.order.amountDiscount || 0));
});

const discountRows = computed<DiscountRow[]>(() => {
  const rows: DiscountRow[] = [];
  const details = props.order.discounts || [];
  details.forEach((discount) => {
    rows.push({
      typeName: discount.discountTypeName || "优惠",
      description: discount.description || discount.discountCode || "优惠抵扣",
      amount: discount.discountAmount,
    });
  });
  if (rows.length) return rows;

  // 没有明细时只出一行"优惠合计"，金额取真实差额，
  // 不再按 promotionAmount/couponAmount 拼明细——那些字段口径不统一，拼出来会和实付打架
  if (discountTotal.value > 0) {
    rows.push({typeName: "订单优惠", description: "优惠合计", amount: String(discountTotal.value)});
  }
  return rows;
});

// ================== 时间文案 ===================
const showRefundTip = computed(() => [
  REFUND_STATUS_AUDITING,
  REFUND_STATUS_REFUNDING,
  REFUND_STATUS_REFUNDED,
  REFUND_STATUS_FAILED,
].includes(refundStatus.value));

const statusTimeText = computed(() => {
  const {orderStatus, paymentStatus, paymentTime, updateTime} = props.order;

  // 审核中：只受理、没退款，权益一律不动，文案不能暗示"已进入退款"
  if (refundStatus.value === REFUND_STATUS_AUDITING) {
    return isVipOrder.value
        ? "退款申请已提交，等待平台审核；审核通过并退款成功后会员权益才会终止"
        : "退款申请已提交，等待平台审核，通过后才会发起退款";
  }
  // 会员退款由平台客服处理（没有商家），且退款成功会立即收回权益，文案要和普通商品区分
  if (refundStatus.value === REFUND_STATUS_REFUNDING) {
    return isVipOrder.value
        ? "退款申请已通过审核，正在退款（退款成功后会员权益立即失效）"
        : "退款申请已通过审核，平台正在退款";
  }
  if (refundStatus.value === REFUND_STATUS_FAILED) return "退款处理失败，请联系客服";
  if (refundStatus.value === REFUND_STATUS_REFUNDED) return "退款已按原路退回";

  if (paymentStatus === 2 || orderStatus === 3) {
    return paymentTime ? `支付时间：${formatDateTime(paymentTime)}` : "";
  }

  if (orderStatus === 8) return "交易已完成";

  if ([5, 6].includes(orderStatus)) {
    return updateTime ? `关闭时间：${formatDateTime(updateTime)} · 优惠已释放` : "优惠已释放，可重新下单";
  }

  return "";
});

// ================== 按钮逻辑 ===================
const showPayBtn = computed(() => {
  const {orderStatus, paymentStatus, expireTime} = props.order;
  if (expired.value) return false;
  const notExpired = expireTime && new Date(expireTime) > new Date();
  return [0, 1, 4].includes(orderStatus) && [0, 3].includes(paymentStatus) && notExpired;
});

// 待支付订单可主动取消：取消后立即释放优惠名额
const showCancelBtn = computed(() => {
  const {orderStatus, paymentStatus} = props.order;
  if (expired.value) return false;
  return [0, 1].includes(orderStatus) && [0, 3].includes(paymentStatus);
});

/**
 * 订单类型是否本身就参与评价。
 * 打赏（CONTENT_REWARD/REWARD）是赠予行为、余额充值（TOPUP）只是钱包入账，
 * 后端评论规则 allow_comment=0，前端不该给入口，否则点进去提交必然被拒。
 */
const COMMENTABLE_ORDER_TYPES = ['VIP', 'BOOK', 'ALBUM', 'album', 'CONTENT_BUY', 'COURSE'];

const canCommentOrder = computed(() => COMMENTABLE_ORDER_TYPES.includes(props.order.orderType));

const showCommentBtn = computed(() => {
  const {orderStatus, paymentStatus, commentStatus, commentCount, maxCommentCount, commentDeadline} = props.order;

  if (orderStatus !== 3 || paymentStatus !== 2) return false;
  // -1 = 不允许评价，2 = 已评价完（后端枚举 NOT_ALLOW_COMMENT / COMMENTED）
  if (commentStatus === -1 || commentStatus === 2) return false;
  if (!canCommentOrder.value) return false;
  if (maxCommentCount !== undefined && commentCount >= maxCommentCount) return false;
  // 没有截止时间说明后端没给这单开评价窗口（历史脏数据），入口不展示，避免点了必然失败
  if (!commentDeadline) return false;
  if (new Date(commentDeadline) < new Date()) return false;

  return true;
});

const showDetailBtn = computed(() => true);

/**
 * 打赏订单：入口是"退款申诉"而不是自助退款。
 * 打赏款默认不支持退款，只有未成年人误消费、诱导欺诈等例外情形才能申诉，
 * 按钮文案和后续弹层要与这个口径一致，避免让用户以为自己能一键退。
 */
const isRewardOrder = computed(() => props.order.orderType === 'CONTENT_REWARD');

/**
 * 会员类订单（购买会员 / 会员续费）。
 * 存量数据里 order_type 有 VIP、MEMBERSHIP_OPEN、MEMBERSHIP_RENEW 三种写法，统一识别。
 * 会员没有"商家"，退款由平台客服处理，且退款成功会立即终止权益，所以按钮与提示都要单独措辞。
 */
const isVipOrder = computed(() => ['VIP', 'MEMBERSHIP_OPEN', 'MEMBERSHIP_RENEW']
    .includes(String(props.order.orderType || '').toUpperCase()));

// 申请退款：已支付成功、且没有进行中/已完成的退款
const showRefundBtn = computed(() => {
  const {orderStatus, paymentStatus} = props.order;
  // 打赏订单不提供自助退款按钮：入口下沉到下方弱化的"申诉"，避免打赏完顺手点退款
  if (isRewardOrder.value) return false;
  const isPaidOrder = [3, 8].includes(orderStatus) && paymentStatus === 2;
  const refundable = refundStatus.value !== REFUND_STATUS_AUDITING
      && refundStatus.value !== REFUND_STATUS_REFUNDING
      && refundStatus.value !== REFUND_STATUS_REFUNDED;
  return props.showRefund !== false && isPaidOrder && refundable;
});

/**
 * 打赏申诉入口是否展示：已支付、没有退款记录，且过了冷静期/没超频次。
 * 用 checkRewardAppeal 统一口径（服务中心入口复用同一套规则），
 * 不满足时入口直接不渲染，而不是让用户点进去才被拒。
 */
const showRewardAppealEntry = computed(() => {
  if (!isRewardOrder.value || props.showRefund === false) return false;
  const {orderStatus, paymentStatus} = props.order;
  if (!([3, 8].includes(orderStatus) && paymentStatus === 2)) return false;
  if ([REFUND_STATUS_AUDITING, REFUND_STATUS_REFUNDING, REFUND_STATUS_REFUNDED, REFUND_STATUS_FAILED].includes(refundStatus.value)) {
    return false;
  }
  return checkRewardAppeal(props.order).allowed;
});

// 售后详情：存在售后单（审核中/退款中/已退款/退款失败）
const showAfterSaleBtn = computed(() => {
  const hasRefundRecord = [
    REFUND_STATUS_AUDITING,
    REFUND_STATUS_REFUNDING,
    REFUND_STATUS_REFUNDED,
    REFUND_STATUS_FAILED,
  ].includes(refundStatus.value);
  return props.showAfterSale !== false && hasRefundRecord;
});

// ================== 评论星级显示 ===================
const showCommentStar = computed(() => {
  const {commentStatus} = props.order;
  // 只有真正可以评价的订单才展示"待评价/我的评价"区域，打赏、充值类不展示
  return (commentStatus === 0 || commentStatus === 1) && canCommentOrder.value && props.showComment;
});
</script>

<style scoped lang="scss">
.order-item {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  padding: 14px 16px;
  margin-bottom: 12px;
  overflow: hidden;
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 16px;
  box-shadow: 0 2px 10px rgba(17, 17, 17, 0.04);

  /* 已关闭订单整体降权，但保留可读性 */
  &.closed {
    background: #fbfbfc;

    .sku-name,
    .sku-price {
      color: #8a8f99;
    }

    .amount-box .amount-pay b {
      color: #8a8f99;
    }  }

  .order-header {
    padding-bottom: 10px;
    border-bottom: 1px dashed #f2f2f2;

    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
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
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        letter-spacing: 0.2px;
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
        color: #ee5b3f;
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

    .header-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 8px;
      font-size: 11px;
      color: #a0a6b0;

      .meta-item {
        display: inline-flex;
        align-items: center;
        gap: 3px;
      }
    }
  }

  .order-body {
    padding: 2px 0;

    .sku-item {
      display: flex;
      align-items: center;
      padding: 10px 0;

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
          object-fit: cover;
        }

        /* 打赏单没有商品图，用品牌色"赏"字块占位，比 VIP 皇冠图更贴近订单性质 */
        .sku-cover__reward {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          font-size: 22px;
          font-weight: 600;
          color: #fff;
          background: linear-gradient(135deg, #ff7a59 0%, #ee5b3f 100%);
        }
      }

      .sku-info {
        flex: 1;
        min-width: 0;

        .sku-name {
          font-size: 14px;
          font-weight: 500;
          line-height: 1.4;
          color: #1a1a1a;
          overflow: hidden;
          text-overflow: ellipsis;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
        }

        .sku-tag {
          display: inline-block;
          margin-top: 4px;
          padding: 1px 6px;
          font-size: 10px;
          color: #f04438;
          background: rgba(240, 68, 56, 0.08);
          border: 1px solid rgba(240, 68, 56, 0.25);
          border-radius: 4px;
        }

        .sku-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: 6px;

          .sku-price {
            display: inline-flex;
            align-items: baseline;
            gap: 6px;
            font-size: 15px;
            font-weight: 600;
            color: #1a1a1a;

            .sku-origin {
              font-size: 11px;
              font-weight: 400;
              font-style: normal;
              color: #b0b4bd;
              text-decoration: line-through;
            }
          }

          .sku-quantity {
            font-size: 12px;
            color: #999;
          }
        }
      }
    }
  }

  /* 优惠明细 */
  .discount-box {
    margin-top: 6px;
    padding: 8px 10px;
    background: linear-gradient(180deg, #fff8f6 0%, #fffdfc 100%);
    border: 1px solid #ffe4dd;
    border-radius: 12px;

    .discount-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;

      .discount-title {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
        color: #8a5a4a;

        .van-icon {
          color: #ee5b3f;
        }

        b {
          font-size: 14px;
          color: #f04438;
        }
      }

      .discount-more {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        font-size: 11px;
        color: #b98a7a;
      }
    }

    .discount-list {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px dashed #ffdcd2;

      .discount-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 3px 0;
        font-size: 12px;
        color: #6b5b55;

        .discount-name {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          padding-right: 8px;

          .discount-type {
            margin-right: 5px;
            padding: 0 4px;
            font-style: normal;
            font-size: 10px;
            color: #ee5b3f;
            background: rgba(255, 107, 69, 0.1);
            border-radius: 3px;
          }
        }

        .discount-amount {
          flex: none;
          font-weight: 600;
          color: #f04438;
        }
      }
    }
  }

  /* 金额汇总 */
  .amount-box {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    margin-top: 10px;

    .amount-detail {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      font-size: 12px;
      color: #9aa0aa;

      .discount {
        color: #f04438;
      }
    }

    .amount-pay {
      font-size: 12px;
      color: #666;

      b {
        font-size: 17px;
        font-weight: 700;
        color: #ee5b3f;
      }
    }
  }

  /* 倒计时 / 时间提示 */
  .countdown-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 10px;
    padding: 7px 10px;
    border-radius: 10px;
    font-size: 12px;
    color: #ff8f1f;
    background: rgba(255, 143, 31, 0.08);

    .countdown-text {
      flex: none;

      b {
        font-variant-numeric: tabular-nums;
        font-weight: 700;
        letter-spacing: 0.3px;
      }
    }

    .countdown-tip {
      flex: 1;
      text-align: right;
      font-size: 11px;
      color: #b9906a;
    }

    &.warning {
      color: #ff6b00;
      background: rgba(255, 107, 0, 0.1);
    }

    &.urgent {
      color: #f04438;
      background: rgba(240, 68, 56, 0.1);
      animation: pulse 1.2s ease-in-out infinite;
    }

    &.closed {
      color: #8a8f99;
      background: #f4f5f7;
    }

    &.refunding {
      color: #ee5b3f;
      background: rgba(22, 119, 255, 0.08);
    }
  }

  .order-time {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 8px;
    font-size: 12px;
    color: #999;

    .van-icon {
      font-size: 12px;
    }
  }

  @keyframes pulse {
    50% {
      opacity: 0.75;
    }
  }

  .order-footer {
    display: flex;
    /* 允许"打赏申诉"小字换到操作按钮下一行，而不是被挤在同一行里 */
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px dashed #f2f2f2;

    .actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: flex-end;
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
        color: #ee5b3f;
      }
    }

    /* 打赏申诉：刻意做成"小字+"而不是按钮，弱化到需要主动找，但不至于找不到 */
    .appeal-entry {
      flex: 0 0 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2px;
      margin-top: 2px;

      &__link {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        color: #8a8f99;
        text-decoration: underline;
        text-underline-offset: 2px;

        &:active {
          color: #ee5b3f;
        }
      }

      &__note {
        font-size: 10px;
        color: #c2c6cc;
      }
    }
  }

  .comment-preview {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background: #fdf8f2;

    .comment-stars {
      display: flex;
      align-items: center;
      gap: 8px;

      &.placeholder {
        cursor: pointer;

        .comment-placeholder-text {
          font-size: 12px;
          color: #f08c00;
        }
      }

      .commented-text {
        font-size: 12px;
        color: #999;
      }
    }
  }
}
</style>
