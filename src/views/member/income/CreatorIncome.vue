<template>
  <div class="creator-income">
    <HeaderTop go-back="true" head-title="创作收益" go-back-url="/member"/>

    <!-- 收益概览卡 -->
    <section class="income-hero">
      <span class="income-hero__glow"/>
      <p class="income-hero__label">累计创作收益（元）</p>
      <p class="income-hero__value">
        <span>¥</span>{{ money(overview.totalAmount) }}
      </p>
      <p class="income-hero__hint">
        本月 ¥{{ money(overview.monthAmount) }}
        <template v-if="overview.monthGrowth !== undefined && overview.monthGrowth !== null && overview.monthGrowth !== ''">
          <em :class="Number(overview.monthGrowth) >= 0 ? 'is-up' : 'is-down'">
            {{ Number(overview.monthGrowth) >= 0 ? '↑' : '↓' }}{{ Math.abs(Number(overview.monthGrowth)) }}%
          </em>
        </template>
        · 今日 ¥{{ money(overview.todayAmount) }}
      </p>
      <div class="income-hero__actions">
        <button type="button" class="is-primary" @click="openWithdraw">申请提现</button>
        <button type="button" @click="showRule = true">结算规则</button>
      </div>
    </section>

    <!-- 结算指标 -->
    <section class="stat-card">
      <div class="stat-card__head">
        <h3>结算概览</h3>
        <span>收益 T+7 结算，结算后即可提现</span>
      </div>
      <div class="stat-grid">
        <div class="stat-item is-settled">
          <b>¥{{ money(overview.settledAmount) }}</b>
          <span>可提现</span>
        </div>
        <div class="stat-item is-pending">
          <b>¥{{ money(overview.pendingAmount) }}</b>
          <span>待结算</span>
        </div>
        <div class="stat-item">
          <b>¥{{ money(overview.monthAmount) }}</b>
          <span>本月收益</span>
        </div>
        <div class="stat-item">
          <b>¥{{ money(overview.lastMonthAmount) }}</b>
          <span>上月收益</span>
        </div>
      </div>
    </section>

    <!-- 近 7 日走势 -->
    <section class="trend-card">
      <div class="trend-card__head">
        <h3>近 7 日收益</h3>
        <span>合计 ¥{{ money(trendTotal) }}</span>
      </div>
      <div class="trend-bars">
        <div v-for="(item, index) in trendList" :key="item.date" class="trend-bar">
          <span class="trend-bar__value">{{ Number(item.amount) > 0 ? money(item.amount) : '' }}</span>
          <span
            class="trend-bar__bar"
            :class="{ 'is-today': index === trendList.length - 1 }"
            :style="{ height: barHeight(item.amount) }"
          />
          <span class="trend-bar__date">{{ index === trendList.length - 1 ? '今天' : item.date }}</span>
        </div>
      </div>
      <p v-if="!trendTotal" class="trend-card__empty">近 7 日暂无收益，发布作品后收益会按天累计</p>
    </section>

    <!-- 收益构成 -->
    <section class="mix-card">
      <div class="mix-card__head">
        <h3>收益构成</h3>
        <span>累计口径</span>
      </div>
      <div v-if="compositionList.length" class="mix-list">
        <div v-for="item in compositionList" :key="item.type" class="mix-item">
          <div class="mix-item__row">
            <span class="mix-item__label">
              <i :style="{ background: typeColor(item.type) }"/>
              {{ item.label }}
            </span>
            <span class="mix-item__ratio">{{ Number(item.ratio).toFixed(1) }}%</span>
            <b class="mix-item__amount">¥{{ money(item.amount) }}</b>
          </div>
          <div class="mix-item__track">
            <span
              :style="{ width: Math.max(Number(item.ratio), 2) + '%', background: typeColor(item.type) }"
            />
          </div>
        </div>
      </div>
      <van-empty v-else image="search" description="暂无收益构成数据"/>
    </section>

    <!-- 收益明细 -->
    <section class="detail-card">
      <div class="detail-card__head">
        <h3>收益明细</h3>
        <span>{{ totalCount ? `共 ${totalCount} 条` : '记录每笔收益与结算状态' }}</span>
      </div>
      <div class="detail-filter">
        <button
          v-for="item in filterOptions"
          :key="item.value"
          type="button"
          :class="{ active: activeType === item.value }"
          @click="onFilterChange(item.value)"
        >
          {{ item.label }}
        </button>
      </div>
      <van-list
        v-if="records.length"
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :immediate-check="false"
        @load="loadMore"
      >
        <div class="detail-list">
          <div v-for="record in records" :key="record.id" class="detail-item">
            <span class="detail-item__icon" :style="{ background: typeSoftColor(record.incomeType), color: typeColor(record.incomeType) }">
              {{ typeShort(record.incomeType) }}
            </span>
            <div class="detail-item__main">
              <p class="detail-item__title">{{ record.albumName || '会员分成' }}</p>
              <p class="detail-item__meta">
                {{ typeLabel(record.incomeType) }} · {{ record.createTime }}
              </p>
            </div>
            <div class="detail-item__right">
              <p class="detail-item__amount">+{{ money(record.amount) }}</p>
              <p class="detail-item__status" :class="record.status === 1 ? 'is-settled' : 'is-pending'">
                {{ record.status === 1 ? '已结算' : '待结算' }}
              </p>
            </div>
          </div>
        </div>
      </van-list>
      <van-empty v-if="!loading && !records.length" image="search" description="暂无收益记录">
        <p class="detail-card__empty-tip">作品被收听、被购买、被打赏后，收益会实时记入这里</p>
      </van-empty>
    </section>

    <!-- 说明 -->
    <section class="faq-card">
      <h3>收益说明</h3>
      <div class="faq-item">
        <p class="faq-item__q">收益怎么算？</p>
        <p class="faq-item__a">会员分成按当月会员收听时长占比分摊；付费专辑按实际成交额扣除渠道费后分成；打赏与广告分成按平台规则结算。</p>
      </div>
      <div class="faq-item">
        <p class="faq-item__q">什么时候到账？</p>
        <p class="faq-item__a">收益产生后先进入「待结算」，T+7 结算完成转入「可提现」，可在本页申请提现，单次起提 ¥{{ money(overview.withdrawThreshold) }}。</p>
      </div>
      <div class="faq-item">
        <p class="faq-item__q">收益数据有延迟吗？</p>
        <p class="faq-item__a">明细为近实时数据，统计概览按小时更新，跨天清算时可能出现短暂差异。</p>
      </div>
    </section>

    <!-- 提现弹层 -->
    <van-popup v-model:show="showWithdraw" position="bottom" round :style="{padding: '0.9rem'}">
      <div class="withdraw">
        <div class="withdraw__head">
          <h3>申请提现</h3>
          <van-icon name="cross" size="16" @click="showWithdraw = false"/>
        </div>
        <p class="withdraw__amount">
          可提现 <b>¥{{ money(overview.settledAmount) }}</b>
        </p>
        <ul class="withdraw__rules">
          <li>单次起提 ¥{{ money(overview.withdrawThreshold) }}，每日最多申请 1 次</li>
          <li>提现申请后 1~3 个工作日到账，手续费 0</li>
          <li>需先完成实名认证并绑定收款账户</li>
        </ul>
        <van-button type="primary" block round @click="onWithdraw">提交提现申请</van-button>
        <p class="withdraw__tip">当前版本收益数据已打通，提现通道待接入支付结算，提交后会提示联系运营。</p>
      </div>
    </van-popup>

    <!-- 结算规则弹层 -->
    <van-popup v-model:show="showRule" position="bottom" round :style="{padding: '0.9rem'}">
      <div class="withdraw">
        <div class="withdraw__head">
          <h3>结算规则</h3>
          <van-icon name="cross" size="16" @click="showRule = false"/>
        </div>
        <ul class="withdraw__rules">
          <li>会员分成：按会员在自然月内的有效收听时长占比分摊会员收入</li>
          <li>付费专辑：成交额扣除 30% 渠道与运营成本后计入创作者收益</li>
          <li>打赏收益：按 70% 结算给创作者，剩余用于平台运营</li>
          <li>广告分成：按广告曝光与完播情况折算，按月结算</li>
          <li>结算周期：收益产生后 T+7 结算，结算后进入可提现余额</li>
        </ul>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  useCreatorIncomeOverview,
  useCreatorIncomeRecords,
  type CreatorIncomeComposition,
  type CreatorIncomeOverview,
  type CreatorIncomeRecord,
  type CreatorIncomeTrend,
} from '@/api/creation/creator_income_api.ts'

