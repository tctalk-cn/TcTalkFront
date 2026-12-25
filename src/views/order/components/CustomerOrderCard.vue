<template>
  <div class="customer-order-card" :class="{ 'customer-order-card--compact': compact }">
    <div v-if="!compact" class="card-head" @click="goDetail">
      <span class="head-title">
        <van-icon name="orders-o"/>
        订单信息
      </span>
      <span v-if="statusText" class="head-status">{{ statusText }}</span>
    </div>

    <div class="card-body" @click="goDetail">
      <div class="cover">
        <img :src="card.productImgUrl || defaultCover" alt=""/>
      </div>
      <div class="info">
        <p class="name">{{ card.productName || '订单商品' }}</p>
        <p class="no">订单号：{{ card.orderNo || '-' }}</p>
        <p v-if="card.payAmount" class="amount">实付 ¥{{ card.payAmount }}</p>
      </div>
      <van-icon name="arrow" class="body-arrow"/>
    </div>

    <div class="card-actions">
      <span class="action" @click.stop="goDetail">查看详情</span>
      <span v-if="hasRefund && card.orderNo" class="action" @click.stop="goAfterSale">查看售后</span>
      <span class="action" @click.stop="openBenefits">
        查看权益
        <van-loading v-if="loadingBenefits" size="10" class="action-loading"/>
      </span>
    </div>

    <!-- 会员权益弹层 -->
    <van-popup
        v-model:show="benefitVisible"
        position="bottom"
        round
        closeable
        teleport="body"
        class="benefit-popup"
    >
      <div class="popup-header">我的会员权益</div>
      <div class="popup-body">
        <div v-if="vipOrder?.orderVipExtDTO?.startTime" class="validity-card">
          <span class="validity-label">有效期</span>
          <span class="validity-value">
            {{ formatDate(vipOrder?.orderVipExtDTO?.startTime) }}
            <template v-if="vipOrder?.orderVipExtDTO?.endTime">
              ~ {{ formatDate(vipOrder?.orderVipExtDTO?.endTime) }}
            </template>
          </span>
        </div>
        <BenefitList :benefits="vipOrder?.orderVipExtDTO?.benefits || []"/>
        <div v-if="!vipOrder?.orderVipExtDTO?.benefits?.length" class="benefit-empty">暂无权益明细</div>
      </div>
      <div class="popup-footer">
        <van-button type="primary" block round color="#ee5b3f" @click="goMemberCenter">
          查看会员中心
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { showToast } from 'vant'
import { useRouter } from 'vue-router'

import BenefitList from '@/views/order/components/BenefitList.vue'
import defaultCover from '@/assets/images/vip.png'
import { useOrderStore } from '@/stores/order_store'
import { useFindLatestAfterSale } from '@/api/order/refund_api'
import type { CsOrderCardExt } from '@/models/customer.ts'
import type { VipOrderDTO } from '@/models/order.ts'

const props = withDefaults(defineProps<{
  /** 消息内容，兼容坐席把卡片 JSON 直接放进 content 的情况 */
  content?: string
  /** 订单卡片扩展信息 JSON */
  extJson?: string
  /** 会话带入的订单上下文，卡片缺少字段时兜底 */
  orderId?: string
  orderNo?: string
  orderType?: string
  productName?: string
  productImgUrl?: string
  orderStatus?: number | string
  refundStatus?: number | string
  /** 退款/售后状态的精确文案（如「售后审核中」），传了就不再按三档状态翻译 */
  refundStatusText?: string
  payAmount?: string
  /** 紧凑模式：用于聊天窗顶部订单上下文 */
  compact?: boolean
}>(), {
  content: '',
  extJson: '',
  orderId: '',
  orderNo: '',
  orderType: '',
  productName: '',
  productImgUrl: '',
  payAmount: '',
  refundStatusText: '',
  compact: false,
})

const router = useRouter()
const { findVipOrderDetail } = useOrderStore()

const emit = defineEmits<{
  (e: 'navigate'): void
}>()

const benefitVisible = ref(false)
const loadingBenefits = ref(false)
const vipOrder = ref<VipOrderDTO | null>(null)

const ORDER_STATUS_MAP: Record<number, string> = {
  0: '创建',
  1: '待支付',
  2: '支付中',
  3: '支付成功',
  4: '支付失败',
  5: '已取消',
  6: '已关闭',
  7: '已退款',
  8: '交易完结',
}

const REFUND_STATUS_MAP: Record<number, string> = {
  1: '退款中',
  2: '已退款',
  3: '退款失败',
  // 审核中：售后单已提交、等平台审批，尚未发起退款，不能显示成"退款中"
  4: '售后审核中',
}

