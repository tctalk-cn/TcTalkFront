<template>
  <div class="my-points">
    <!-- 「我的」和「限时福利」两个入口都会进这里：返回回真实来源，深链直开才回「我的」 -->
    <HeaderTop go-back="true" head-title="我的积分" go-back-fallback="/member"/>

    <!-- 积分卡 -->
    <section class="points-hero">
      <div class="points-hero__main">
        <p class="points-hero__label">可用积分</p>
        <p class="points-hero__value">{{ summary.points }}<span>分</span></p>
        <p class="points-hero__hint">累计获得 {{ summary.totalEarned }} · 累计消耗 {{ summary.totalSpent }}</p>
      </div>
      <button
        type="button"
        class="points-hero__sign"
        :class="{'is-done': summary.signedToday}"
        :disabled="signing"
        @click="onSign"
      >
        <van-icon :name="summary.signedToday ? 'passed' : 'plus'" size="12"/>
        {{ summary.signedToday ? '今日已签到' : `签到 +${summary.signReward || 10}` }}
      </button>
    </section>

    <!-- 快捷入口 -->
    <section class="quick-links">
      <button type="button" class="quick-links__item" @click="go('/shop')">
        <span class="quick-links__icon" style="background:linear-gradient(135deg,#ffb347,#ff8a00)">
          <van-icon name="gift-card-o" size="15" color="#fff"/>
        </span>
        <span>积分商城</span>
      </button>
      <button type="button" class="quick-links__item" @click="go('/benefit')">
        <span class="quick-links__icon" style="background:linear-gradient(135deg,#7fb2f0,#3a7bd5)">
          <van-icon name="medal-o" size="15" color="#fff"/>
        </span>
        <span>会员权益</span>
      </button>
      <button type="button" class="quick-links__item" @click="go('/service')">
        <span class="quick-links__icon" style="background:linear-gradient(135deg,#6ee7b7,#10b981)">
          <van-icon name="service-o" size="15" color="#fff"/>
        </span>
        <span>积分问题</span>
      </button>
    </section>

    <!-- 积分明细 -->
    <section class="records">
      <div class="records__head">
        <h3>积分明细</h3>
        <span>{{ tabHint }}</span>
      </div>
      <van-tabs v-model:active="activeTab" shrink @change="reload">
        <van-tab v-for="tab in tabs" :key="tab.name" :name="tab.name" :title="tab.label"/>
      </van-tabs>

      <van-list
        v-if="flows.length"
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :immediate-check="false"
        @load="loadMore"
      >
        <div class="records__list">
          <div v-for="flow in flows" :key="flow.id" class="flow-item">
            <span class="flow-item__icon" :class="flow.direction === 1 ? 'is-in' : 'is-out'">
              <van-icon :name="flow.direction === 1 ? 'plus' : 'minus'" size="11"/>
            </span>
            <div class="flow-item__main">
              <p class="flow-item__title">{{ flow.title }}</p>
              <p class="flow-item__time">{{ flow.createTime }}</p>
            </div>
            <span class="flow-item__amount" :class="flow.direction === 1 ? 'is-in' : 'is-out'">
              {{ flow.direction === 1 ? '+' : '-' }}{{ flow.points }}
            </span>
          </div>
        </div>
      </van-list>
      <van-empty v-if="!loading && !flows.length" description="暂无积分明细"/>
    </section>

    <p class="points-note">积分不可提现、不可转让；兑换成功后不支持退回积分，请确认后再兑换。</p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useProfileStore} from '@/stores/member_store.ts'
import {
  useMemberPointsFlow,
  useMemberPointsSummary,
  usePointsSignIn,
} from '@/api/member/asset_api.ts'
import type {MemberPointsFlow, MemberPointsSummary} from '@/models/member_asset.ts'

const PAGE_SIZE = 20

const router = useRouter()
const profileStore = useProfileStore()

const summary = reactive<MemberPointsSummary>({
  points: 0,
  totalEarned: 0,
  totalSpent: 0,
  signedToday: false,
  signReward: 10,
})

const tabs = [
  {name: 'all', label: '全部'},
  {name: 'in', label: '收入'},
  {name: 'out', label: '支出'},
]
const activeTab = ref('all')

const flows = ref<MemberPointsFlow[]>([])
const loading = ref(false)
const finished = ref(false)
const cursor = ref<string | number>(0)
const signing = ref(false)

const tabHint = computed(() => `共 ${flows.value.length} 条`)

const currentDirection = () => {
  if (activeTab.value === 'in') return 1
  if (activeTab.value === 'out') return 2
  return undefined
}

