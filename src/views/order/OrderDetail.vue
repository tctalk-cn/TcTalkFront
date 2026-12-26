<template>
  <div v-if="vipOrder" class="order-detail-container">
    <HeaderTop go-back="true" head-title="订单详情"/>

    <div class="scroll-content">

      <!-- 顶部状态 -->
      <!-- 状态只传 displayStatus：页面里各卡片用同一口径，避免顶部把「支付中」渲染成「订单状态异常」 -->
      <OrderStatusHero
          :display-status="displayStatus"
          :order-type="vipOrder.orderType"
          :countdown-text="displayStatus === 'WAIT_PAY' ? countdownText : ''"
      />

      <!-- 商品卡片 -->
      <OrderProductCard
          orderType="vip"
          :productName="vipOrder.productName"
          :skuImgUrl="productImgUrl"
          :promotionAmount="vipOrder.orderItemDTO?.promotionAmount"
          :originalPrice="vipOrder.orderItemDTO?.originalPrice"
          :promotionLabelDesc="vipOrder.orderVipExtDTO?.promotionLabelDesc"
          :productDesc="vipOrder.productDesc"
          :display-status="displayStatus"
          :countdownText="countdownText"
      />

      <OrderDurationCard
          v-if="vipOrder.orderVipExtDTO"
          :duration="vipOrder.orderVipExtDTO.duration"
      />

      <BenefitList
          v-if="vipOrder.orderVipExtDTO"
          :benefits="vipOrder.orderVipExtDTO.benefits"
      />

      <AutoRenewNotice
          v-if="vipOrder.orderVipExtDTO?.billingMode === 'RECURRING'"
          :renewPrice="vipOrder.orderVipExtDTO.renewPrice"
      />

      <!-- 纸质书：收货信息与物流进度（电子书订单不渲染） -->
      <OrderDeliveryCard
          v-if="vipOrder.bookFormat === 'PAPER'"
          :order="vipOrder"
      />

      <OrderAmountDetail :order="vipOrder"/>

      <OrderBaseInfoCard :order="vipOrder"/>

      <!--
        发票入口：只对已支付且未退款的订单展示。
        放在基础信息卡之后，是因为用户查看"订单号/支付方式"时会顺带想到开票；
        待支付/已退款订单不显示，避免开出一张随后要红冲的票。
      -->
      <div v-if="showInvoiceEntry" class="invoice-entry">
        <div class="invoice-entry__row">
          <span class="invoice-entry__title"><van-icon name="description"/>发票</span>
          <span class="invoice-entry__action" @click="invoiceVisible = true">
            {{ invoiceRecord ? invoiceActionText : '申请开票' }}
          </span>
        </div>
        <p class="invoice-entry__note">
          {{ invoiceRecord
              ? `抬头：${invoiceRecord.title || '—'}　接收邮箱：${invoiceRecord.email || '—'}`
              : '支持开具电子普通发票，提交后发送到你的邮箱。' }}
        </p>
      </div>

      <!-- 联系客服 -->
      <CustomerServiceEntry @click="openCustomerService"/>

      <!--
        打赏申诉：刻意不放到操作按钮区，只在详情页底部给一行小字。
        打赏默认不支持退款，入口做得越顺手申诉越多，这里是"能找到但需要主动看"的位置，
        与订单列表里那条弱化入口、服务中心的申诉表单共用同一套冷静期/频次规则。
      -->
      <div v-if="showRewardAppeal" class="reward-appeal">
        <div class="reward-appeal__row">
          <span class="reward-appeal__title">
            <van-icon name="question-o"/>对这笔打赏有异议？
          </span>
          <span class="reward-appeal__link" @click="rewardAppealVisible = true">提交申诉</span>
        </div>
        <p class="reward-appeal__note">
          打赏为已完成的消费，默认不支持退款。如遇未成年人误消费、诱导欺诈、误操作或违规内容，
          可提交举证材料，平台将在 1-3 个工作日内审核。
        </p>
      </div>
    </div>

    <!-- 底部操作 -->
    <OrderDetailActionBar
        :show-pay="showPay"
        :show-cancel="showPay"
        @pay="handlePay(vipOrder)"
        @cancel="handleCancel(vipOrder)"
    />

    <!-- 客服会话 -->
    <CustomerChatPopup
        v-model:show="customerServiceVisible"
        :order-id="vipOrder.id"
        :order-no="vipOrder.orderNo"
        order-type="vip"
        :order-status="vipOrder.orderStatus"
        :refund-status="chatRefundStatus"
        :refund-status-text="chatRefundStatusText"
        :pay-amount="vipOrder.amountPayable"
        :product-name="vipOrder.productName"
        :product-img-url="productImgUrl"
    />

    <!-- 打赏申诉（详情页入口，与列表/服务中心同一套表单） -->
    <RefundApplyPopup
        v-model:show="rewardAppealVisible"
        :order="rewardAppealOrder"
        :submit-loading="rewardAppealLoading"
        @submit="handleRewardAppealSubmit"
    />

    <!-- 开票（与「我的订阅」共用同一组件，规则只维护一份） -->
    <InvoiceApplyPopup
        v-model:show="invoiceVisible"
        :order-id="vipOrder?.id"
        :invoice="invoiceRecord"
        :order-name="vipOrder?.productName"
        :amount="vipOrder?.orderItemDTO?.payAmount ?? vipOrder?.amountPaid"
        @submitted="loadInvoice"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'

