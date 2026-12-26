<template>
  <div class="report-page">
    <HeaderTop go-back="true" variant="light" head-title="学习报告" go-back-fallback="/learn">
      <template #actions>
        <van-icon name="notes-o" @click="goRecords"/>
      </template>
    </HeaderTop>

    <!-- 周切换 -->
    <div class="week-bar">
      <button type="button" class="week-bar__btn" @click="shiftWeek(-1)">
        <van-icon name="arrow-left" size="12"/>
      </button>
      <span>{{ rangeText }}</span>
      <button type="button" class="week-bar__btn" :disabled="isCurrentWeek" @click="shiftWeek(1)">
        <van-icon name="arrow" size="12"/>
      </button>
    </div>

    <div v-if="loading" class="loading-wrap">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <template v-else-if="report">
      <!-- 指标 -->
      <section class="metric-grid">
        <div class="metric">
          <strong>{{ report.totalMinutes }}</strong>
          <span>累计分钟</span>
        </div>
        <div class="metric">
          <strong>{{ report.activeDays }}</strong>
          <span>学习天数</span>
        </div>
        <div class="metric">
          <strong>{{ report.itemsFinished }}</strong>
          <span>完成课时</span>
        </div>
        <div class="metric">
          <strong>{{ report.streakDays }}</strong>
          <span>连续天数</span>
        </div>
      </section>

      <!-- 周目标 -->
      <section class="goal-card">
        <div class="goal-card__head">
          <div>
            <h3>本周目标</h3>
            <p>{{ report.totalMinutes }} / {{ weeklyTarget }} 分钟</p>
          </div>
          <button type="button" @click="showGoal = true">
            调整 <van-icon name="edit" size="11"/>
          </button>
        </div>
        <van-progress
            :percentage="goalPercent"
            :show-pivot="false"
            stroke-width="6"
            color="linear-gradient(90deg,#ffb457,#ff7a45)"
        />
        <p class="goal-card__tip">{{ goalTip }}</p>
      </section>

      <!-- 周对比 -->
      <section v-if="comparison" class="compare-card">
        <h3>与上周相比</h3>
        <div class="compare-card__row">
          <div>
            <span>收听时长</span>
            <strong :class="comparison.minutes >= 0 ? 'is-up' : 'is-down'">
              {{ comparison.minutes >= 0 ? '+' : '' }}{{ comparison.minutes }} 分钟
            </strong>
          </div>
          <div>
            <span>学习天数</span>
            <strong :class="comparison.activeDays >= 0 ? 'is-up' : 'is-down'">
              {{ comparison.activeDays >= 0 ? '+' : '' }}{{ comparison.activeDays }} 天
            </strong>
          </div>
          <div>
            <span>完成课时</span>
            <strong :class="comparison.finished >= 0 ? 'is-up' : 'is-down'">
              {{ comparison.finished >= 0 ? '+' : '' }}{{ comparison.finished }} 节
            </strong>
          </div>
        </div>
      </section>

      <!-- 柱状 -->
      <section class="chart-card">
        <div class="chart-card__head">
          <h3>每日收听</h3>
          <span>日均 {{ report.avgMinutes }} 分钟</span>
        </div>
        <div class="chart">
          <div v-for="day in report.days" :key="day.date" class="chart__col">
            <span class="chart__value">{{ day.minutes || '' }}</span>
            <div class="chart__track">
              <div class="chart__bar" :style="{height: barHeight(day.minutes)}"/>
            </div>
            <span class="chart__label">{{ weekday(day.date) }}</span>
          </div>
        </div>
      </section>

      <!-- 课程完成度 -->
      <section class="course-card">
        <h3>课程完成度</h3>
        <ul v-if="report.curriculums.length" class="course-progress">
          <li v-for="item in report.curriculums" :key="item.curriculumId" class="course-progress__item"
              @click="goCurriculum(item.curriculumId)">
            <div class="course-progress__head">
              <span class="course-progress__title">{{ item.title }}</span>
              <span class="course-progress__count">{{ item.finishedItems }}/{{ item.totalItems }}</span>
            </div>
            <van-progress :percentage="item.percent" :show-pivot="false" stroke-width="5"
                          color="linear-gradient(90deg,#5ec2f2,#ee5b3f)"/>
          </li>
        </ul>
        <van-empty v-else description="本周还没有课程学习记录"/>
      </section>

      <!-- 成就徽章 -->
      <section class="badge-card">
        <h3>本周成就</h3>
        <div class="badge-grid">
          <div v-for="badge in badges" :key="badge.key" class="badge" :class="{'is-earned': badge.earned}">
            <van-icon :name="badge.icon" size="20"/>
            <span>{{ badge.name }}</span>
            <small>{{ badge.earned ? '已达成' : '未解锁' }}</small>
          </div>
        </div>
      </section>

      <div class="report-links">
        <button type="button" @click="goRecords">
          查看学习明细 <van-icon name="arrow" size="11"/>
        </button>
        <p>数据每天汇总一次，当天学习次日完整显示。</p>
      </div>
    </template>

    <van-empty v-else description="暂无学习数据，先去听一节课吧"/>

    <van-popup v-model:show="showGoal" position="bottom" round>
      <div class="goal-popup">
        <h3>每周学习目标</h3>
        <p>按每天的目标自动计算，本周共 {{ goalDraft * 7 }} 分钟。</p>
        <van-stepper v-model="goalDraft" :min="5" :max="180" :step="5" integer/>
        <van-button type="primary" block round @click="saveGoal">保存目标</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useLearnStore} from '@/stores/learn_store.ts'
