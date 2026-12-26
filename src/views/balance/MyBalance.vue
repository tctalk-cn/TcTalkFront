<template>
  <div class="my-balance">
    <HeaderTop go-back="true" head-title="我的余额" go-back-fallback="/member"/>

    <!-- 余额卡 -->
    <section class="balance-hero">
      <span class="balance-hero__glow"/>
      <p class="balance-hero__label">账户余额（元）</p>
      <p class="balance-hero__value">
        <span>¥</span>{{ money(summary.balance) }}
      </p>
      <p class="balance-hero__hint">
        累计充值 ¥{{ money(summary.totalRecharge) }} · 余额支出 ¥{{ money(summary.totalConsume) }}
      </p>
      <div class="balance-hero__actions">
        <button type="button" class="is-primary" @click="openRecharge">立即充值</button>
        <button type="button" @click="router.push('/orderCenter/orders')">我的订单</button>
      </div>
    </section>

    <!-- 交易概览 -->
    <section class="stat-card">
      <div class="stat-card__head">
        <h3>交易概览</h3>
        <span>{{ hasStatData ? '含余额与第三方渠道实付，充值不计入消费' : '暂无统计数据' }}</span>
      </div>
      <div class="stat-grid">
        <div class="stat-item">
          <b>¥{{ money(stats.totalPaymentAmount) }}</b>
          <span>累计消费</span>
        </div>
        <div class="stat-item">
          <b>{{ stats.orderCount }}</b>
          <span>订单数</span>
        </div>
        <div class="stat-item">
          <b>{{ stats.pendingPaymentCount }}</b>
          <span>待支付</span>
        </div>
        <div class="stat-item">
          <b>¥{{ money(stats.totalRefundAmount) }}</b>
          <span>累计退款</span>
        </div>
      </div>
    </section>

    <!-- 余额流水 -->
    <section class="flow-card">
      <div class="flow-card__head">
        <h3>余额流水</h3>
        <span>共 {{ flows.length }} 条</span>
      </div>
      <van-list
        v-if="flows.length"
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :immediate-check="false"
        @load="loadMore"
      >
        <div class="flow-list">
          <div
            v-for="flow in flows"
            :key="flow.id"
            class="flow-item"
            :class="{ 'is-link': !!flow.bizNo }"
            @click="openFlowOrder(flow)"
          >
            <span class="flow-item__icon" :class="flow.direction === 1 ? 'is-in' : 'is-out'">
              <van-icon :name="flow.direction === 1 ? 'plus' : 'minus'" size="11"/>
            </span>
            <div class="flow-item__main">
              <p class="flow-item__title">{{ flow.title }}</p>
              <p class="flow-item__time">
                {{ flow.createTime }}<template v-if="flow.remark"> · {{ flow.remark }}</template>
              </p>
            </div>
            <div class="flow-item__right">
              <p class="flow-item__amount" :class="flow.direction === 1 ? 'is-in' : 'is-out'">
                {{ flow.direction === 1 ? '+' : '-' }}{{ money(flow.amount) }}
              </p>
              <p class="flow-item__balance">余额 {{ money(flow.balanceAfter) }}</p>
            </div>
            <!-- 有业务单号才显示箭头：点进去看这笔钱对应的订单详情 -->
            <van-icon v-if="flow.bizNo" name="arrow" class="flow-item__arrow"/>
          </div>
        </div>
      </van-list>
      <van-empty v-if="!loading && !flows.length" image="search" description="暂无余额流水">
        <p class="flow-card__empty-tip">充值、消费、退款记录会在这里按时间展示</p>
      </van-empty>
    </section>

    <!-- 常见问题 -->
    <section class="faq-card">
      <h3>常见问题</h3>
      <div class="faq-item">
        <p class="faq-item__q">余额可以用来做什么？</p>
        <p class="faq-item__a">余额可用于购买会员套餐、付费专辑与商城商品，也可用于部分活动的差价抵扣。</p>
      </div>
      <div class="faq-item">
        <p class="faq-item__q">如何充值？</p>
        <p class="faq-item__a">点击余额卡上的「立即充值」，选择金额与支付方式即可完成充值，单次充值 0.01 ~ 50000 元。</p>
      </div>
      <div class="faq-item">
        <p class="faq-item__q">余额可以提现吗？</p>
        <p class="faq-item__a">余额仅限平台内消费，不支持提现或转让；退款会按原支付渠道退回。</p>
      </div>
    </section>

    <!-- 充值弹层 -->
    <van-popup v-model:show="showRecharge" position="bottom" round :style="{padding: '0.9rem'}">
      <div class="recharge">
        <div class="recharge__head">
          <h3>余额充值</h3>
          <van-icon name="cross" size="16" @click="showRecharge = false"/>
        </div>
        <p class="recharge__label">充值金额</p>
        <div class="recharge__amounts">
          <button
            v-for="item in amountOptions"
            :key="item"
            type="button"
            :class="{active: amount === item}"
            @click="amount = item"
          >
            ¥{{ item }}
          </button>
        </div>
        <van-field
          v-model="customAmount"
          type="number"
          label="自定义"
          placeholder="请输入充值金额（元）"
          input-align="right"
          @update:model-value="onCustomInput"
        />
        <p class="recharge__label">支付方式</p>
        <div class="recharge__channels">
          <button
            v-for="item in channels"
            :key="item.value"
            type="button"
            :class="{active: channel === item.value}"
            @click="channel = item.value"
          >
            <van-icon :name="item.icon" size="14"/>
            {{ item.label }}
          </button>
        </div>
        <van-button
          type="primary"
          block
          round
          :loading="paying"
          loading-text="支付中..."
          @click="onRecharge"
        >
          确认支付 ¥{{ money(amount) }}
        </van-button>
        <p class="recharge__tip">充值后余额实时到账，可用于购买会员套餐与付费内容。</p>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from 'vue'
