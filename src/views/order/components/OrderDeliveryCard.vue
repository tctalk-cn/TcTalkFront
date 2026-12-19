<template>
  <section class="delivery-card">
    <header class="card-head">
      <h2 class="card-title">收货信息</h2>
      <span class="status-tag" :class="statusClass">{{ statusText }}</span>
    </header>

    <div class="receiver">
      <span class="receiver-name">{{ order.receiverName || '未填写' }}</span>
      <span class="receiver-phone">{{ order.receiverPhone }}</span>
    </div>
    <p class="receiver-address">{{ order.receiverAddress || '—' }}</p>

    <div v-if="order.logisticsNo" class="logistics-row">
      <span class="label">物流</span>
      <span class="value">{{ order.logisticsCompany }} · {{ order.logisticsNo }}</span>
      <button type="button" class="copy" @click="copyLogistics">复制</button>
    </div>
    <p v-else class="logistics-hint">支付后仓库将在 3–5 天内发货</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { showToast } from 'vant'
import type { VipOrderDTO } from '@/models/order.ts'

const props = defineProps<{
  order: VipOrderDTO
}>()

/** 发货状态文案：0 待发货 / 1 已发货 / 2 已签收 */
const STATUS_MAP: Record<number, string> = {
  0: '待发货',
  1: '已发货',
  2: '已签收',
}

const statusText = computed(() => STATUS_MAP[Number(props.order.deliveryStatus ?? 0)] || '待发货')

const statusClass = computed(() => {
  const status = Number(props.order.deliveryStatus ?? 0)
  if (status === 2) return 'done'
  if (status === 1) return 'shipped'
  return 'pending'
})

/** 运单号一键复制：用户去快递 App 查询的概率远高于在小程序里等 */
async function copyLogistics() {
  const text = `${props.order.logisticsCompany || ''} ${props.order.logisticsNo || ''}`.trim()
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    showToast('物流单号已复制')
  } catch (e) {
    showToast('复制失败，请长按手动复制')
  }
}
</script>

<style scoped lang="scss">
.delivery-card {
  padding: 14px;
  margin-bottom: 12px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .card-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: $ink-900;
  }

  .status-tag {
    padding: 1px 8px;
    border-radius: 999px;
    font-size: 11px;
    line-height: 1.7;

    &.pending {
      color: $warning;
      background: rgba(247, 144, 9, 0.1);
    }

    &.shipped {
      color: $brand-600;
      background: $brand-50;
    }

    &.done {
      color: $success;
      background: rgba(18, 183, 106, 0.1);
    }
  }

  .receiver {
    display: flex;
    align-items: baseline;
    gap: 8px;

    .receiver-name {
      font-size: 14px;
      font-weight: 600;
      color: $ink-900;
    }

    .receiver-phone {
      font-size: 12.5px;
      color: $ink-500;
      font-variant-numeric: tabular-nums;
    }
  }

  .receiver-address {
    margin: 6px 0 0;
    font-size: 12.5px;
    line-height: 1.6;
    color: $ink-700;
  }

  .logistics-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid $line;
    font-size: 12.5px;

    .label {
      flex: none;
      color: $ink-500;
    }

    .value {
      flex: 1;
      min-width: 0;
      color: $ink-900;
      font-variant-numeric: tabular-nums;
      word-break: break-all;
    }

    .copy {
      flex: none;
      padding: 2px 10px;
      border: 1px solid $line-strong;
      border-radius: 999px;
      background: $surface;
      font-size: 11.5px;
      color: $ink-600;
    }
  }

  .logistics-hint {
    margin: 12px 0 0;
    padding-top: 10px;
    border-top: 1px solid $line;
    font-size: 11.5px;
    color: $ink-400;
  }
}
</style>
