<template>
  <div class="subs-page">
    <HeaderTop head-title="我的订阅" go-back="true" go-back-fallback="/member"/>

    <!-- 首次加载骨架，避免一进来先闪"暂无订阅"再跳出数据 -->
    <div v-if="loading && !list.length" class="subs-skeleton">
      <van-skeleton v-for="i in 2" :key="i" title :row="3" class="subs-skeleton__item"/>
    </div>

    <template v-else>
      <div v-if="!list.length" class="subs-empty">
        <van-empty description="你还没有订阅过会员"/>
        <van-button round type="primary" class="subs-empty__btn" @click="router.push('/home/member')">
          去看看会员权益
        </van-button>
      </div>

      <section v-for="item in list" :key="String(item.subscriptionId)" class="card">
        <div class="card__head">
          <div class="card__title">
            <span class="card__name">{{ item.planName || '会员订阅' }}</span>
            <span v-if="item.categoryCode" class="card__badge">{{ item.categoryCode }}</span>
          </div>
          <span class="card__state" :class="`card__state--${stateOf(item).tone}`">{{ stateOf(item).text }}</span>
        </div>

        <div class="card__row">
          <span class="card__label">有效期</span>
          <span class="card__value">{{ formatDate(item.startTime) }} 至 {{ formatDate(item.endTime) }}</span>
        </div>
        <div class="card__row">
          <span class="card__label">剩余</span>
          <span class="card__value">{{ item.vip ? `${item.remainDays || 0} 天` : '已结束' }}</span>
        </div>
        <div class="card__row">
          <span class="card__label">订单号</span>
          <span class="card__value">{{ item.orderId ? `#${item.orderId}` : '—' }}</span>
        </div>

        <!-- 自动续费只对"生效中且套餐可续"的订阅开放开关 -->
        <div v-if="canToggleRenew(item)" class="card__row card__row--switch">
          <div class="card__switch-text">
            <span class="card__label">自动续费</span>
            <span class="card__hint">{{ renewHint(item) }}</span>
          </div>
          <van-switch
              class="card__switch"
              size="20px"
              active-color="#ee5b3f"
              :model-value="!!item.autoRenew"
              :loading="switchingId === String(item.subscriptionId)"
              @update:model-value="(v: boolean) => onToggleRenew(item, v)"
          />
        </div>
        <div v-else-if="item.autoRenew" class="card__row">
          <span class="card__label">自动续费</span>
          <span class="card__value">已开启（该订阅已结束，不再扣费）</span>
        </div>

        <div class="card__actions">
          <van-button
              v-if="item.orderId"
              size="small"
              round
              plain
              class="card__btn"
              @click="goOrder(item)"
          >查看订单</van-button>
          <van-button
              v-if="canInvoice(item)"
              size="small"
              round
              plain
              class="card__btn"
              @click="openInvoice(item)"
          >{{ invoiceDone[String(item.subscriptionId || item.orderId)] ? '查看发票' : '申请开票' }}</van-button>
          <van-button
              v-if="canRefund(item)"
              size="small"
              round
              class="card__btn card__btn--primary"
              @click="openRefund(item)"
          >申请退款</van-button>
        </div>
      </section>

      <p class="subs-tip">
        关闭自动续费只影响下一周期是否扣款，当前已付周期的会员权益可继续使用到期。自动续费扣款前 3 天会发送站内信提醒；
        扣款优先使用账户余额，余额不足时不会产生欠费，也不会跨渠道强行扣款。
      </p>
    </template>

    <!-- 开票弹层：与订单详情共用同一个组件，避免两处规则分叉 -->
    <InvoiceApplyPopup
        v-model:show="invoiceVisible"
        :order-id="invoiceOrderId"
        :order-name="invoiceOrderName"
        :amount="invoiceAmount"
        @submitted="onInvoiceSubmitted"
    />
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useMySubscriptions, useSetAutoRenew} from '@/api/member/member_api.ts'
import {useInvoiceByOrder} from '@/api/order/invoice_api.ts'
import InvoiceApplyPopup from '@/views/order/components/InvoiceApplyPopup.vue'
import type {MemberVipCurrent} from '@/models/member_vip.ts'
import {trackPayFunnel} from '@/utils/pay_funnel.ts'

