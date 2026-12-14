<template>
  <div class="my-wallet">
    <HeaderTop go-back="true" head-title="我的钱包" go-back-url="/member"/>

    <!-- 资产总览：余额是现金账户、积分是虚拟账户，两块并排但各带单位，不做"加总" -->
    <section class="wallet-hero">
      <span class="wallet-hero__glow"/>
      <div class="wallet-hero__grid">
        <div class="wallet-hero__cell">
          <p class="wallet-hero__label">余额（元）</p>
          <p class="wallet-hero__value"><span>¥</span>{{ money(summary.balance) }}</p>
        </div>
        <div class="wallet-hero__cell">
          <p class="wallet-hero__label">积分（分）</p>
          <p class="wallet-hero__value">{{ points.points }}<span>分</span></p>
        </div>
      </div>
      <p class="wallet-hero__hint">
        累计充值 ¥{{ money(summary.totalRecharge) }} · 累计消费 ¥{{ money(summary.totalConsume) }}
        <template v-if="Number(summary.frozenAmount) > 0"> · 冻结 ¥{{ money(summary.frozenAmount) }}</template>
      </p>
      <div class="wallet-hero__actions">
        <button type="button" class="is-primary" @click="goRecharge">立即充值</button>
        <button
            type="button"
            :disabled="signing || points.signedToday"
            @click="onSign"
        >
          {{ points.signedToday ? '今日已签到' : `签到 +${points.signReward || 10}` }}
        </button>
      </div>
    </section>

    <!-- 账户明细入口：金额已在总览展示，这里只做下钻，避免同一屏重复出现数字 -->
    <section class="account-card">
      <div class="account-item" @click="go('/balance')">
        <span class="account-item__icon is-balance"><van-icon name="balance-o" size="16"/></span>
        <div class="account-item__main">
          <p class="account-item__name">余额账户</p>
          <p class="account-item__desc">充值、消费、退款流水</p>
        </div>
        <van-icon name="arrow" size="12" class="account-item__arrow"/>
      </div>
      <div class="account-item" @click="go('/points')">
        <span class="account-item__icon is-points"><van-icon name="point-gift-o" size="16"/></span>
        <div class="account-item__main">
          <p class="account-item__name">积分账户</p>
          <p class="account-item__desc">签到、消费明细与积分商城</p>
        </div>
        <van-icon name="arrow" size="12" class="account-item__arrow"/>
      </div>
      <!-- 优惠券后端还没有券账户与领券接口，这里明确标注未开放，不做假数据 -->
      <div class="account-item is-disabled" @click="onCouponTap">
        <span class="account-item__icon is-coupon"><van-icon name="coupon-o" size="16"/></span>
        <div class="account-item__main">
          <p class="account-item__name">
            优惠券
            <span class="account-item__tag">即将开放</span>
          </p>
          <p class="account-item__desc">券账户与领券功能建设中</p>
        </div>
        <van-icon name="arrow" size="12" class="account-item__arrow"/>
      </div>
    </section>

    <!-- 最近变动：只取余额流水前几条做概览，完整列表仍在余额页 -->
    <section class="recent-card">
      <div class="recent-card__head">
        <h3>最近变动</h3>
        <button type="button" class="recent-card__more" @click="go('/balance')">
          全部<van-icon name="arrow" size="10"/>
        </button>
      </div>
      <div v-if="recent.length" class="recent-list">
        <div v-for="flow in recent" :key="flow.id" class="recent-item">
          <span class="recent-item__icon" :class="flow.direction === 1 ? 'is-in' : 'is-out'">
            <van-icon :name="flow.direction === 1 ? 'plus' : 'minus'" size="10"/>
          </span>
          <div class="recent-item__main">
            <p class="recent-item__title">{{ flow.title }}</p>
            <p class="recent-item__time">{{ flow.createTime }}</p>
          </div>
          <span class="recent-item__amount" :class="flow.direction === 1 ? 'is-in' : 'is-out'">
            {{ flow.direction === 1 ? '+' : '-' }}{{ money(flow.amount) }}
          </span>
        </div>
      </div>
      <div v-else-if="recentLoaded" class="recent-empty">
        <p>暂无余额变动</p>
        <p class="recent-empty__tip">充值、消费、退款记录会在这里出现</p>
      </div>
      <div v-else class="recent-empty">
        <p>加载中...</p>
      </div>
    </section>

    <p class="wallet-note">
      余额仅限平台内消费，不支持提现或转让；积分不可提现、不可转让，兑换成功后不支持退回。
    </p>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useProfileStore} from '@/stores/member_store.ts'
