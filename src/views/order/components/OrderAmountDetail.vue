<template>
  <div class="amount-detail-card">
    <div class="card-title">费用明细</div>

    <div class="amount-row">
      <span class="label">商品总额</span>
      <span class="value">¥{{ money(order.amountTotal) }}</span>
    </div>

    <div v-for="(row, index) in discountRows" :key="index" class="amount-row discount">
      <span class="label">
        <em v-if="row.typeName" class="type">{{ row.typeName }}</em>{{ row.description }}
      </span>
      <span class="value">-¥{{ money(row.amount) }}</span>
    </div>

    <div class="amount-row total">
      <span class="label">{{ paidLabel }}</span>
      <span class="value pay"><em>¥</em>{{ money(paidAmount) }}</span>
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

/**
 * 优惠明细。
 *
 * 只认两种可信来源：
 * 1) 后端订单优惠明细（oms_order_discount），这是真实参加的促销/券；
 * 2) 没有明细时，用「商品总额 − 应付金额」反推优惠总额。
 *
 * 特意不用 order.promotionAmount：这个字段在库里的口径是"应付金额"（下单时写入，历史报表依赖它），
 * 不是促销优惠额。直接拿它当优惠展示，任何订单都会变成"促销 −= 全额"，
 * 打赏这种本就没有优惠的订单也会凭空出现一条促销。
 */
const discountRows = computed<DiscountRow[]>(() => {
  const rows: DiscountRow[] = []
  ;(props.order.discounts || []).forEach((discount) => {
    const amount = Number(discount.discountAmount ?? 0)
    if (!Number.isFinite(amount) || amount <= 0) return
    rows.push({
      typeName: discount.discountTypeName || '优惠',
      description: discount.description || discount.discountCode || '优惠抵扣',
      amount: discount.discountAmount,
    })
  })
  if (rows.length) {
    return rows
  }
  // 没有明细：用总额与应付的差额兜底，够不到 1 分钱就当没有优惠（浮点误差不显示 "−¥0.00"）
  const total = Number(props.order.amountTotal ?? 0)
  const payable = Number(props.order.amountPayable ?? props.order.amountPaid ?? total)
  const diff = Math.round((total - payable) * 100) / 100
  if (Number.isFinite(diff) && diff > 0) {
    rows.push({typeName: '优惠', description: '优惠抵扣', amount: diff.toFixed(2)})
  }
  return rows
})

const isPaid = computed(() => props.order.paymentStatus === 2 || [3, 8].includes(props.order.orderStatus))

const paidLabel = computed(() => (isPaid.value ? '实付金额' : '应付金额'))

const paidAmount = computed(() => {
  // 已支付优先取真实实付（amountPaid 由支付成功回调按整单金额回写）；
  // 未支付时只有应付金额，再兜底总额
  if (isPaid.value && props.order.amountPaid) return props.order.amountPaid
  return props.order.amountPayable || props.order.amountTotal
})
</script>

<style scoped lang="scss">
.amount-detail-card {
  margin-bottom: 12px;
  padding: 4px 14px 14px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .card-title {
    padding: 12px 0 8px;
    font-size: 14px;
    font-weight: 600;
    color: $ink-900;
  }

  .amount-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    font-size: 13px;
    color: $ink-600;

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
        line-height: 1.7;
        color: $brand-600;
        background: $brand-100;
        border-radius: 4px;
      }
    }

    // 所有金额等宽对齐，右侧不会因为 1 和 8 的宽度差参差不齐
    .value {
      flex: none;
      color: $ink-900;
      font-variant-numeric: tabular-nums;
    }

    &.discount .value {
      color: $success;
    }

    &.total {
      margin-top: 6px;
      padding-top: 12px;
      border-top: 1px solid $line;
      font-size: 14px;
      color: $ink-800;

      .label {
        font-weight: 600;
        color: $ink-800;
      }

      .pay {
        font-size: 20px;
        font-weight: 700;
        color: $brand-600;

        em {
          font-style: normal;
          margin-right: 1px;
          font-size: 13px;
          font-weight: 600;
        }
      }
    }
  }
}
</style>