const router = useRouter()

const list = ref<MemberVipCurrent[]>([])
const loading = ref(false)

/** 订阅状态文案与色调：后端 validStatus 0未激活 1有效 2已取消 3已过期 4冻结 */
const STATE_MAP: Record<number, { text: string; tone: string }> = {
  0: {text: '待生效', tone: 'muted'},
  1: {text: '生效中', tone: 'ok'},
  2: {text: '已取消', tone: 'muted'},
  3: {text: '已过期', tone: 'muted'},
  4: {text: '已冻结', tone: 'warn'},
}

/**
 * 状态展示口径：以后端 vip 字段（是否仍在生效）优先。
 * 只按 validStatus 判断会出现"状态=有效但已过到期时间"的历史脏数据被显示成"生效中"，
 * 用户会以为权益还在，这类歧义必须在展示层消掉。
 */
function stateOf(item: MemberVipCurrent) {
  if (item.vip) return {text: '生效中', tone: 'ok'}
  const mapped = item.validStatus != null ? STATE_MAP[item.validStatus] : undefined
  return mapped || {text: '已结束', tone: 'muted'}
}

/** 时间字段后端可能给 ISO 字符串或时间戳，统一格式化成 yyyy-MM-dd */
function formatDate(value?: string | number | null) {
  if (value == null || value === '') return '—'
  const date = new Date(typeof value === 'number' ? value : String(value).replace(/-/g, '/'))
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 只有仍在生效的订阅才允许开/关续费，历史记录上的开关点了也没意义 */
function canToggleRenew(item: MemberVipCurrent) {
  return !!item.vip && item.subscriptionId != null
}

/** 续费说明：写清"扣多少、从哪扣"，这是自动续费告知的最低要求 */
function renewHint(item: MemberVipCurrent) {
  const price = item.renewPrice != null ? `¥${item.renewPrice}` : '按现价'
  const channel = item.renewChannel === 'manual' ? '账户余额' : '余额优先，不足不扣款'
  return item.autoRenew
      ? `将于 ${formatDate(item.nextRenewTime || item.endTime)} 扣 ${price}（${channel}）`
      : `开启后每期扣 ${price}（${channel}）`
}

/** 只有生效中且有订单的订阅才谈得上开票 */
function canInvoice(item: MemberVipCurrent) {
  return !!item.vip && item.orderId != null
}

/** 虚拟权益支持冷静期内退款：生效中 + 有订单即可发起，具体规则由售后侧校验 */
function canRefund(item: MemberVipCurrent) {
  return !!item.vip && item.orderId != null
}

async function load() {
  loading.value = true
  try {
    const res = await useMySubscriptions(100)
    list.value = (res?.data || []) as MemberVipCurrent[]
  } catch (e: any) {
    showToast(e?.message || '订阅记录加载失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

const switchingId = ref('')

/**
 * 开关自动续费。
 * 交互取舍：先请求、成功后再改列表里的值（受控开关），失败时开关自动回弹，
 * 不会出现"界面显示已关闭、服务端其实还在扣款"的最坏情况。
 */
async function onToggleRenew(item: MemberVipCurrent, enabled: boolean) {
  if (item.subscriptionId == null || switchingId.value) return
  const id = String(item.subscriptionId)
  switchingId.value = id
  try {
    const res = await useSetAutoRenew(item.subscriptionId, enabled)
    if (res?.code !== 200) {
      showToast(res?.message || '操作失败，请稍后重试')
      return
    }
    item.autoRenew = enabled
    item.nextRenewTime = enabled ? (item.endTime ?? null) : null
    showToast(enabled ? '已开启自动续费' : '已关闭自动续费')
  } catch (e: any) {
    showToast(e?.message || '操作失败，请稍后重试')
  } finally {
    switchingId.value = ''
  }
}

function goOrder(item: MemberVipCurrent) {
  if (item.orderId == null) return
  router.push({path: '/orderCenter/orderDetail', query: {orderId: String(item.orderId)}})
}

/**
 * 退款入口：跳到订单详情发起售后。
 * 不在这里直接调退款接口 —— 退款要选原因、要展示可退金额、要走售后工单，属于订单域的流程。
 */
function openRefund(item: MemberVipCurrent) {
  trackPayFunnel('member_refund_click', {orderId: item.orderId, planId: item.planId})
  goOrder(item)
}

/* ---------------- 开票 ---------------- */
const invoiceVisible = ref(false)
/** 当前要开票的订单ID（弹层按订单走，一单一票） */
const invoiceOrderId = ref<number | string | null>(null)
/** 弹层顶部摘要用的套餐名与金额（只做展示，真实金额以后端订单为准） */
const invoiceOrderName = ref('')
const invoiceAmount = ref<string | number | null>(null)
/** 已经开过票的订阅，按钮文案变成"查看发票" */
const invoiceDone = ref<Record<string, boolean>>({})

/**
 * 打开开票弹层。
 * 先查一次发票：已开过票的订单直接展示状态与下载入口，不重复走申请流程（财务最怕一单多票）。
 */
async function openInvoice(item: MemberVipCurrent) {
  if (item.orderId == null) return
  invoiceOrderId.value = item.orderId
  // 摘要展示套餐名：用户在弹层里能确认"开的是哪一笔"
  invoiceOrderName.value = item.planName || ''
  const key = String(item.subscriptionId || item.orderId)
  try {
    const res = await useInvoiceByOrder(item.orderId)
    if (res?.data) {
      invoiceDone.value[key] = true
    }
  } catch (e) {
    // 查询失败不阻塞用户申请，最终以后端一单一票校验为准
  }
  invoiceVisible.value = true
}

function onInvoiceSubmitted() {
  const key = String(invoiceOrderId.value || '')
  if (key) invoiceDone.value[key] = true
  showToast('开票申请已提交，开具后会发送到你的邮箱')
}

onMounted(load)
</script>

<style lang="scss" scoped>
.subs-page {
  min-height: 100vh;
  background: #f2f3f5;
  padding: 0.24rem 0.3rem 1.2rem;
  box-sizing: border-box;
}

.subs-skeleton {
  padding-top: 0.2rem;

  &__item {
    background: #fff;
    border-radius: 0.3rem;
    padding: 0.4rem;
    margin-bottom: 0.3rem;
  }
}

.subs-empty {
  padding-top: 1.2rem;
  text-align: center;

  &__btn {
    margin-top: 0.4rem;
    min-width: 3.6rem;
  }
}

.card {
  background: #fff;
  border-radius: 0.3rem;
  padding: 0.44rem 0.4rem 0.36rem;
  margin-bottom: 0.3rem;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.28rem;
  }

  &__title {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  &__name {
    font-size: 15px;
    font-weight: 600;
    color: #1a1a1a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__badge {
    margin-left: 0.16rem;
    padding: 0 0.14rem;
    height: 0.36rem;
    line-height: 0.36rem;
    font-size: 10px;
    color: #b8791f;
    background: #fdf3e2;
    border-radius: 0.08rem;
  }

  &__state {
    flex: none;
    font-size: 12px;

    &--ok {
      color: #ee5b3f;
    }

    &--muted {
      color: #9aa1ad;
    }

    &--warn {
      color: #e6a23c;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.14rem 0;
    font-size: 12.5px;

    &--switch {
      border-top: 1px solid #f4f5f7;
      margin-top: 0.1rem;
      padding-top: 0.24rem;
    }
  }

  &__label {
    color: #8b929e;
    flex: none;
  }

  &__value {
    color: #333;
    text-align: right;
    max-width: 68%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__switch-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding-right: 0.24rem;
  }

  &__hint {
    margin-top: 0.1rem;
    font-size: 11px;
    line-height: 1.5;
    color: #a3aab6;
  }

  &__switch {
    flex: none;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.2rem;
    margin-top: 0.28rem;
  }

  &__btn {
    height: 0.64rem;
    padding: 0 0.32rem;
    font-size: 12px;

    &--primary {
      background: #ee5b3f;
      border-color: #ee5b3f;
      color: #fff;
    }
  }
}

.subs-tip {
  margin: 0.5rem 0.2rem 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: #a3aab6;
}
</style>