const PAGE_SIZE = 10

/** 收益类型：编码 -> 名称/简称/主色（色板走暖色系，与全站品牌橙一致；同类目靠明度区分而非再引入蓝色） */
const TYPE_META: Record<string, { label: string; short: string; color: string; soft: string }> = {
  member_share: {label: '会员分成', short: '会', color: '#ee5b3f', soft: 'rgba(238,91,63,0.12)'},
  paid_album: {label: '付费专辑', short: '专', color: '#f79009', soft: 'rgba(247,144,9,0.12)'},
  reward: {label: '打赏收益', short: '赏', color: '#e0507a', soft: 'rgba(224,80,122,0.12)'},
  ad: {label: '广告分成', short: '广', color: '#2fa87a', soft: 'rgba(47,168,122,0.12)'},
}

const filterOptions = [
  {value: '', label: '全部'},
  {value: 'member_share', label: '会员分成'},
  {value: 'paid_album', label: '付费专辑'},
  {value: 'reward', label: '打赏收益'},
  {value: 'ad', label: '广告分成'},
]

const overview = reactive<CreatorIncomeOverview>({
  totalAmount: '0',
  settledAmount: '0',
  pendingAmount: '0',
  monthAmount: '0',
  lastMonthAmount: '0',
  todayAmount: '0',
  withdrawThreshold: '100',
  composition: [],
  trend: [],
})