import {
  useMemberBalanceFlow,
  useMemberBalanceSummary,
  useMemberPointsSummary,
  usePointsSignIn,
} from '@/api/member/asset_api.ts'
import type {
  MemberBalanceFlow,
  MemberBalanceSummary,
  MemberPointsSummary,
} from '@/models/member_asset.ts'

const RECENT_SIZE = 3

const router = useRouter()
const profileStore = useProfileStore()

const summary = reactive<MemberBalanceSummary>({
  balance: 0,
  frozenAmount: 0,
  totalRecharge: 0,
  totalConsume: 0,
})

const points = reactive<MemberPointsSummary>({
  points: 0,
  totalEarned: 0,
  totalSpent: 0,
  signedToday: false,
  signReward: 10,
})

const recent = ref<MemberBalanceFlow[]>([])
const recentLoaded = ref(false)
const signing = ref(false)

const money = (value?: string | number | null) => {
  const num = Number(value ?? 0)
  return isNaN(num) ? '0.00' : num.toFixed(2)
}

const go = (path: string) => router.push(path)

// 充值弹层只在余额页维护一份，钱包入口带 query 过去直接展开，避免两处各写一套充值与校验
const goRecharge = () => router.push({path: '/balance', query: {recharge: '1'}})

const applyPoints = (data?: MemberPointsSummary) => {
  if (!data) return
  points.points = Number(data.points) || 0
  points.totalEarned = Number(data.totalEarned) || 0
  points.totalSpent = Number(data.totalSpent) || 0
  points.signedToday = !!data.signedToday
  points.signReward = Number(data.signReward) || 10
  // 与积分页保持一致：签到后同步到会员信息，避免「我的」页数字过期
  profileStore.memberInfo.integration = points.points
}

const fetchBalance = async () => {
  try {
    const res = await useMemberBalanceSummary()
    if (!res.data) return
    summary.balance = Number(res.data.balance) || 0
    summary.frozenAmount = Number(res.data.frozenAmount) || 0
    summary.totalRecharge = Number(res.data.totalRecharge) || 0
    summary.totalConsume = Number(res.data.totalConsume) || 0
  } catch (e) {
    showToast('余额信息加载失败，请稍后重试')
  }
}

const fetchPoints = async () => {
  try {
    const res = await useMemberPointsSummary()
    applyPoints(res.data)
  } catch (e) {
    showToast('积分信息加载失败，请稍后重试')
  }
}

const fetchRecent = async () => {
  try {
    const res = await useMemberBalanceFlow(0, RECENT_SIZE)
    recent.value = res.data?.list || []
  } catch (e) {
    recent.value = []
  } finally {
    recentLoaded.value = true
  }
}

const onSign = async () => {
  if (points.signedToday || signing.value) {
    showToast('今天已经签过到了')
    return
  }
  signing.value = true
  try {
    const res = await usePointsSignIn()
    if (String(res.code) !== '200') {
      showToast(res.message || '签到失败，请稍后重试')
      await fetchPoints()
      return
    }
    applyPoints(res.data)
    showToast(`签到成功，积分 +${points.signReward || 10}`)
    fetchRecent()
  } catch (e) {
    showToast('签到失败，请稍后重试')
  } finally {
    signing.value = false
  }
}

const onCouponTap = () => {
  showToast('优惠券功能建设中，敬请期待')
}

onMounted(() => {
  fetchBalance()
  fetchPoints()
  fetchRecent()
})
</script>