import {storeToRefs} from 'pinia'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useProfileStore} from '@/stores/member_store.ts'
import {useQueryTransactionStatistics} from '@/api/member/member_api.ts'
import {
  useMemberBalanceFlow,
  useMemberBalanceSummary,
} from '@/api/member/asset_api.ts'
import {useCreateTopupOrder, useLookupOrderByBizNo} from '@/api/order/order_api.ts'
import {usePayStore} from '@/stores/pay_store.ts'
import {openCashier, watchPaymentReturn} from '@/utils/pay.ts'
import {isOk} from '@/utils/result.ts'
import type {MemberBalanceFlow, MemberBalanceSummary} from '@/models/member_asset.ts'

const PAGE_SIZE = 20

const router = useRouter()
const route = useRoute()
const profileStore = useProfileStore()
const {memberStatisticsInfo} = storeToRefs(profileStore)
const {generateRequestId, createAndPay} = usePayStore()

const summary = reactive<MemberBalanceSummary>({
  balance: 0,
  frozenAmount: 0,
  totalRecharge: 0,
  totalConsume: 0,
})
const hasStatData = ref(false)

const stats = reactive({
  totalPaymentAmount: '0.00',
  orderCount: 0,
  pendingPaymentCount: 0,
  totalRefundAmount: '0.00',
})

const flows = ref<MemberBalanceFlow[]>([])
const loading = ref(false)
const finished = ref(false)
const cursor = ref<string | number>(0)
/** 正在反查订单的流水 id：防止连点同一个流水发多次请求 */
const openingFlowId = ref<string | number | null>(null)

const showRecharge = ref(false)
const paying = ref(false)
const amount = ref(100)
const customAmount = ref('')
// 支付渠道 code 与 talk-order PaymentMethodEnums 对齐（大写）。
// 目前只开放支付宝：微信真实支付 handler 尚未实现，放出入口会点到不支持渠道。
const channel = ref('ALIPAY')
const amountOptions = [50, 100, 200, 500]
const channels = [
  {value: 'ALIPAY', label: '支付宝', icon: 'alipay'},
]

const money = (value?: string | number | null) => {
  const num = Number(value ?? 0)
  return isNaN(num) ? '0.00' : num.toFixed(2)
}

const fetchSummary = async () => {
  try {
    const res = await useMemberBalanceSummary()
    if (res.data) {
      summary.balance = Number(res.data.balance) || 0
      summary.frozenAmount = Number(res.data.frozenAmount) || 0
      summary.totalRecharge = Number(res.data.totalRecharge) || 0
      summary.totalConsume = Number(res.data.totalConsume) || 0
    }
  } catch (e) {
    showToast('余额信息加载失败，请稍后重试')
  }
}