const applySummary = (data?: MemberPointsSummary) => {
  if (!data) return
  summary.points = Number(data.points) || 0
  summary.totalEarned = Number(data.totalEarned) || 0
  summary.totalSpent = Number(data.totalSpent) || 0
  summary.signedToday = !!data.signedToday
  summary.signReward = Number(data.signReward) || 10
  // 同步到会员信息，保证「我的」页展示一致
  profileStore.memberInfo.integration = summary.points
}

const fetchSummary = async () => {
  try {
    const res = await useMemberPointsSummary()
    applySummary(res.data)
  } catch (e) {
    showToast('积分信息加载失败，请稍后重试')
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
    const res = await useMemberPointsFlow(currentDirection(), cursor.value, PAGE_SIZE)
    const list = res.data?.list || []
    flows.value = cursor.value === 0 ? list : [...flows.value, ...list]
    if (list.length < PAGE_SIZE) {
      finished.value = true
    } else {
      cursor.value = list[list.length - 1].id
    }
  } catch (e) {
    finished.value = true
    showToast('积分明细加载失败')
  } finally {
    requesting = false
    loading.value = false
  }
}

const reload = () => {
  flows.value = []
  cursor.value = 0
  finished.value = false
  loading.value = false
  loadMore()
}

const onSign = async () => {
  if (summary.signedToday || signing.value) {
    showToast('今天已经签过到了')
    return
  }
  signing.value = true
  try {
    const res = await usePointsSignIn()
    if (String(res.code) !== '200') {
      showToast(res.message || '签到失败，请稍后重试')
      await fetchSummary()
      return
    }
    applySummary(res.data)
    showToast(`签到成功，积分 +${summary.signReward || 10}`)
    reload()
  } catch (e) {
    showToast('签到失败，请稍后重试')
  } finally {
    signing.value = false
  }
}

const go = (path: string) => router.push(path)

onMounted(async () => {
  await fetchSummary()
  reload()
})
</script>

<style lang="scss" scoped>
.my-points {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f5f5);
}

.points-hero {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.6rem;
  padding: 0.95rem 0.9rem;
  border-radius: 0.9rem;
  color: #fff;
  background: linear-gradient(135deg, #ffb347 0%, #ff8a00 55%, #f26d0b 100%);
  box-shadow: 0 0.2rem 0.6rem rgba(242, 109, 11, 0.28);

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__label {
    margin: 0;
    font-size: 0.66rem;
    opacity: 0.9;
  }

  &__value {
    margin: 0.15rem 0 0;
    font-size: 1.9rem;
    font-weight: 700;
    line-height: 1.15;

    span {
      margin-left: 0.15rem;
      font-size: 0.66rem;
      font-weight: 400;
      opacity: 0.9;
    }
  }

  &__hint {
    margin: 0.3rem 0 0;
    font-size: 0.56rem;
    opacity: 0.85;
  }

  &__sign {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    height: 1.5rem;
    padding: 0 0.6rem;
    border: 1px solid rgba(255, 255, 255, 0.7);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    font-size: 0.62rem;

    &.is-done {
      background: rgba(255, 255, 255, 0.28);
    }
  }
}

.quick-links {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  margin: 0 0.6rem;
  padding: 0.7rem 0.4rem;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    border: 0;
    background: transparent;
    color: var(--text, #333);
    font-size: 0.62rem;
  }

  &__icon {
    width: 2rem;
    height: 2rem;
    border-radius: 0.65rem;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.records {
  margin: 0.5rem 0.6rem 0;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);
  overflow: hidden;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.7rem 0.7rem 0.2rem;

    h3 {
      margin: 0;
      font-size: 0.78rem;
      color: var(--text, #222);
    }

    span {
      font-size: 0.56rem;
      color: var(--text-secondary, #999);
    }
  }

  &__list {
    padding: 0.2rem 0.2rem 0.4rem;
  }

  :deep(.van-tabs__wrap) {
    height: 1.8rem;
  }

  :deep(.van-tab) {
    font-size: 0.66rem;
  }

  :deep(.van-list__finished-text) {
    font-size: 0.56rem;
  }
}

.flow-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.55rem;
  border-bottom: 1px solid var(--border, #f2f2f2);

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
      background: rgba(16, 185, 129, 0.12);
      color: #10b981;
    }

    &.is-out {
      background: rgba(242, 109, 11, 0.12);
      color: #f26d0b;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.7rem;
    color: var(--text, #333);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__time {
    margin: 0.12rem 0 0;
    font-size: 0.54rem;
    color: var(--text-secondary, #aaa);
  }

  &__amount {
    flex: none;
    font-size: 0.82rem;
    font-weight: 700;

    &.is-in {
      color: #10b981;
    }

    &.is-out {
      color: #f26d0b;
    }
  }
}

.points-note {
  margin: 0.6rem 0.8rem 0;
  color: var(--text-secondary, #aaa);
  font-size: 0.54rem;
  line-height: 1.6;
}
</style>