import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import OrderStatusHero from '@/views/order/components/OrderStatusHero.vue'
import OrderProductCard from '@/views/order/components/OrderProductCard.vue'
import OrderDurationCard from '@/views/order/components/OrderDurationCard.vue'
import BenefitList from '@/views/order/components/BenefitList.vue'
import AutoRenewNotice from '@/views/order/components/AutoRenewNotice.vue'
import OrderBaseInfoCard from '@/views/order/components/OrderBaseInfoCard.vue'
import OrderAmountDetail from '@/views/order/components/OrderAmountDetail.vue'
import OrderDeliveryCard from '@/views/order/components/OrderDeliveryCard.vue'
import InvoiceApplyPopup from '@/views/order/components/InvoiceApplyPopup.vue'
import {useInvoiceByOrder, type InvoiceRecord} from '@/api/order/invoice_api.ts'
import OrderDetailActionBar from '@/views/order/components/OrderDetailActionBar.vue'
import CustomerServiceEntry from '@/views/order/components/CustomerServiceEntry.vue'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'
import RefundApplyPopup from '@/views/order/components/RefundApplyPopup.vue'

import { useOrderStore } from '@/stores/order_store'
import { useFindLatestAfterSale } from '@/api/order/refund_api'
import { VipOrderDTO } from '@/models/order'
import { isOk } from '@/utils/result'
import { checkRewardAppeal, markAppealed } from '@/utils/reward_appeal'

// ================== 页面状态 ===================
type DisplayStatus =
    | 'WAIT_PAY'
    | 'PAYING'
    | 'SUCCESS'
    | 'FAILED'
    | 'CLOSED'

const route = useRoute()
const router = useRouter()
const { findVipOrderDetail, closeOrderBy, applyRefund } = useOrderStore()
const vipOrder: Ref<VipOrderDTO | null> = ref(null)

// ================== 客服会话 ===================
const customerServiceVisible = ref(false)

// 客服卡片上的退款状态：只认真实售后单
// 历史 bug：这里曾写成「paymentStatus === 2 表示已退款」，但 payment_status=2 实际是「已支付」
// （PaymentStatusEnums.PAID），结果已支付的订单在客服卡片上被显示成「已退款」。
const latestAfterSale = ref<any>(null)

/** 售后单状态 → 客服卡片的三档退款状态（1 退款中 / 2 已退款 / 3 退款失败） */
function mapAfterSaleStatus(status?: number): number | undefined {
  switch (status) {
    case 0: // 待审核：还没退款，对会员呈现为「退款中（审核中）」，不能显示已退款
    case 1: // 审核通过：等待发起渠道退款
    case 3: // 退款中
      return 1
    case 4: // 退款成功
      return 2
    case 5: // 退款失败
      return 3
    default: // 驳回(2)/关闭(6)：没有退款，回到订单状态口径
      return undefined
  }
}