const fetchStats = async () => {
  try {
    const {data} = await useQueryTransactionStatistics()
    if (data) {
      stats.totalPaymentAmount = data.totalPaymentAmount ?? data.consumeAmount ?? '0.00'
      stats.orderCount = Number(data.orderCount) || 0
      stats.pendingPaymentCount = Number(data.pendingPaymentCount) || 0
      stats.totalRefundAmount = data.totalRefundAmount ?? '0.00'
      hasStatData.value = true
      return
    }
  } catch (e) {
    // 接口不可用时回落到会员统计信息
  }
  const fallback = memberStatisticsInfo.value
  if (fallback) {
    stats.totalPaymentAmount = String(fallback.consumeAmount ?? 0)
    stats.orderCount = Number(fallback.orderCount) || 0
  }
}

/** van-list 触发 @load 前会先把 v-model 的 loading 置 true，不能用它当并发锁，
 * 否则守卫 return 后 loading 永远回不到 false，底部一直卡在「加载中」 */
let requesting = false

const loadMore = async () => {
  if (requesting) return
  requesting = true
  loading.value = true
  try {
    const res = await useMemberBalanceFlow(cursor.value, PAGE_SIZE)
    const list = res.data?.list || []
    flows.value = cursor.value === 0 ? list : [...flows.value, ...list]
    if (list.length < PAGE_SIZE) {
      finished.value = true
    } else {
      cursor.value = list[list.length - 1].id
    }
  } catch (e) {
    finished.value = true
  } finally {
    requesting = false
    loading.value = false
  }
}

/**
 * 点击流水 → 对应订单详情。
 *
 * 流水表只存 biz_no：充值到账是订单号（TCO_），消费/退款是支付流水号（TCP_），
 * 详情页路由要 orderId，所以先让后端按业务单号换出订单标识。
 * 历史充值单（RC 开头的旧数据）在订单域没有对应订单，提示"无关联订单"而不是跳到空白页。
 */
const openFlowOrder = async (flow: MemberBalanceFlow) => {
  const bizNo = (flow.bizNo || '').trim()
  if (!bizNo || openingFlowId.value !== null) return
  openingFlowId.value = flow.id
  try {
    const res = await useLookupOrderByBizNo(bizNo)
    const target = res.data
    if (target?.orderId && target?.orderNo) {
      router.push({
        path: '/orderCenter/orderDetail',
        query: {orderId: String(target.orderId), orderNo: target.orderNo},
      })
      return
    }
    showToast('该笔流水没有关联的订单')
  } catch (e) {
    showToast('订单信息查询失败，请稍后重试')
  } finally {
    openingFlowId.value = null
  }
}

const reloadFlows = () => {  flows.value = []
  cursor.value = 0
  finished.value = false
  loading.value = false
  loadMore()
}

const openRecharge = () => {
  customAmount.value = ''
  amount.value = 100
  channel.value = 'ALIPAY'
  showRecharge.value = true
}

const onCustomInput = (value: string) => {
  customAmount.value = value
  const num = Number(value)
  if (value && !isNaN(num) && num > 0) {
    amount.value = Math.round(num * 100) / 100
  }
}

/**
 * 余额充值：下单 → 生成支付请求 → 创建支付单 → 打开收银台 → 回跳补查结果。
 *
 * 充值不再直接加余额：先由 talk-order 生成一笔 TOPUP 交易订单，支付成功后由
 * talk-user 消费支付事件到账（按订单号幂等）。本页只负责发起支付与回跳后刷新余额。
 */
