<template>
  <div class="member-growth">
    <HeaderTop go-back="true" head-title="我的成长" go-back-fallback="/member"/>

    <!-- 等级与成长值概览 -->
    <section class="growth-hero">
      <span class="growth-hero__glow"/>
      <div class="growth-hero__main">
        <p class="growth-hero__level">{{ overview.memberLevelName || '普通会员' }}</p>
        <p class="growth-hero__growth">成长值 <b>{{ overview.growth ?? 0 }}</b></p>
        <p v-if="overview.vipExpireTime" class="growth-hero__desc">
          会员有效期至 {{ formatDate(overview.vipExpireTime) }}
        </p>
      </div>
      <div class="growth-hero__stats">
        <div class="growth-stat">
          <p class="growth-stat__num">{{ overview.balance ?? 0 }}</p>
          <p class="growth-stat__label">余额</p>
        </div>
        <div class="growth-stat">
          <p class="growth-stat__num">{{ overview.points ?? 0 }}</p>
          <p class="growth-stat__label">积分</p>
        </div>
      </div>
    </section>

    <van-pull-refresh v-model="refreshing" @refresh="reload">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadGrowth"
      >
        <div class="flow-list">
          <div v-for="item in growthList" :key="`g-${item.id}`" class="flow-item">
            <div class="flow-item__body">
              <p class="flow-item__title">{{ item.title || bizTypeLabel(item.bizType) }}</p>
              <p class="flow-item__date">{{ item.createTime }}</p>
            </div>
            <span class="flow-item__point">+{{ item.changePoint }}</span>
          </div>
          <van-empty v-if="finished && !growthList.length" image="default" description="暂无成长记录，签到、收听、评论和付费都能积累成长值"/>
        </div>
      </van-list>
    </van-pull-refresh>

    <section class="benefit-section">
      <h3 class="benefit-section__title">权益发放记录</h3>
      <van-pull-refresh v-model="benefitRefreshing" @refresh="reloadBenefit">
        <van-list
            v-model:loading="benefitLoading"
            :finished="benefitFinished"
            finished-text="没有更多了"
            @load="loadBenefit"
        >
          <div class="flow-list">
            <div v-for="item in benefitList" :key="`b-${item.id}`" class="flow-item">
              <div class="flow-item__body">
                <p class="flow-item__title">{{ item.remark || benefitTypeLabel(item.benefitType) }}</p>
                <p class="flow-item__date">{{ item.createTime }}</p>
              </div>
              <span class="flow-item__point">{{ amountText(item) }}</span>
            </div>
            <van-empty v-if="benefitFinished && !benefitList.length" image="default" description="暂无权益发放记录"/>
          </div>
        </van-list>
      </van-pull-refresh>
    </section>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  useGrowthFlowList,
  useBenefitFlowList,
  useAssetAggregate,
  type GrowthFlow,
  type BenefitFlow,
} from '@/api/member/growth_invite_api.ts'

interface GrowthOverview {
  memberLevelName?: string
  growth?: number
  balance?: number
  points?: number
  vipExpireTime?: string
}

const overview = ref<GrowthOverview>({})

const growthList = ref<GrowthFlow[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const benefitList = ref<BenefitFlow[]>([])
const benefitLoading = ref(false)
const benefitFinished = ref(false)
const benefitRefreshing = ref(false)

const bizTypeLabel = (type?: string) => {
  const map: Record<string, string> = {
    SIGN: '每日签到',
    COMMENT: '发表评论',
    LISTEN: '收听内容',
    PAY: '付费开通',
    INVITE: '邀请好友',
    REWARD: '活动奖励',
  }
  return map[type || ''] || '成长奖励'
}

const benefitTypeLabel = (type?: string) => {
  const map: Record<string, string> = {
    POINTS: '积分',
    VIP_DAYS: '会员天数',
    COUPON: '优惠券',
  }
  return map[type || ''] || '权益'
}

const amountText = (item: BenefitFlow) => {
  if (item.benefitType === 'VIP_DAYS') return `${item.amount} 天`
  if (item.benefitType === 'COUPON') return '已发放'
  return `${item.amount} 积分`
}

const formatDate = (v?: string) => {
  if (!v) return ''
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toISOString().slice(0, 10)
}

const fetchOverview = async () => {
  try {
    const {data} = await useAssetAggregate()
    overview.value = (data || {}) as GrowthOverview
  } catch (e) {
    overview.value = {}
  }
}

const loadGrowth = async () => {
  try {
    const {data} = await useGrowthFlowList(50)
    growthList.value = Array.isArray(data) ? data : []
    finished.value = true
  } catch (e) {
    finished.value = true
    showToast('成长记录加载失败')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadBenefit = async () => {
  try {
    const {data} = await useBenefitFlowList(undefined, 50)
    benefitList.value = Array.isArray(data) ? data : []
    benefitFinished.value = true
  } catch (e) {
    benefitFinished.value = true
    showToast('权益记录加载失败')
  } finally {
    benefitLoading.value = false
    benefitRefreshing.value = false
  }
}

const reload = () => {
  finished.value = false
  loading.value = true
  loadGrowth()
}

const reloadBenefit = () => {
  benefitFinished.value = false
  benefitLoading.value = true
  loadBenefit()
}

onMounted(async () => {
  await fetchOverview()
  loadGrowth()
  loadBenefit()
})
</script>

<style scoped lang="scss">
.member-growth {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 1.2rem;
}

.growth-hero {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.5rem 0.6rem 0;
  padding: 0.9rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.22) 0%, transparent 70%);
  }

  &__main {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  &__level {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 700;
  }

  &__growth {
    margin: 0.25rem 0 0;
    font-size: 0.66rem;
    opacity: 0.9;

    b {
      font-size: 1rem;
      font-weight: 700;
    }
  }

  &__desc {
    margin: 0.2rem 0 0;
    font-size: 0.56rem;
    opacity: 0.85;
  }
}

.growth-hero__stats {
  position: relative;
  display: flex;
  gap: 1rem;
}

.growth-stat {
  text-align: center;

  &__num {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
  }

  &__label {
    margin: 0.1rem 0 0;
    font-size: 0.54rem;
    opacity: 0.85;
  }
}

.flow-list {
  padding: 0.35rem 0.8rem 0;
}

.flow-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.7rem;
  margin-bottom: 0.55rem;
  background: #fff;
  border-radius: 0.7rem;

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 600;
    color: #1f2329;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__date {
    margin: 0.15rem 0 0;
    font-size: 0.62rem;
    color: #8a8f99;
  }

  &__point {
    flex: none;
    font-size: 0.82rem;
    font-weight: 700;
    color: #c0571a;
  }
}

.benefit-section {
  margin-top: 0.4rem;

  &__title {
    margin: 0.6rem 0.8rem 0.2rem;
    font-size: 0.74rem;
    font-weight: 700;
    color: #1f2329;
  }
}
</style>