import {currentUserId, fetchWeeklyReport} from '@/api/learn/learn_api.ts'
import type {WeeklyReport} from '@/models/learn.ts'
import {getDailyGoal, loadLearnPreferences, setDailyGoal} from '@/utils/learn_local.ts'

const router = useRouter()
const learnStore = useLearnStore()

const report = ref<WeeklyReport | null>(null)
const loading = ref(true)
const weekStart = ref<Date>(mondayOf(new Date()))
const prevReport = ref<WeeklyReport | null>(null)
const dailyGoal = ref(30)
const goalDraft = ref(30)
const showGoal = ref(false)

const weeklyTarget = computed(() => dailyGoal.value * 7)
const goalPercent = computed(() => {
  const minutes = report.value?.totalMinutes ?? 0
  return Math.min(100, Math.round((minutes * 100) / weeklyTarget.value))
})

const comparison = computed(() => {
  if (!report.value || !prevReport.value) return null
  return {
    minutes: report.value.totalMinutes - prevReport.value.totalMinutes,
    activeDays: report.value.activeDays - prevReport.value.activeDays,
    finished: report.value.itemsFinished - prevReport.value.itemsFinished,
  }
})

const badges = computed(() => {
  const data = report.value
  if (!data) return []
  return [
    {key: 'days', name: '学习达人', icon: 'calendar-o', earned: data.activeDays >= 5},
    {key: 'streak', name: '坚持之星', icon: 'fire-o', earned: data.streakDays >= 3},
    {key: 'minutes', name: '专注听众', icon: 'volume-o', earned: data.totalMinutes >= 100},
    {key: 'items', name: '通关小能手', icon: 'completed', earned: data.itemsFinished >= 5},
  ]
})

const goalTip = computed(() => {
  const left = weeklyTarget.value - (report.value?.totalMinutes ?? 0)
  if (left <= 0) return '本周目标已完成，继续保持！'
  return `距离本周目标还差 ${left} 分钟`
})

const rangeText = computed(() => {
  const start = weekStart.value
  const end = addDays(start, 6)
  return `${fmt(start, 'MM.DD')} - ${fmt(end, 'MM.DD')}`
})

const isCurrentWeek = computed(() => sameDay(weekStart.value, mondayOf(new Date())))

function mondayOf(date: Date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() === 0 ? 7 : d.getDay()
  d.setDate(d.getDate() - (day - 1))
  return d
}

function addDays(date: Date, days: number) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function fmt(date: Date, pattern: string) {
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return pattern.replace('MM', mm).replace('DD', dd)
}

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const weekday = (dateStr: string) => ['日', '一', '二', '三', '四', '五', '六'][new Date(dateStr).getDay()]

const barHeight = (minutes: number) => {
  const max = Math.max(...(report.value?.days.map(d => d.minutes) ?? [0]), 30)
  return `${Math.max(4, Math.round((minutes / max) * 100))}%`
}

const load = async () => {
  loading.value = true
  try {
    await learnStore.loadChildren()
    try {
      await loadLearnPreferences(currentUserId(), learnStore.children)
    } catch (e) {
      // 偏好加载失败时仍展示报告
    }
    const childId = learnStore.currentChild?.id
    if (!childId) {
      report.value = null
      prevReport.value = null
      return
    }
    dailyGoal.value = getDailyGoal(childId)
    goalDraft.value = dailyGoal.value
    const [current, previous] = await Promise.all([
      fetchWeeklyReport(childId, isoDate(weekStart.value)),
      fetchWeeklyReport(childId, isoDate(addDays(weekStart.value, -7))),
    ])
    report.value = current
    prevReport.value = previous
  } catch (e) {
    showToast('报告加载失败')
    report.value = null
    prevReport.value = null
  } finally {
    loading.value = false
  }
}

const shiftWeek = (delta: number) => {
  weekStart.value = addDays(weekStart.value, delta * 7)
  load()
}

const saveGoal = async () => {
  const childId = learnStore.currentChild?.id
  const uid = currentUserId()
  if (!childId || !uid) return
  try {
    dailyGoal.value = await setDailyGoal(uid, childId, goalDraft.value)
    showGoal.value = false
    showToast('目标已更新')
  } catch (e) {
    showToast('目标保存失败，请稍后重试')
  }
}

const goCurriculum = (id: number) => router.push({path: `/learn/curriculum/${id}`})
const goRecords = () => router.push({path: '/learn/records'})

onMounted(load)
</script>

<style lang="scss" scoped>
.report-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: var(--body-bg, #f5f6f8);
}

