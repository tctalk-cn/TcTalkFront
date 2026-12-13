<template>
  <div class="amount-detail-card">
    <div class="card-title">费用明细</div>

    <div class="amount-row">
      <span class="label">商品总额</span>
      <span class="value">¥{{ money(order.amountTotal) }}</span>
    </div>

    <div v-for="(row, index) in discountRows" :key="index" class="amount-row discount">
      <span class="label">
        <em class="type">{{ row.typeName }}</em>{{ row.description }}
      </span>
      <span class="value">-¥{{ money(row.amount) }}</span>
    </div>

    <div class="amount-row total">
      <span class="label">{{ paidLabel }}</span>
      <span class="value pay">¥{{ money(paidAmount) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import type {VipOrderDTO} from '@/models/order'

const props = defineProps<{ order: VipOrderDTO }>()

const money = (value: string | number | undefined | null) => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

interface DiscountRow {
  typeName: string
  description: string
  amount: string
}

/** 优惠明细：优先后端明细，缺失时用汇总字段兜底 */
const discountRows = computed<DiscountRow[]>(() => {
  const rows: DiscountRow[] = []
  ;(props.order.discounts || []).forEach((discount) => {
    rows.push({
      typeName: discount.discountTypeName || '优惠',
      description: discount.description || discount.discountCode || '优惠抵扣',
      amount: discount.discountAmount,
    })
  })
  if (rows.length) {
    return rows
  }
  if (Number(props.order.promotionAmount || 0) > 0) {
    rows.push({typeName: '促销', description: '活动立减', amount: props.order.promotionAmount})
  }
  if (Number(props.order.couponAmount || 0) > 0) {
    rows.push({typeName: '优惠券', description: '优惠券抵扣', amount: props.order.couponAmount})
  }
  return rows
})

const isPaid = computed(() => props.order.paymentStatus === 2 || [3, 8].includes(props.order.orderStatus))

const paidLabel = computed(() => (isPaid.value ? '实付金额' : '应付金额'))

const paidAmount = computed(() => {
  // VIP 订单只有应付金额（成交价），已支付时即为实付
  return props.order.amountPayable || props.order.amountTotal
})
</script>

<style scoped lang="scss">
.amount-detail-card {
  margin-bottom: 12px;
  padding: 16px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);

  .card-title {
    margin-bottom: 12px;
    font-size: 14px;
    font-weight: 600;
    color: #1a1a1a;
  }

  .amount-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 5px 0;
    font-size: 13px;
    color: #6b7280;

    .label {
      display: inline-flex;
      align-items: center;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;

      .type {
        flex: none;
        margin-right: 6px;
        padding: 0 5px;
        font-style: normal;
        font-size: 10px;
        color: #ee5b3f;
        background: rgba(255, 107, 69, 0.1);
        border-radius: 3px;
      }
    }

    .value {
      flex: none;
      font-variant-numeric: tabular-nums;
    }

    &.discount .value {
      color: #f04438;
    }

    &.total {
      margin-top: 8px;
      padding-top: 10px;
      border-top: 1px dashed #f2f3f5;
      font-size: 14px;
      color: #1a1a1a;

      .pay {
        font-size: 18px;
        font-weight: 700;
        color: #ee5b3f;
      }
    }
  }
}
</style>