const trendList = ref<CreatorIncomeTrend[]>([])
const records = ref<CreatorIncomeRecord[]>([])
const loading = ref(false)
const finished = ref(false)
const pageNum = ref(1)
const totalCount = ref(0)
const activeType = ref('')
const showWithdraw = ref(false)
const showRule = ref(false)

const compositionList = computed<CreatorIncomeComposition[]>(() => overview.composition || [])

const trendTotal = computed(() =>
  trendList.value.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
)

const money = (value?: string | number | null) => {
  const num = Number(value ?? 0)
  return isNaN(num) ? '0.00' : num.toFixed(2)
}

const barHeight = (amount: string) => {
  const max = Math.max(...trendList.value.map(item => Number(item.amount) || 0), 0)
  const value = Number(amount) || 0
  if (max <= 0 || value <= 0) {
    return '0.12rem'
  }
  return `${Math.max((value / max) * 2.2, 0.28)}rem`
}

const typeMeta = (type: string) => TYPE_META[type] || {label: '其他收益', short: '他', color: '#8a94a6', soft: 'rgba(138,148,166,0.12)'}
const typeLabel = (type: string) => typeMeta(type).label
const typeShort = (type: string) => typeMeta(type).short
const typeColor = (type: string) => typeMeta(type).color
const typeSoftColor = (type: string) => typeMeta(type).soft

const fillEmptyTrend = () => {
  const labels: string[] = []
  const today = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000)
    labels.push(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  }
  trendList.value = labels.map(date => ({date, amount: '0'}))
}

const fetchOverview = async () => {
  try {
    const res = await useCreatorIncomeOverview()
    const data = res.data
    if (!data) {
      return
    }
    Object.assign(overview, {
      totalAmount: data.totalAmount ?? '0',
      settledAmount: data.settledAmount ?? '0',
      pendingAmount: data.pendingAmount ?? '0',
      monthAmount: data.monthAmount ?? '0',
      lastMonthAmount: data.lastMonthAmount ?? '0',
      monthGrowth: data.monthGrowth,
      todayAmount: data.todayAmount ?? '0',
      withdrawThreshold: data.withdrawThreshold ?? '100',
      composition: data.composition || [],
    })
    trendList.value = data.trend?.length ? data.trend : trendList.value
  } catch (e) {
    showToast('收益概览加载失败，请稍后重试')
  }
}