const onRecharge = async () => {
  const value = Number(amount.value)
  if (!value || value <= 0) {
    showToast('请输入正确的充值金额')
    return
  }
  if (value < 0.01 || value > 50000) {
    showToast('单次充值金额需在 0.01 ~ 50000 元之间')
    return
  }
  paying.value = true
  try {
    // 1. 充值下单（金额以服务端为准）
    const orderRes = await useCreateTopupOrder(value)
    if (!isOk(orderRes) || !orderRes.data) {
      showToast(orderRes?.message || '充值下单失败，请稍后重试')
      return
    }
    const order = orderRes.data

    // 2. 生成支付请求ID（同会员同订单复用未完成请求，防重复建单）
    const reqRes = await generateRequestId({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: channel.value,
      bizType: 'RECHARGE',
    })
    if (!isOk(reqRes) || !reqRes.data) {
      showToast(reqRes?.message || '生成支付请求失败')
      return
    }

    // 3. 创建支付单并支付
    const payRes = await createAndPay({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: channel.value,
      requestId: String(reqRes.data),
      clientType: 'H5',
      bizType: 'RECHARGE',
    })
    if (!isOk(payRes) || !payRes.data) {
      showToast(payRes?.message || '创建支付单失败')
      return
    }

    showRecharge.value = false
    const pay = payRes.data

    if (pay.internalPaySuccess) {
      // 内部渠道（如余额/模拟）即时成功：直接刷新余额
      showToast(`充值成功，到账 ¥${money(value)}`)
      await fetchSummary()
      reloadFlows()
      return
    }
    if (!pay.payUrl) {
      showToast('未获取到支付信息，请稍后重试')
      return
    }

    // 4. 打开收银台（支付宝沙箱跳转地址）
    if (!openCashier(pay.payUrl, window.location.href)) {
      showToast('支付页面未能自动打开，请检查浏览器设置')
      return
    }
    showToast('支付页面已打开，完成支付后回到本页即可')

    // 5. 用户从收银台回到本页后补查支付结果，成功则刷新余额与流水
    watchPaymentReturn(String(pay.paymentRecordId || ''), async () => {
      showToast('充值成功，余额已到账')
      await fetchSummary()
      reloadFlows()
    })
  } catch (e: any) {
    showToast(e?.message || '充值失败，请稍后重试')
  } finally {
    paying.value = false
  }
}

onMounted(async () => {
  await Promise.all([fetchSummary(), fetchStats()])
  reloadFlows()
  // 钱包页的「立即充值」带 ?recharge=1 过来，直接展开充值弹层，省去用户二次点击。
  // 这个参数是一次性指令：打开弹层后立刻从地址栏抹掉，否则用户刷新或从历史回退进来会一直被弹充值窗。
  if (String(route.query.recharge || '') === '1') {
    const rest = {...route.query}
    delete rest.recharge
    router.replace({path: route.path, query: rest})
    openRecharge()
  }
})
</script>

<style lang="scss" scoped>
/* 配色统一走全站令牌：主色只用 $brand-*，文字/分割线用 $ink-* / $line，
   收支语义色用 $success / $danger，不再保留这一页原来的蓝色渐变 */
.my-balance {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: $page-bg;
}

.balance-hero {
  position: relative;
  margin: 0.5rem 0.6rem 0;
  padding: 0.95rem 0.9rem 0.85rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  background: $brand-hero;
  box-shadow: 0 0.18rem 0.5rem rgba(120, 40, 20, 0.18);

  &__glow {
    position: absolute;
    top: -2.4rem;
    right: -2rem;
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.26) 0%, transparent 70%);
  }

  &__label {
    position: relative;
    margin: 0;
    font-size: 0.64rem;
    opacity: 0.85;
  }

  &__value {
    position: relative;
    margin: 0.2rem 0 0;
    font-size: 1.85rem;
    font-weight: 700;
    line-height: 1.2;

    span {
      margin-right: 0.1rem;
      font-size: 0.9rem;
      font-weight: 500;
      opacity: 0.9;
    }
  }

  &__hint {
    position: relative;
    margin: 0.3rem 0 0;
    font-size: 0.56rem;
    line-height: 1.5;
    opacity: 0.82;
  }

  &__actions {
    position: relative;
    display: flex;
    gap: 0.4rem;
    margin-top: 0.7rem;

    button {
      flex: 1;
      height: 1.7rem;
      border: 1px solid rgba(255, 255, 255, 0.55);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 0.64rem;

      &.is-primary {
        border-color: transparent;
        background: #fff;
        color: $brand-600;
        font-weight: 600;
      }

      &:active {
        opacity: 0.86;
      }
    }
  }
}

.stat-card,
.flow-card,
.faq-card {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0.7rem 0.5rem;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
}