.week-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  padding: 0.55rem 0;

  span {
    font-size: 0.78rem;
    color: #28303c;
    font-weight: 600;
  }

  &__btn {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    border: none;
    background: #fff;
    color: #5b6472;
    display: flex;
    align-items: center;
    justify-content: center;

    &:disabled {
      opacity: 0.35;
    }
  }
}

.loading-wrap {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.4rem;
  margin: 0 0.6rem;
}

.metric {
  background: #fff;
  border-radius: 0.7rem;
  padding: 0.5rem 0.15rem;
  text-align: center;

  strong {
    display: block;
    font-size: 1.05rem;
    font-weight: 700;
    color: #ee5b3f;
  }

  span {
    font-size: 0.62rem;
    color: #8a94a6;
  }
}

.chart-card,
.course-card {
  margin: 0.55rem 0.6rem 0;
  padding: 0.65rem 0.7rem 0.55rem;
  background: #fff;
  border-radius: 0.8rem;

  h3 {
    font-size: 0.78rem;
    margin: 0;
    color: #1f2530;
  }
}

.chart-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 0.5rem;

  span {
    font-size: 0.64rem;
    color: #9aa4b4;
  }
}

.chart {
  display: flex;
  justify-content: space-between;
  height: 6.4rem;

  &__col {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.15rem;
  }

  &__value {
    font-size: 0.58rem;
    color: #9aa4b4;
    height: 0.7rem;
  }

  &__track {
    flex: 1;
    width: 0.55rem;
    background: #f2f5fa;
    border-radius: 0.3rem;
    display: flex;
    align-items: flex-end;
    overflow: hidden;
  }

  &__bar {
    width: 100%;
    border-radius: 0.3rem;
    background: linear-gradient(180deg, #7ed0f5, #ee5b3f);
    transition: height 0.3s ease;
  }

  &__label {
    font-size: 0.62rem;
    color: #8a94a6;
  }
}

.course-progress {
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;

  &__item {
    padding: 0.4rem 0 0.5rem;

    & + & {
      border-top: 1px solid #f2f4f7;
    }
  }

  &__head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 0.25rem;
  }

  &__title {
    font-size: 0.74rem;
    color: #28303c;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__count {
    font-size: 0.66rem;
    color: #ee5b3f;
    margin-left: 0.4rem;
  }
}

.tip {
  margin: 0.6rem 0.7rem 0;
  font-size: 0.62rem;
  color: #a3adbb;
  text-align: center;
}

.goal-card,
.compare-card,
.badge-card {
  margin: 0.55rem 0.6rem 0;
  padding: 0.65rem 0.7rem;
  background: #fff;
  border-radius: 0.8rem;

  h3 {
    margin: 0;
    font-size: 0.78rem;
    color: #1f2530;
  }
}

.goal-card {
  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 0.45rem;

    p {
      margin: 0.18rem 0 0;
      font-size: 0.66rem;
      color: #9aa4b4;
    }

    button {
      display: flex;
      align-items: center;
      gap: 0.15rem;
      border: none;
      border-radius: 1rem;
      padding: 0.22rem 0.5rem;
      background: rgba(255, 122, 69, 0.1);
      color: #e96b32;
      font-size: 0.64rem;
    }
  }

  &__tip {
    margin: 0.42rem 0 0;
    font-size: 0.62rem;
    color: #a3adbb;
  }
}

.compare-card {
  &__row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
    margin-top: 0.55rem;

    div {
      background: #f7f9fc;
      border-radius: 0.6rem;
      padding: 0.45rem 0.2rem;
      text-align: center;
    }

    span {
      display: block;
      font-size: 0.62rem;
      color: #9aa4b4;
    }

    strong {
      display: block;
      margin-top: 0.18rem;
      font-size: 0.72rem;

      &.is-up {
        color: #e2534f;
      }

      &.is-down {
        color: #2f9e6d;
      }
    }
  }
}

.badge-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.4rem;
  margin-top: 0.55rem;
}

.badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.5rem 0.15rem;
  border-radius: 0.7rem;
  background: #f7f9fc;
  color: #b6bfcc;

  span {
    font-size: 0.62rem;
    color: #7b8595;
  }

  small {
    font-size: 0.58rem;
  }

  &.is-earned {
    background: rgba(255, 178, 46, 0.12);
    color: #e58a1f;

    span {
      color: #a96b17;
    }
  }
}

.report-links {
  margin: 0.7rem 0.7rem 0;
  text-align: center;

  button {
    border: none;
    background: transparent;
    color: #ee5b3f;
    font-size: 0.7rem;
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
  }

  p {
    margin: 0.35rem 0 0;
    font-size: 0.62rem;
    color: #a3adbb;
  }
}

.goal-popup {
  padding: 1rem 0.9rem calc(1rem + env(safe-area-inset-bottom));
  text-align: center;

  h3 {
    margin: 0;
    font-size: 0.88rem;
    color: #1f2530;
  }

  p {
    margin: 0.3rem 0 0.8rem;
    font-size: 0.68rem;
    color: #9aa4b4;
  }

  :deep(.van-stepper) {
    justify-content: center;
    margin-bottom: 1rem;
  }
}
</style>