/**
 * 售后单状态 → 卡片文案。
 * 会话里的订单卡片是「发消息那一刻的快照」，退款成功后它仍写着"支付成功"，
 * 会员拿着售后详情（已退款）来对，两边就对不上，所以状态要按实时售后单覆盖。
 */
const AFTER_SALE_STATUS_MAP: Record<number, string> = {
  0: '售后审核中',
  1: '待退款',
  2: '审核未通过',
  3: '退款中',
  4: '已退款',
  5: '退款失败',
  6: '售后已关闭',
}

/** 同一订单的实时状态按订单号缓存，避免会话里多张卡片重复请求 */
const afterSaleStatusCache = new Map<string, Promise<number | null>>()

const loadAfterSaleStatus = (orderNo: string): Promise<number | null> => {
  const cached = afterSaleStatusCache.get(orderNo)
  if (cached) return cached
  const task = useFindLatestAfterSale(orderNo)
      .then((res) => {
        const status = res?.data?.status
        return status === undefined || status === null ? null : Number(status)
      })
      .catch(() => null)
  afterSaleStatusCache.set(orderNo, task)
  return task
}

/** 实时售后状态；null 表示没有售后单（或查询失败，退回消息快照口径） */
const liveAfterSaleStatus = ref<number | null>(null)

/** 拉一次真实售后状态覆盖消息快照，失败不阻塞聊天 */
const refreshAfterSaleStatus = async () => {
  const orderNo = card.value.orderNo
  if (!orderNo) {
    liveAfterSaleStatus.value = null
    return
  }
  liveAfterSaleStatus.value = await loadAfterSaleStatus(orderNo)
}

/**
 * content 为纯文本时作为商品名称兜底展示
 */
const plainText = computed(() => {
  const raw = (props.extJson || props.content || '').trim()
  if (!raw || raw.startsWith('{')) {
    return ''
  }
  return raw
})

/**
 * 卡片数据：优先取 extJson（其次 content 若是 JSON），再退化为会话带入的订单上下文
 */
const card = computed<CsOrderCardExt>(() => {
  const ext = parseExt()
  return {
    orderId: ext.orderId || props.orderId,
    orderNo: ext.orderNo || props.orderNo,
    orderType: ext.orderType || props.orderType,
    productName: ext.productName || props.productName || plainText.value,
    productImgUrl: ext.productImgUrl || props.productImgUrl,
    payAmount: ext.payAmount || props.payAmount,
    orderStatus: ext.orderStatus ?? toNumber(props.orderStatus),
    refundStatus: ext.refundStatus ?? toNumber(props.refundStatus),
  }
})

// 注意：必须等 card 声明之后再注册。watch 会立刻执行一次 getter，
// 若写在 card（const computed）之前，getter 读 card.value 会命中暂时性死区，
// setup 直接抛 ReferenceError，弹层只剩遮罩、内容全白。
onMounted(refreshAfterSaleStatus)
// 同一卡片实例可能被复用到另一笔订单（切换会话），订单号变了要重新拉
watch(() => card.value.orderNo, refreshAfterSaleStatus)

const statusText = computed(() => {
  const orderStatus = card.value.orderStatus
  const refundStatus = card.value.refundStatus
  // 1. 实时售后单优先：聊天卡片是发送时的快照，退款成功后仍写着"支付成功"，
  //    和会员在售后详情里看到的"已退款"自相矛盾
  if (liveAfterSaleStatus.value !== null) {
    return AFTER_SALE_STATUS_MAP[liveAfterSaleStatus.value] ?? '售后处理中'
  }
  // 审核中等无法用三档退款状态表达的，用后端/上游给的原样文案
  if (props.refundStatusText) {
    return props.refundStatusText
  }
  // 防御：只有订单确实「已退款」(7) 时，才允许按已退款渲染。
  // 上游曾把支付状态 2（=已支付）当退款状态传下来，导致已支付订单显示「已退款」。
  const refundUsable = refundStatus !== undefined
      && REFUND_STATUS_MAP[refundStatus] !== undefined
      && !(refundStatus === 2 && orderStatus !== undefined && orderStatus !== 7)
  if (refundUsable) {
    return REFUND_STATUS_MAP[refundStatus as number]
  }
  if (orderStatus !== undefined) {
    return ORDER_STATUS_MAP[orderStatus] || ''
  }
  return ''
})

const hasRefund = computed(() => {
  if (liveAfterSaleStatus.value !== null) return true
  const refundStatus = card.value.refundStatus
  return refundStatus === 1 || refundStatus === 2 || refundStatus === 3 || refundStatus === 4 || card.value.orderStatus === 7
})

function parseExt(): CsOrderCardExt {
  const raw = (props.extJson || props.content || '').trim()
  if (!raw || !raw.startsWith('{')) {
    return {}
  }
  try {
    return JSON.parse(raw) as CsOrderCardExt
  } catch {
    return {}
  }
}