.stat-card {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      color: $ink-800;
    }

    span {
      font-size: 0.52rem;
      color: $ink-400;
    }
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.3rem;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.4rem 0.1rem;
  border-radius: 0.5rem;
  background: $surface-sunken;

  b {
    font-size: 0.72rem;
    color: $ink-900;
  }

  span {
    font-size: 0.52rem;
    color: $ink-400;
  }
}

.flow-card {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 0.2rem;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      color: $ink-800;
    }

    span {
      font-size: 0.52rem;
      color: $ink-400;
    }
  }

  &__empty-tip {
    margin: 0.2rem 0 0.4rem;
    color: $ink-400;
    font-size: 0.56rem;
  }

  :deep(.van-empty) {
    padding: 0.6rem 0;
  }

  :deep(.van-empty__image) {
    width: 3.2rem;
    height: 3.2rem;
  }

  :deep(.van-list__finished-text) {
    font-size: 0.56rem;
    color: $ink-300;
  }
}

.flow-list {
  padding-top: 0.1rem;
}

.flow-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.1rem;
  border-bottom: 1px solid $line;

  &:last-child {
    border-bottom: none;
  }

  &__icon {
    flex: none;
    width: 1.3rem;
    height: 1.3rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;

    &.is-in {
      background: rgba(18, 183, 106, 0.12);
      color: $success;
    }

    &.is-out {
      background: rgba(240, 68, 56, 0.1);
      color: $danger;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.7rem;
    color: $ink-800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__time {
    margin: 0.12rem 0 0;
    font-size: 0.54rem;
    color: $ink-400;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__right {
    flex: none;
    text-align: right;
  }

  &__amount {
    margin: 0;
    font-size: 0.8rem;
    font-weight: 700;

    &.is-in {
      color: $success;
    }

    &.is-out {
      color: $danger;
    }
  }

  &__balance {
    margin: 0.1rem 0 0;
    font-size: 0.5rem;
    color: $ink-400;
  }

  // 可跳订单的流水：给可点击的视觉暗示，点击时再加一层按下反馈
  &.is-link {
    cursor: pointer;

    &:active {
      background: rgba(0, 0, 0, 0.02);
    }
  }

  &__arrow {
    flex: none;
    margin-left: 0.2rem;
    font-size: 0.6rem;
    color: $ink-300;
  }
}

.faq-card {
  padding-bottom: 0.6rem;

  h3 {
    margin: 0 0 0.4rem;
    font-size: 0.76rem;
    color: $ink-800;
  }
}

.faq-item {
  padding: 0.35rem 0;
  border-bottom: 1px solid $line;

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  &__q {
    margin: 0;
    font-size: 0.66rem;
    color: $ink-800;
    font-weight: 600;
  }

  &__a {
    margin: 0.15rem 0 0;
    font-size: 0.56rem;
    line-height: 1.6;
    color: $ink-500;
  }
}

.recharge {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.82rem;
      color: $ink-900;
    }

    .van-icon {
      color: $ink-400;
    }
  }

  &__label {
    margin: 0.4rem 0 0.35rem;
    font-size: 0.6rem;
    color: $ink-500;
  }

  &__amounts,
  &__channels {
    display: grid;
    gap: 0.4rem;
  }

  &__amounts {
    grid-template-columns: repeat(4, 1fr);

    button {
      height: 1.9rem;
      border: 1px solid $line-strong;
      border-radius: 0.45rem;
      background: $surface;
      color: $ink-700;
      font-size: 0.72rem;
      font-weight: 600;

      &.active {
        border-color: $brand-500;
        background: $brand-50;
        color: $brand-600;
      }
    }
  }

  &__channels {
    grid-template-columns: repeat(2, 1fr);

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;
      height: 1.8rem;
      border: 1px solid $line-strong;
      border-radius: 0.45rem;
      background: $surface;
      color: $ink-700;
      font-size: 0.64rem;

      &.active {
        border-color: $brand-500;
        background: $brand-50;
        color: $brand-600;
      }
    }
  }

  :deep(.van-field) {
    padding: 0.35rem 0;
    background: transparent;
  }

  :deep(.van-field__label) {
    color: $ink-700;
  }

  :deep(.van-button) {
    margin-top: 0.7rem;
    height: 2.1rem;
  }

  &__tip {
    margin: 0.4rem 0 0;
    font-size: 0.52rem;
    color: $ink-400;
    line-height: 1.6;
  }
}
</style>