const chatRefundStatus = computed(() => {
  const mapped = mapAfterSaleStatus(latestAfterSale.value?.status)
  if (mapped !== undefined) return mapped
  // 订单本身确实是「已退款」才兜底成已退款
  return vipOrder.value?.orderStatus === 7 ? 2 : undefined
})

/** 客服卡片上更精确的售后文案：审核中/待退款这类状态三档表达不了 */
const chatRefundStatusText = computed(() => {
  switch (latestAfterSale.value?.status) {
    case 0:
      return '售后审核中'
    case 1:
      return '待退款'
    case 4:
      return '已退款'
    case 5:
      return '退款失败'
    default:
      return ''
  }
})

const openCustomerService = () => {
  if (!vipOrder.value) return
  customerServiceVisible.value = true
}

// ================== 打赏申诉 ===================
const rewardAppealVisible = ref(false)
const rewardAppealLoading = ref(false)

/**
 * 只有打赏订单、已支付成功、且通过冷静期/频次校验时才展示申诉入口。
 * VipOrderDTO 没有 refundStatus 字段（仅列表接口下发），所以这里用支付状态与订单状态判断，
 * 已发起过申诉的订单由 checkRewardAppeal 里的本机记录挡住。
 */
const showRewardAppeal = computed(() => {
  const order = vipOrder.value
  if (!order || order.orderType !== 'CONTENT_REWARD') return false
  if (!([3, 8].includes(order.orderStatus) && order.paymentStatus === 2)) return false
  return checkRewardAppeal({ createTime: order.createTime, orderNo: order.orderNo }).allowed
})

/** 弹层复用的是订单列表那套 RefundApplyPopup，字段按它的入参形态兜一层 */
const rewardAppealOrder = computed(() => {
  const order = vipOrder.value
  if (!order) return null
  return {
    ...order,
    amountPaid: order.amountPaid || order.amountPayable || order.amountTotal,
    items: order.orderItemDTO ? [order.orderItemDTO] : [],
  } as any
})

const handleRewardAppealSubmit = async (payload: {
  refundReason: string
  refundRemark?: string
  reasonCode?: string
  minorFlag?: number
  guardianName?: string
  guardianRelation?: string
  guardianContact?: string
  evidenceUrls?: string
}) => {
  if (!vipOrder.value) return
  rewardAppealLoading.value = true
  try {
    const res = await applyRefund(vipOrder.value.id, vipOrder.value.orderNo, payload)
    if (!isOk(res)) {
      showToast(res?.message || '申诉提交失败')
      return
    }
    markAppealed(vipOrder.value.orderNo)
    showToast('申诉已提交，平台将在 1-3 个工作日内审核')
    rewardAppealVisible.value = false
  } catch (e: any) {
    showToast(e?.message || '提交失败，请稍后重试')
  } finally {
    rewardAppealLoading.value = false
  }
}

// ================== 前端展示态 ===================
const displayStatus = computed<DisplayStatus>(() => {
  if (!vipOrder.value) return 'WAIT_PAY'

  const { orderStatus, paymentStatus } = vipOrder.value

  if (orderStatus === 3 || orderStatus === 8) return 'SUCCESS'
  if (orderStatus === 4 || orderStatus === 7) return 'FAILED'
  if (orderStatus === 5 || orderStatus === 6) return 'CLOSED'

  // orderStatus=2（PAYING）是「已发起支付、还没收到结果」的常态，
  // 之前这里没判，导致支付中的订单落到下面兜底、顶部显示「订单状态异常」
  if (orderStatus === 2) return 'PAYING'

  if (
      paymentStatus === 10 ||
      paymentStatus === 11 ||
      paymentStatus === 20
  ) {
    return 'PAYING'
  }

  return 'WAIT_PAY'
})