function toNumber(value?: number | string) {
  if (value === undefined || value === null || value === '') {
    return undefined
  }
  const parsed = Number(value)
  return Number.isNaN(parsed) ? undefined : parsed
}

function formatDate(value?: string) {
  if (!value) {
    return ''
  }
  const date = new Date(value.replace(/-/g, '/'))
  if (Number.isNaN(date.getTime())) {
    return value
  }
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function goDetail() {
  if (!card.value.orderId || !card.value.orderNo) {
    showToast('未获取到订单信息')
    return
  }
  emit('navigate')
  router.push({
    path: '/orderCenter/orderDetail',
    query: {
      orderId: card.value.orderId,
      orderNo: card.value.orderNo,
    },
  })
}

function goAfterSale() {
  if (!card.value.orderNo) {
    showToast('未获取到订单信息')
    return
  }
  emit('navigate')
  router.push({
    path: '/orderCenter/afterSaleDetail',
    query: {
      orderId: card.value.orderId || '',
      orderNo: card.value.orderNo,
      orderStatus: String(card.value.orderStatus ?? ''),
      refundStatus: String(card.value.refundStatus ?? ''),
    },
  })
}

/**
 * 查看权益：按订单号拉取 VIP 订单权益，非会员订单直接引导到会员中心
 */
async function openBenefits() {
  if (loadingBenefits.value) {
    return
  }
  const orderId = card.value.orderId
  const orderNo = card.value.orderNo
  if (!orderId || !orderNo) {
    showToast('未获取到订单信息')
    return
  }
  loadingBenefits.value = true
  try {
    const res = await findVipOrderDetail(String(orderId), String(orderNo))
    if (String(res?.code) !== '200' || !res.data) {
      showToast(res?.message || '暂未获取到权益信息')
      return
    }
    vipOrder.value = res.data
    if (!res.data.orderVipExtDTO?.benefits?.length) {
      showToast('该订单暂无会员权益')
      return
    }
    benefitVisible.value = true
  } catch (e: any) {
    const status = e?.response?.status ?? e?.status
    if (status === 401) {
      showToast('登录已过期，请重新登录')
    } else {
      showToast('网络异常，请稍后重试')
    }
  } finally {
    loadingBenefits.value = false
  }
}

function goMemberCenter() {
  benefitVisible.value = false
  emit('navigate')
  router.push('/member')
}
</script>

<style scoped lang="scss">
.customer-order-card {
  width: 100%;
  max-width: 260px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);

  &.customer-order-card--compact {
    max-width: none;
    padding: 10px 12px 0;
    box-shadow: none;
    background: transparent;
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 8px;
    border-bottom: 1px solid #f5f6f8;
    cursor: pointer;

    .head-title {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
      color: #323233;

      .van-icon {
        font-size: 13px;
        color: #ee5b3f;
      }
    }

    .head-status {
      font-size: 11px;
      color: #ff8f1f;
    }
  }

  .card-body {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 0 8px;
    cursor: pointer;

    .cover {
      flex: 0 0 52px;
      width: 52px;
      height: 52px;
      border-radius: 8px;
      overflow: hidden;
      background: #f7f8fa;

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .info {
      flex: 1;
      min-width: 0;

      .name {
        margin: 0;
        font-size: 13px;
        line-height: 1.4;
        color: #323233;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .no {
        margin: 4px 0 0;
        font-size: 11px;
        color: #969799;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .amount {
        margin: 3px 0 0;
        font-size: 14px;
        font-weight: 700;
        color: #ee5b3f;
      }
    }

    .body-arrow {
      flex: 0 0 auto;
      font-size: 12px;
      color: #c8c9cc;
    }
  }

  .card-actions {
    display: flex;
    align-items: center;
    gap: 16px;
    padding-top: 8px;
    border-top: 1px dashed #f2f3f5;

    .action {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      color: #2d8cf0;
      cursor: pointer;

      &:first-child {
        color: #323233;
      }

      .action-loading {
        color: #2d8cf0;
      }
    }
  }
}

.benefit-popup {
  padding: 16px;

  .popup-header {
    font-size: 16px;
    font-weight: 600;
    color: #323233;
    text-align: center;
    margin-bottom: 12px;
  }

  .popup-body {
    max-height: 60vh;
    overflow-y: auto;

    .validity-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      margin-bottom: 10px;
      border-radius: 10px;
      background: #fff8ef;

      .validity-label {
        font-size: 12px;
        color: #969799;
      }

      .validity-value {
        font-size: 12px;
        font-weight: 600;
        color: #ff8f1f;
      }
    }

    .benefit-empty {
      text-align: center;
      font-size: 12px;
      color: #969799;
      padding: 16px 0;
    }
  }

  .popup-footer {
    margin-top: 14px;
  }
}
</style>