const loadMore = async () => {
  if (loading.value) return
  loading.value = true
  try {
    const res = await useCreatorIncomeRecords(activeType.value, pageNum.value, PAGE_SIZE)
    const page = res.data
    const list = page?.list || []
    records.value = pageNum.value === 1 ? list : [...records.value, ...list]
    totalCount.value = Number(page?.total || 0)
    if (list.length < PAGE_SIZE) {
      finished.value = true
    } else {
      pageNum.value += 1
    }
  } catch (e) {
    finished.value = true
    showToast('收益明细加载失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

const reloadRecords = () => {
  records.value = []
  pageNum.value = 1
  totalCount.value = 0
  finished.value = false
  loading.value = false
  loadMore()
}

const onFilterChange = (value: string) => {
  if (activeType.value === value) return
  activeType.value = value
  reloadRecords()
}

const openWithdraw = () => {
  if (Number(overview.settledAmount) < Number(overview.withdrawThreshold)) {
    showToast(`可提现 ¥${money(overview.settledAmount)}，满 ¥${money(overview.withdrawThreshold)} 可提现`)
    return
  }
  showWithdraw.value = true
}

const onWithdraw = () => {
  showWithdraw.value = false
  showToast('提现通道待接入，请联系运营登记收款信息')
}

onMounted(async () => {
  fillEmptyTrend()
  await Promise.all([fetchOverview(), new Promise<void>(resolve => {
    reloadRecords()
    resolve()
  })])
})
</script>

<style lang="scss" scoped>
.creator-income {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f6f8);
}

.income-hero {
  position: relative;
  margin: 0.6rem;
  padding: 0.9rem 0.9rem 0.85rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  // 头部大色块沿用创作中心的品牌渐变，与全局导航条同色系衔接
  background: $brand-hero;
  box-shadow: 0 0.2rem 0.6rem rgba(238, 91, 63, 0.26);

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6.4rem;
    height: 6.4rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.3) 0%, transparent 70%);
  }

  &__label {
    position: relative;
    margin: 0;
    font-size: 0.62rem;
    opacity: 0.86;
  }

  &__value {
    position: relative;
    margin: 0.18rem 0 0;
    font-size: 1.7rem;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: 0.02rem;

    span {
      margin-right: 0.08rem;
      font-size: 0.86rem;
      font-weight: 500;
    }
  }

  &__hint {
    position: relative;
    margin: 0.28rem 0 0;
    font-size: 0.56rem;
    line-height: 1.5;
    opacity: 0.85;

    em {
      margin: 0 0.1rem;
      padding: 0 0.16rem;
      border-radius: 0.2rem;
      font-style: normal;
      font-size: 0.52rem;
      background: rgba(255, 255, 255, 0.18);

      &.is-up {
        color: #d6ffdf;
      }

      &.is-down {
        color: #ffd9d6;
      }
    }
  }

  &__actions {
    position: relative;
    display: flex;
    gap: 0.4rem;
    margin-top: 0.66rem;

    button {
      flex: 1;
      height: 1.62rem;
      border: 1px solid rgba(255, 255, 255, 0.55);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 0.62rem;

      &.is-primary {
        border-color: transparent;
        background: #fff;
        // 白底按钮用深一档品牌色，保证在橙色卡面上仍有足够对比度
        color: $brand-600;
        font-weight: 600;
      }
    }
  }
}

.stat-card,
.trend-card,
.mix-card,
.detail-card,
.faq-card {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0.7rem 0.55rem;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);
}