// ================== 支付按钮 ===================
// 支付中同样可以继续支付：支付状态机允许 EXTERNAL_PAYING / 未支付重试，
// 挡掉按钮的话，用户中途关掉收银台就只能等订单过期
const showPay = computed(() =>
    displayStatus.value === 'WAIT_PAY' || displayStatus.value === 'PAYING'
)

/**
 * 商品图：优先用明细快照 skuImgUrl；历史订单的明细图被旧逻辑写成空串，
 * 回落到主单 orderImgUrl（下单时确实存了 SPU/SKU 封面）；
 * 两者都空才由 OrderProductCard 回落到 goods_default 默认图。
 */
const productImgUrl = computed(
    () => vipOrder.value?.orderItemDTO?.skuImgUrl || vipOrder.value?.orderImgUrl || '',
)

// ================== 发票 ===================
/** 已存在的发票（已开票时直接给下载入口，不再走申请流程） */
const invoiceRecord = ref<InvoiceRecord | null>(null)
const invoiceVisible = ref(false)

/**
 * 只有"已支付成功、且没有退款/售后"的订单才允许开票：
 * 待支付开票没有实付金额；已退款开票等于给自己制造一张必然要红冲的票。
 */
const showInvoiceEntry = computed(() => {
  if (!vipOrder.value) return false
  // chatRefundStatus 是售后状态码（undefined 表示没有售后），这里只在"无售后"时开票
  return displayStatus.value === 'SUCCESS' && chatRefundStatus.value === undefined
})

const INVOICE_TEXT: Record<number, string> = {0: '查看开票进度', 1: '查看发票'}
const invoiceActionText = computed(() => {
  const status = invoiceRecord.value?.status
  if (status == null) return '申请开票'
  return INVOICE_TEXT[status] || '查看开票进度'
})

/** 查询该订单的发票状态（进页面查一次，开票成功后再刷新） */
async function loadInvoice() {
  const orderId = vipOrder.value?.id
  if (!orderId || displayStatus.value !== 'SUCCESS') return
  try {
    const res = await useInvoiceByOrder(orderId)
    invoiceRecord.value = res?.data ?? null
  } catch (e) {
    // 发票查询失败不影响订单页其余功能，用户仍可点"申请开票"由后端兜底
    invoiceRecord.value = null
  }
}

// ================== 倒计时 ===================
const remainingSeconds = ref(0)
const countdownText = ref('')
let timer: number | undefined

function initCountdown() {
  if (!vipOrder.value) return

  //非待支付状态，不显示倒计时
  if (displayStatus.value !== 'WAIT_PAY') {
    countdownText.value = ''
    remainingSeconds.value = 0
    return
  }

  if (!vipOrder.value.expireTime) return

  const expireTimestamp = new Date(vipOrder.value.expireTime).getTime()
  const now = Date.now()
  remainingSeconds.value = Math.max(
      Math.floor((expireTimestamp - now) / 1000),
      0
  )

  updateCountdown()

  if (remainingSeconds.value > 0) {
    timer = window.setInterval(() => {
      remainingSeconds.value--
      updateCountdown()

      if (remainingSeconds.value <= 0 && timer) {
        clearInterval(timer)
      }
    }, 1000)
  }
}

function updateCountdown() {
  if (displayStatus.value !== 'WAIT_PAY') {
    countdownText.value = ''
    return
  }

  if (remainingSeconds.value <= 0) {
    countdownText.value = '已过期'
    return
  }

  const minutes = Math.floor(remainingSeconds.value / 60)
  const seconds = remainingSeconds.value % 60
  countdownText.value = `${minutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}`
}

// ================== 生命周期 ===================
/**
 * 按当前路由参数拉取订单详情。
 *
 * 抽出来给 onMounted 和 query 监听共用：同一个详情路由换不同订单号时（余额流水、客服会话里
 * 互相跳订单）Vue 会复用组件实例，onMounted 不会再执行，页面就会一直显示上一单。
 */
