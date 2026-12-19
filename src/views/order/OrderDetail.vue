<template>
  <div v-if="vipOrder" class="order-detail-container">
    <HeaderTop go-back="true" head-title="订单详情"/>

    <div class="scroll-content">

      <!-- 顶部状态 -->
      <OrderStatusHero
          :order-status="vipOrder.orderStatus"
          :payment-status="vipOrder.paymentStatus"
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

      <!-- 联系客服 -->
      <CustomerServiceEntry @click="openCustomerService"/>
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
        :pay-amount="vipOrder.amountPayable"
        :product-name="vipOrder.productName"
        :product-img-url="productImgUrl"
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
import OrderDetailActionBar from '@/views/order/components/OrderDetailActionBar.vue'
import CustomerServiceEntry from '@/views/order/components/CustomerServiceEntry.vue'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'

import { useOrderStore } from '@/stores/order_store'
import { VipOrderDTO } from '@/models/order'
import { isOk } from '@/utils/result'

// ================== 页面状态 ===================
type DisplayStatus =
    | 'WAIT_PAY'
    | 'PAYING'
    | 'SUCCESS'
    | 'FAILED'
    | 'CLOSED'

const route = useRoute()
const router = useRouter()
const { findVipOrderDetail, closeOrderBy } = useOrderStore()

const vipOrder: Ref<VipOrderDTO | null> = ref(null)

// ================== 客服会话 ===================
const customerServiceVisible = ref(false)

// 客服卡片上的退款状态：支付状态 2 表示已退款
const chatRefundStatus = computed(() => (vipOrder.value?.paymentStatus === 2 ? 2 : undefined))

const openCustomerService = () => {
  if (!vipOrder.value) return
  customerServiceVisible.value = true
}

// ================== 前端展示态 ===================
const displayStatus = computed<DisplayStatus>(() => {
  if (!vipOrder.value) return 'WAIT_PAY'

  const { orderStatus, paymentStatus } = vipOrder.value

  if (orderStatus === 3 || orderStatus === 8) return 'SUCCESS'
  if (orderStatus === 4 || orderStatus === 7) return 'FAILED'
  if (orderStatus === 5 || orderStatus === 6) return 'CLOSED'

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
const showPay = computed(() => displayStatus.value === 'WAIT_PAY')

/**
 * 商品图：优先用明细快照 skuImgUrl；历史订单的明细图被旧逻辑写成空串，
 * 回落到主单 orderImgUrl（下单时确实存了 SPU/SKU 封面）；
 * 两者都空才由 OrderProductCard 回落到 goods_default 默认图。
 */
const productImgUrl = computed(
    () => vipOrder.value?.orderItemDTO?.skuImgUrl || vipOrder.value?.orderImgUrl || '',
)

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
}
</style>