.stat-card,
.trend-card,
.mix-card,
.detail-card {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text, #222);
    }

    span {
      font-size: 0.52rem;
      color: var(--text-secondary, #a6adbb);
    }
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.28rem;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.16rem;
  padding: 0.42rem 0.08rem;
  border-radius: 0.5rem;
  background: rgba(238, 91, 63, 0.055);

  b {
    font-size: 0.66rem;
    color: var(--text, #222);
  }

  span {
    font-size: 0.5rem;
    color: var(--text-secondary, #a6adbb);
  }

  &.is-settled {
    background: rgba(47, 168, 122, 0.08);

    b {
      color: #2fa87a;
    }
  }

  &.is-pending {
    background: rgba(240, 138, 36, 0.08);

    b {
      color: #e0812a;
    }
  }
}

.trend-bars {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.24rem;
  height: 2.4rem;
  padding: 0 0.06rem;
}

.trend-bar {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;

  &__value {
    height: 0.5rem;
    font-size: 0.44rem;
    line-height: 0.5rem;
    color: var(--text-secondary, #a6adbb);
    white-space: nowrap;
  }

  &__bar {
    width: 100%;
    max-width: 0.7rem;
    border-radius: 0.16rem 0.16rem 0.06rem 0.06rem;
    background: linear-gradient(180deg, $brand-300 0%, $brand-500 100%);
    transition: height 0.3s ease;

    // 今日柱用深一档品牌色强调，避免为突出它再引入新色相
    &.is-today {
      background: linear-gradient(180deg, $brand-400 0%, $brand-600 100%);
    }
  }

  &__date {
    margin-top: 0.18rem;
    font-size: 0.46rem;
    color: var(--text-secondary, #a6adbb);
    white-space: nowrap;
  }
}

.trend-card__empty {
  margin: 0.5rem 0 0.2rem;
  text-align: center;
  font-size: 0.52rem;
  color: var(--text-secondary, #a6adbb);
}

.mix-item {
  padding: 0.34rem 0;

  &__row {
    display: flex;
    align-items: baseline;
    gap: 0.3rem;
    font-size: 0.58rem;
  }

  &__label {
    display: flex;
    align-items: center;
    gap: 0.16rem;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--text, #222);

    i {
      flex: 0 0 auto;
      width: 0.16rem;
      height: 0.16rem;
      border-radius: 50%;
    }
  }

  &__ratio {
    flex: 0 0 auto;
    color: var(--text-secondary, #a6adbb);
  }

  &__amount {
    flex: 0 0 1.9rem;
    margin: 0;
    text-align: right;
    font-weight: 600;
    color: var(--text, #222);
  }

  &__track {
    height: 0.14rem;
    margin-top: 0.2rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.04);
    overflow: hidden;

    span {
      display: block;
      height: 100%;
      border-radius: 999px;
      opacity: 0.85;
    }
  }
}

.detail-filter {
  display: flex;
  gap: 0.24rem;
  margin-bottom: 0.35rem;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    flex: 0 0 auto;
    padding: 0.16rem 0.44rem;
    border: 1px solid rgba(238, 91, 63, 0.18);
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.05);
    color: $ink-700;
    font-size: 0.52rem;

    &.active {
      border-color: transparent;
      background: $brand-500;
      color: #fff;
    }
  }
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.48rem 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.045);

  &:last-child {
    border-bottom: 0;
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 0.36rem;
    font-size: 0.56rem;
    font-weight: 600;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.62rem;
    color: var(--text, #222);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0.14rem 0 0;
    font-size: 0.5rem;
    color: var(--text-secondary, #a6adbb);
  }

  &__right {
    text-align: right;
  }

  &__amount {
    margin: 0;
    font-size: 0.66rem;
    font-weight: 600;
    color: #2fa87a;
  }

  &__status {
    margin: 0.14rem 0 0;
    font-size: 0.48rem;

    &.is-settled {
      color: var(--text-secondary, #a6adbb);
    }

    &.is-pending {
      color: #e0812a;
    }
  }
}

.detail-card__empty-tip {
  font-size: 0.5rem;
  color: var(--text-secondary, #a6adbb);
}

.faq-card {
  h3 {
    margin: 0 0 0.3rem;
    font-size: 0.72rem;
    color: var(--text, #222);
  }
}

.faq-item {
  padding: 0.28rem 0;

  &__q {
    margin: 0;
    font-size: 0.58rem;
    font-weight: 600;
    color: var(--text, #333);
  }

  &__a {
    margin: 0.12rem 0 0;
    font-size: 0.54rem;
    line-height: 1.6;
    color: var(--text-secondary, #8b93a3);
  }
}

.withdraw {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      color: var(--text, #222);
    }
  }

  &__amount {
    margin: 0 0 0.4rem;
    font-size: 0.62rem;
    color: var(--text-secondary, #7b8494);

    b {
      margin-left: 0.1rem;
      font-size: 1.1rem;
      color: $brand-600;
    }
  }

  &__rules {
    margin: 0 0 0.7rem;
    padding: 0;
    list-style: none;

    li {
      position: relative;
      padding-left: 0.42rem;
      margin-bottom: 0.26rem;
      font-size: 0.54rem;
      line-height: 1.6;
      color: var(--text-secondary, #7b8494);

      &::before {
        content: '';
        position: absolute;
        top: 0.32rem;
        left: 0.1rem;
        width: 0.1rem;
        height: 0.1rem;
        border-radius: 50%;
        background: $brand-300;
      }
    }
  }

  &__tip {
    margin: 0.4rem 0 0;
    text-align: center;
    font-size: 0.48rem;
    color: var(--text-secondary, #a6adbb);
  }
}
</style>