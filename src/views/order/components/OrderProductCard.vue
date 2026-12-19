<template>
  <div class="card product-card">
    <div class="cover">
      <img :src="skuImgUrl || defaultCover" alt="商品封面"/>
    </div>

    <div class="info">
      <div class="title">{{ productName }}</div>

      <div class="meta">
        <span v-if="promotionLabelDesc" class="promo-tag">{{ promotionLabelDesc }}</span>
        <span v-if="displayStatus === 'WAIT_PAY' && countdownText" class="time-tag">
          <van-icon name="clock-o"/>
          {{ countdownText }}
        </span>
        <span v-else-if="displayStatusText" class="state-tag">{{ displayStatusText }}</span>
      </div>

      <div v-if="productDesc" class="desc">{{ productDesc }}</div>

      <div class="price-row">
        <span class="price-now"><em>¥</em>{{ priceNow }}</span>
        <span v-if="showOriginPrice" class="price-origin">¥{{ priceOrigin }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import defaultCover from '@/assets/images/goods_default.png';
import {computed} from "vue";

interface Props {
  productName: string;
  skuImgUrl?: string;
  promotionAmount?: string;
  originalPrice?: string;
  promotionLabelDesc?: string;
  productDesc?: string;
  countdownText?: string;
  displayStatus?: 'WAIT_PAY' | 'PAYING' | 'SUCCESS' | 'FAILED' | 'CLOSED';
}

const props =defineProps<Props>();

const money = (value?: string | number | null) => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

/**
 * promotionAmount 是「立减金额」而不是现价，且后端固定回 "0.00"（字符串，不是 null），
 * 所以不能用 `promotionAmount ?? originalPrice` 兜底 —— 那会把 0.00 当成现价，
 * 无促销的订单（余额充值、普通 VIP 订单）就会显示 ¥0.00。
 * 这里按「立减 > 0 且小于原价」判定是否真的有促销，否则一律用原价。
 */
const promotionDiscount = computed(() => Number(props.promotionAmount || 0))

const originalPriceNum = computed(() => Number(props.originalPrice || 0))

const hasPromotion = computed(
    () => promotionDiscount.value > 0 && promotionDiscount.value < originalPriceNum.value,
)

const priceNow = computed(() =>
    money(hasPromotion.value ? originalPriceNum.value - promotionDiscount.value : props.originalPrice),
)

const priceOrigin = computed(() => money(props.originalPrice))

// 只有真正减了价才展示划线原价，避免出现「¥500 现价 / ¥500 原价」这种无意义对比
const showOriginPrice = computed(() => hasPromotion.value)

const displayStatusText = computed(() => {
  switch (props.displayStatus) {
    case 'SUCCESS': return '交易完成';
    case 'PAYING': return '支付中';
    case 'FAILED': return '支付失败';
    case 'CLOSED': return '已关闭';
    default: return '';
  }
})
</script>

<style scoped lang="scss">
// 从「标题在上 + 满宽大图」改成「左图右文」：详情页首屏信息密度更高，
// 图片固定 88px 方块也不会因为封面比例不同把版面撑得忽高忽低
.product-card {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
  padding: 14px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .cover {
    flex: none;
    width: 88px;
    height: 88px;
    border-radius: 12px;
    overflow: hidden;
    background: $surface-sunken;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
  }

  .title {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
    color: $ink-900;

    // 长标题两行截断，避免把价格顶出卡片
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .promo-tag,
  .time-tag,
  .state-tag {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 11px;
    line-height: 1.6;
    white-space: nowrap;
  }

  .promo-tag {
    color: $brand-600;
    background: $brand-100;
  }

  .time-tag {
    color: $ink-600;
    background: $surface-sunken;
    font-variant-numeric: tabular-nums;

    .van-icon {
      font-size: 11px;
    }
  }

  .state-tag {
    color: $ink-500;
    background: $surface-sunken;
  }

  .desc {
    font-size: 12px;
    line-height: 1.5;
    color: $ink-500;

    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  .price-row {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .price-now {
    font-size: 19px;
    font-weight: 700;
    line-height: 1.2;
    color: $brand-600;
    font-variant-numeric: tabular-nums;

    em {
      font-style: normal;
      margin-right: 1px;
      font-size: 13px;
      font-weight: 600;
    }
  }

  .price-origin {
    font-size: 12px;
    color: $ink-400;
    text-decoration: line-through;
    font-variant-numeric: tabular-nums;
  }
}
</style>