<style lang="scss" scoped>
.my-wallet {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: $page-bg;
}

.wallet-hero {
  position: relative;
  margin: 0.5rem 0.6rem 0;
  padding: 0.9rem 0.85rem 0.85rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  background: $brand-hero;
  box-shadow: 0 0.18rem 0.5rem rgba(120, 40, 20, 0.18);

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.26) 0%, transparent 70%);
  }

  /* 两个账户并排：中间一条半透明分隔线，比上下堆叠更省纵向空间 */
  &__grid {
    position: relative;
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 0.6rem;
  }

  &__cell + &__cell {
    padding-left: 0.6rem;
    border-left: 1px solid rgba(255, 255, 255, 0.22);
  }

  &__label {
    margin: 0;
    font-size: 0.6rem;
    opacity: 0.85;
  }

  &__value {
    margin: 0.15rem 0 0;
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;

    span {
      margin: 0 0.08rem;
      font-size: 0.72rem;
      font-weight: 500;
      opacity: 0.9;
    }
  }

  &__hint {
    position: relative;
    margin: 0.55rem 0 0;
    font-size: 0.54rem;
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
      font-size: 0.63rem;

      &.is-primary {
        border-color: transparent;
        background: #fff;
        color: $brand-600;
        font-weight: 600;
      }

      &:disabled {
        opacity: 0.55;
      }
    }
  }
}

.account-card,
.recent-card {
  margin: 0.5rem 0.6rem 0;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
  overflow: hidden;
}

.account-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.65rem;
  border-bottom: 1px solid $line;

  &:last-child {
    border-bottom: none;
  }

  &:active {
    background: $surface-sunken;
  }

  &__icon {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.45rem;
    color: #fff;

    &.is-balance {
      background: $brand-gradient;
    }

    &.is-points {
      background: linear-gradient(135deg, #ffc46b, #f08a1e);
    }

    &.is-coupon {
      background: linear-gradient(135deg, #ffa3b5, #ef5f7c);
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.68rem;
    font-weight: 500;
    color: $ink-800;
  }

  &__tag {
    margin-left: 0.25rem;
    padding: 0.02rem 0.18rem;
    border-radius: 0.2rem;
    background: $surface-sunken;
    color: $ink-400;
    font-size: 0.48rem;
    font-weight: 400;
  }

  &__desc {
    margin: 0.08rem 0 0;
    font-size: 0.55rem;
    color: $ink-400;
  }

  &__arrow {
    flex: none;
    color: $ink-300;
  }

  &.is-disabled {
    .account-item__name {
      color: $ink-600;
    }

    .account-item__icon {
      opacity: 0.55;
    }
  }
}

.recent-card {
  padding: 0.65rem 0.65rem 0.35rem;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.35rem;

    h3 {
      margin: 0;
      font-size: 0.72rem;
      color: $ink-800;
    }
  }

  &__more {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    border: none;
    background: transparent;
    color: $ink-400;
    font-size: 0.55rem;
  }
}

.recent-item {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0;

  & + & {
    border-top: 1px solid $line;
  }

  &__icon {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;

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
    font-size: 0.63rem;
    color: $ink-800;
    @include text-overflow;
  }

  &__time {
    margin: 0.05rem 0 0;
    font-size: 0.5rem;
    color: $ink-400;
  }

  &__amount {
    flex: none;
    font-size: 0.68rem;
    font-weight: 600;

    &.is-in {
      color: $success;
    }

    &.is-out {
      color: $danger;
    }
  }
}

.recent-empty {
  padding: 0.9rem 0 1rem;
  text-align: center;

  p {
    margin: 0;
    font-size: 0.6rem;
    color: $ink-400;
  }

  &__tip {
    margin-top: 0.15rem !important;
    font-size: 0.52rem !important;
    color: $ink-300 !important;
  }
}

.wallet-note {
  margin: 0.5rem 0.75rem 0;
  font-size: 0.52rem;
  line-height: 1.6;
  color: $ink-400;
}
</style>
