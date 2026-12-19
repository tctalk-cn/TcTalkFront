<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      teleport="body"
      :style="{ maxHeight: '84vh' }"
      @update:show="onUpdateShow"
  >
    <div class="appeal-sheet">
      <div class="appeal-sheet__header">
        <span class="appeal-sheet__title">打赏 / 未成年人消费申诉</span>
        <van-icon name="cross" size="16" class="appeal-sheet__close" @click="onUpdateShow(false)"/>
      </div>

      <div class="appeal-sheet__tip">
        打赏属于已完成的消费，默认不支持退款。仅未成年人误消费、诱导欺诈、误操作、
        违规内容等情形可申诉，需上传举证材料，平台在 1-3 个工作日内审核。
      </div>

      <div class="appeal-sheet__body">
        <div v-if="loading" class="appeal-sheet__loading">
          <van-loading size="20" vertical>正在加载打赏记录</van-loading>
        </div>

        <template v-else>
          <div
              v-for="row in rows"
              :key="row.order.id"
              class="appeal-row"
              :class="{ 'is-disabled': !row.check.allowed }"
          >
            <div class="appeal-row__main">
              <p class="appeal-row__name">{{ row.productName }}</p>
              <p class="appeal-row__meta">
                {{ row.timeText }} · {{ row.order.orderNo }}
              </p>
              <p class="appeal-row__meta">打赏金额 ¥{{ money(row.order.amountPaid || row.order.amountTotal) }}</p>
              <p v-if="!row.check.allowed" class="appeal-row__reason">{{ row.check.tip }}</p>
            </div>
            <button
                type="button"
                class="appeal-row__btn"
                :disabled="!row.check.allowed"
                @click="openAppeal(row.order)"
            >{{ row.check.allowed ? '提交申诉' : '暂不可申诉' }}
            </button>
          </div>

          <van-empty
              v-if="!rows.length"
              description="暂无可申诉的打赏记录。打赏后 24 小时才可提交申诉，已在申诉中的订单不会重复展示"
          />
        </template>
      </div>
    </div>

    <!-- 复用订单列表的申诉表单，保证举证/监护人等校验口径完全一致 -->
    <RefundApplyPopup
        v-model:show="refundVisible"
        :order="selectedOrder"
        :submit-loading="submitting"
        @submit="handleSubmit"
    />
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { showToast } from 'vant'
import RefundApplyPopup from '@/views/order/components/RefundApplyPopup.vue'
import { useOrderStore } from '@/stores/order_store'
import type { OrderDTO } from '@/models/order'
import { checkRewardAppeal, markAppealed, type RewardAppealCheck } from '@/utils/reward_appeal'

/**
 * 服务中心的打赏申诉入口：先列出该会员的打赏订单让用户挑一笔，再进申诉表单。
 *
 * 为什么不让用户"随便填个订单号"：申诉必须挂在具体订单上（后续退款/冲正都按订单走），
 * 让用户从自己的打赏记录里选，既避免填错，也天然把入口藏在了"主动来找"的路径后面。
 */
const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>()

const { loadOrders, applyRefund } = useOrderStore()

const loading = ref(false)
const orders = ref<OrderDTO[]>([])
const refundVisible = ref(false)
const submitting = ref(false)
const selectedOrder = ref<OrderDTO | null>(null)

const money = (value?: string | number) => Number(value || 0).toFixed(2)

/** 与订单列表保持一致的展示格式（后端给 'yyyy-MM-dd HH:mm:ss'） */
const formatDateTime = (value?: string) => {
  if (!value) return ''
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

interface AppealRow {
  order: OrderDTO
  productName: string
  timeText: string
  check: RewardAppealCheck
}

const rows = computed<AppealRow[]>(() => orders.value.map((order) => ({
  order,
  productName: order.items?.[0]?.skuName || '打赏',
  timeText: formatDateTime(order.createTime) || '',
  check: checkRewardAppeal(order),
})))

const onUpdateShow = (visible: boolean) => emit('update:show', visible)

/** 只取最近一批订单里"已支付、无退款记录"的打赏单，历史很久远的打赏不在这里刷出来 */
const loadRewardOrders = async () => {
  loading.value = true
  try {
    const res = await loadOrders('0', 50, [], {})
    if (!res?.code || String(res.code) !== '200') {
      showToast(res?.message || '打赏记录加载失败')
      return
    }
    const list = (res.data || []) as OrderDTO[]
    orders.value = list.filter((order) => {
      if (order.orderType !== 'CONTENT_REWARD') return false
      if (!([3, 8].includes(order.orderStatus) && order.paymentStatus === 2)) return false
      const refundStatus = order.refundStatus ?? (order.orderStatus === 7 ? 2 : 0)
      return refundStatus === 0
    })
  } catch (e: any) {
    showToast(e?.message || '打赏记录加载失败')
  } finally {
    loading.value = false
  }
}

const openAppeal = (order: OrderDTO) => {
  selectedOrder.value = order
  refundVisible.value = true
}

const handleSubmit = async (payload: {
  refundReason: string
  refundRemark?: string
  reasonCode?: string
  minorFlag?: number
  guardianName?: string
  guardianRelation?: string
  guardianContact?: string
  evidenceUrls?: string
}) => {
  if (!selectedOrder.value) return
  submitting.value = true
  try {
    const res = await applyRefund(selectedOrder.value.id, selectedOrder.value.orderNo, payload)
    if (!res?.code || String(res.code) !== '200') {
      showToast(res?.message || '申诉提交失败')
      return
    }
    markAppealed(selectedOrder.value.orderNo)
    showToast('申诉已提交，平台将在 1-3 个工作日内审核')
    refundVisible.value = false
    onUpdateShow(false)
  } catch (e: any) {
    showToast(e?.message || '提交失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}

// 每次打开都重新拉一遍：申诉成功率最高的问题就是"用户刚提交完回来还是旧列表"
watch(
    () => props.show,
    (visible) => {
      if (!visible) return
      orders.value = []
      selectedOrder.value = null
      loadRewardOrders()
    },
    { immediate: true },
)
</script>

<style scoped lang="scss">
.appeal-sheet {
  display: flex;
  flex-direction: column;
  max-height: 84vh;
  padding-bottom: env(safe-area-inset-bottom);

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px 10px;
    border-bottom: 1px solid #f2f2f2;
  }

  &__title {
    font-size: 15px;
    font-weight: 600;
    color: #242424;
  }

  &__close {
    color: #969799;
  }

  &__tip {
    margin: 10px 16px 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fff8f2;
    font-size: 11px;
    line-height: 1.6;
    color: #9a6b4f;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 10px 16px 16px;
  }

  &__loading {
    padding: 40px 0;
  }
}

.appeal-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: #242424;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 3px 0 0;
    font-size: 11px;
    color: #969799;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__reason {
    margin: 4px 0 0;
    font-size: 11px;
    color: #c08b5c;
  }

  &__btn {
    flex: none;
    height: 28px;
    padding: 0 12px;
    border: 1px solid #e5e6eb;
    border-radius: 14px;
    background: #fff;
    color: #61666d;
    font-size: 12px;
    line-height: 1;

    &:active {
      opacity: 0.8;
    }

    &:disabled {
      border-color: #f0f0f0;
      color: #c2c6cc;
      background: #fafafa;
    }
  }

  &.is-disabled {
    .appeal-row__name,
    .appeal-row__meta {
      color: #b7bcc4;
    }
  }
}
</style>