const loadOrder = async () => {
  const orderId = route.query.orderId as string
  const orderNo = route.query.orderNo as string

  if (!orderId || !orderNo) {
    showToast('订单参数缺失')
    await router.replace('/orderCenter/orders')
    return
  }

  const res = await findVipOrderDetail(orderId, orderNo)

  if (!isOk(res) || !res.data) {
    showToast(res?.message || '获取订单失败')
    await router.replace('/orderCenter/orders')
    return
  }

  vipOrder.value = res.data
  initCountdown()
  loadLatestAfterSale(orderNo)
  // 发票与售后都只有已支付订单才有意义，放在主单拿到之后再查，避免无谓请求
  void loadInvoice()
}

/**
 * 拉取订单最新售后单，供客服卡片与申诉入口判断真实退款状态。
 * 打赏申诉只生成待审核工单、不会立刻产生退款记录，所以必须查售后单而不是退款记录。
 */
const loadLatestAfterSale = async (orderNo: string) => {
  latestAfterSale.value = null
  try {
    const res = await useFindLatestAfterSale(orderNo)
    if (isOk(res)) {
      latestAfterSale.value = res.data || null
    }
  } catch (e) {
    // 查询失败不影响主流程，卡片退回订单状态口径
    latestAfterSale.value = null
  }
}

onMounted(() => {
  if (timer) clearInterval(timer)
  loadOrder()
})

// 订单号变化（同组件复用）时重新拉取，否则会停留在上一笔订单的数据上
watch(
    () => [route.query.orderId, route.query.orderNo],
    (current, previous) => {
      if (!current[0] || !current[1]) return
      if (previous && current[0] === previous[0] && current[1] === previous[1]) return
      if (timer) clearInterval(timer)
      loadOrder()
    }
)

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

// ================== 操作 ===================
const handlePay = (order: VipOrderDTO) => {
  router.push({
    path: '/vipOrder/confirm',
    query: {
      orderId: order.id,
      orderNo: order.orderNo,
    },
  })
}

const handleCancel = async (order: VipOrderDTO) => {
  if (!vipOrder.value) return
  try {
    await showConfirmDialog({
      title: '取消订单',
      message: '取消后本单占用的优惠将释放，确定取消吗？',
      confirmButtonText: '确定取消',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  const res = await closeOrderBy(order.id, order.orderNo)
  if (!isOk(res) || res.data === false) {
    showToast(res?.message || '取消失败，请稍后重试')
    return
  }
  if (timer) {
    clearInterval(timer)
    timer = undefined
  }
  vipOrder.value.orderStatus = 5
  vipOrder.value.paymentStatus = 4
  countdownText.value = ''
  showToast('订单已取消')
}
</script>

<style scoped lang="scss">
// 统一页面底板与栅格：卡片自己不再写 margin，水平留白只在滚动容器上做一次，
// 否则 12px 容器 padding 叠 12px 卡片 margin 会变成 24px 的"宽边框"，看着很空
.order-detail-container {
  min-height: 100vh;
  background: $page-bg;
  display: flex;
  flex-direction: column;

  .scroll-content {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px calc(88px + env(safe-area-inset-bottom));
  }

  /* 打赏申诉：无边框、小字，弱化但不隐藏 */
  .reward-appeal {
    margin: -4px 2px 8px;
    padding: 0 2px;

    &__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    &__title {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      color: $ink-500;
    }

    &__link {
      font-size: 12px;
      color: $ink-500;
      text-decoration: underline;
      text-underline-offset: 2px;

      &:active {
        color: $brand-600;
      }
    }

    &__note {
      margin: 6px 0 0;
      font-size: 11px;
      line-height: 1.6;
      color: $ink-300;
    }
  }

  /* 发票入口：与订单信息卡同色系，弱化成一个可点的行 */
  .invoice-entry {
    margin: 10px 2px 0;
    padding: 12px 14px;
    border-radius: 12px;
    background: #fff;

    &__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    &__title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: $ink-700;
    }

    &__action {
      font-size: 12.5px;
      color: $brand-600;

      &:active {
        opacity: 0.7;
      }
    }

    &__note {
      margin: 6px 0 0;
      font-size: 11px;
      line-height: 1.6;
      color: $ink-300;
    }
  }
}
</style>
