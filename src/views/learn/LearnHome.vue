<template>
  <div class="learn-page">
    <HeaderTop go-back="true" variant="light" head-title="儿童学习" go-back-url="/home/recommend">
      <template #actions>
        <van-icon name="notes-o" @click="goRecords"/>
        <van-icon name="coupon-o" @click="goEntitlements"/>
      </template>
    </HeaderTop>

    <!-- 孩子卡片 -->
    <section class="child-card" :class="{'child-card--empty': !currentChild}">
      <template v-if="currentChild">
        <div class="child-card__avatar">
          <van-image
              v-if="currentChild.avatar && !isPresetAvatar(currentChild.avatar)"
              :src="currentChild.avatar"
              round
              width="100%"
              height="100%"
          />
          <van-icon v-else :name="avatarIcon(currentChild.avatar)" size="26" color="#fff"/>
        </div>
        <div class="child-card__meta">
          <h2>{{ currentChild.nickname }}</h2>
          <p>{{ ageLabel(currentChild.ageBand) }}<template v-if="currentChild.grade"> · {{ currentChild.grade }}</template></p>
        </div>
        <button class="child-card__switch" type="button" @click="showChildSheet = true">
          切换<van-icon name="arrow-down" size="10"/>
        </button>
      </template>

      <template v-else>
        <div class="child-card__empty">
          <van-icon name="friends-o" size="24" color="#fff"/>
          <div>
            <h2>先建一个小档案</h2>
            <p>按年龄和分级推荐内容，学习记录才能留住</p>
          </div>
        </div>
        <van-button type="primary" size="small" round @click="goCreateChild">去建档</van-button>
      </template>
    </section>

    <!-- 本周概览 -->
    <section class="stat-row">
      <div class="stat" @click="goReport">
        <strong>{{ report ? report.totalMinutes : 0 }}<i>分钟</i></strong>
        <span>本周收听</span>
      </div>
      <div class="stat" @click="goReport">
        <strong>{{ report ? report.streakDays : 0 }}<i>天</i></strong>
        <span>连续学习</span>
      </div>
      <div class="stat" @click="goReport">
        <strong>{{ report ? report.itemsFinished : 0 }}<i>节</i></strong>
        <span>完成课时</span>
      </div>
    </section>
    <div class="report-link" @click="goReport">
      <span>看本周学习报告</span>
      <van-icon name="arrow" size="12"/>
    </div>

    <!-- 常用入口 -->
    <div class="quick-grid">
      <button type="button" @click="goRecords">
        <van-icon name="notes-o" size="18"/>
        <span>学习记录</span>
      </button>
      <button type="button" @click="goEntitlements">
        <van-icon name="coupon-o" size="18"/>
        <span>我的权益</span>
      </button>
      <button type="button" @click="goChildForm">
        <van-icon name="friends-o" size="18"/>
        <span>孩子档案</span>
      </button>
    </div>

    <!-- 今日目标 -->
    <section v-if="currentChild" class="goal-card">
      <div class="goal-card__head">
        <div>
          <h3>今日小目标</h3>
          <p>今天已听 {{ todayMinutes }} 分钟</p>
        </div>
        <button type="button" @click="openGoal">
          目标 {{ dailyGoal }} 分钟
          <van-icon name="edit" size="11"/>
        </button>
      </div>
      <van-progress
          :percentage="goalPercent"
          :show-pivot="false"
          stroke-width="7"
          color="linear-gradient(90deg,#ffb457,#ff7a45)"
      />
      <p class="goal-card__tip">{{ goalTip }}</p>
    </section>

    <!-- 继续上次学习 -->
    <section v-if="continueItem" class="continue-card" @click="goContinue">
      <div class="continue-card__icon">
        <van-icon name="play-circle-o" size="24"/>
      </div>
      <div class="continue-card__body">
        <span>继续上次学习</span>
        <h3>{{ continueItem.title }}</h3>
        <p>{{ continueItem.courseTitle }} · 已听 {{ Math.round(continueItem.positionMs / 1000) }} 秒</p>
      </div>
      <van-icon name="arrow" size="14" color="#c2cad6"/>
    </section>

    <!-- 年龄段 -->
    <div class="age-chips">
      <button
          v-for="item in ageOptions"
          :key="item.value"
          type="button"
          class="age-chips__item"
          :class="{'is-active': ageBand === item.value}"
          @click="ageBand = item.value"
      >{{ item.label }}</button>
    </div>

    <!-- 搜索与筛选 -->
    <div class="filter-bar">
      <van-search v-model="keyword" placeholder="搜索课程名称或主题" shape="round" background="transparent"/>
      <div class="filter-tabs">
        <button
            v-for="tab in courseTabs"
            :key="tab.value"
            type="button"
            :class="{'is-active': courseTab === tab.value}"
            @click="courseTab = tab.value"
        >{{ tab.label }}</button>
      </div>
    </div>

    <!-- 课程列表 -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div v-if="loading" class="loading-wrap">
        <van-loading size="20" vertical>加载课程…</van-loading>
      </div>

      <div v-else-if="filteredCurriculums.length" class="course-list">
        <article v-for="item in filteredCurriculums" :key="item.id" class="course-item" @click="goDetail(item)">
          <div class="course-item__cover">
            <van-image :src="item.coverUrl" fit="cover" width="100%" height="100%">
              <template #error>
                <div class="cover-fallback"><van-icon name="bookmark-o" size="20"/></div>
              </template>
            </van-image>
            <span v-if="item.freeItemCount" class="course-item__free">前{{ item.freeItemCount }}节免费</span>
            <button
                type="button"
                class="course-item__favorite"
                :class="{'is-active': isFavoriteId(item.id)}"
                :aria-label="isFavoriteId(item.id) ? '取消收藏' : '收藏课程'"
                @click.stop="onFavorite(item)"
            >
              <van-icon :name="isFavoriteId(item.id) ? 'star' : 'star-o'" size="13"/>
            </button>
          </div>
          <div class="course-item__body">
            <h3>{{ item.title }}</h3>
            <p class="course-item__sub">{{ item.subtitle || '分级课程 · 边听边学' }}</p>
            <p class="course-item__meta">
              <span>{{ item.totalItems }} 节</span>
              <span v-if="item.totalDurationSec">{{ Math.round(item.totalDurationSec / 60) }} 分钟</span>
              <span v-if="item.levelCode">{{ item.levelCode }}</span>
            </p>
          </div>
          <van-icon name="arrow" class="course-item__arrow" size="14"/>
        </article>
      </div>

      <van-empty v-else description="这个年龄段还没有课程，换个年龄段试试"/>
    </van-pull-refresh>

    <!-- 孩子切换 -->
    <van-action-sheet
        v-model:show="showChildSheet"
        :actions="childActions"
        cancel-text="取消"
        close-on-click-action
        @select="onSelectChild"
    >
      <template #description>
        <span class="sheet-desc">选择要学习的孩子</span>
      </template>
    </van-action-sheet>

    <!-- 每日目标 -->
    <van-popup v-model:show="showGoal" position="bottom" round>
      <div class="goal-popup">
        <h3>每天想听多久？</h3>
        <p>按孩子当前节奏设定，随时可以调整。</p>
        <van-stepper v-model="goalDraft" :min="5" :max="180" :step="5" integer/>
        <van-button type="primary" block round @click="saveGoal">保存目标</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useLearnStore} from '@/stores/learn_store.ts'
import {
  currentUserId,
  fetchCurriculums,
  fetchCurriculumDetail,
  fetchRecent,
  fetchWeeklyReport
} from '@/api/learn/learn_api.ts'
import {AGE_BANDS, type Curriculum, type WeeklyReport} from '@/models/learn.ts'
import {
  getDailyGoal,
  getFavoriteIds,
  isFavorite,
  loadLearnPreferences,
  onFavoritesChange,
  setDailyGoal,
  toggleFavorite
} from '@/utils/learn_local.ts'

const router = useRouter()
const learnStore = useLearnStore()

const curriculums = ref<Curriculum[]>([])
const report = ref<WeeklyReport | null>(null)
const ageBand = ref('3-6')
// 除了年龄段，多给一个「全部」，避免某个年龄段暂时没课时看到空页
const ageOptions = [{value: '', label: '全部'}, ...AGE_BANDS]
const loading = ref(false)
const refreshing = ref(false)
const showChildSheet = ref(false)

const keyword = ref('')
const courseTab = ref<'all' | 'free' | 'favorite'>('all')
const courseTabs = [
  {value: 'all', label: '全部课程'},
  {value: 'free', label: '含免费'},
  {value: 'favorite', label: '我的收藏'},
] as const
const favoriteIds = ref<number[]>([])
const dailyGoal = ref(30)
const goalDraft = ref(30)
const showGoal = ref(false)
const continueItem = ref<{
  curriculumId: number
  itemId: number
  title: string
  courseTitle: string
  positionMs: number
} | null>(null)

const currentChild = computed(() => learnStore.currentChild)
const userId = computed(() => currentUserId())

const filteredCurriculums = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  return curriculums.value.filter(item => {
    if (courseTab.value === 'free' && !item.freeItemCount) return false
    if (courseTab.value === 'favorite' && !favoriteIds.value.includes(item.id)) return false
    if (!text) return true
    return [item.title, item.subtitle, item.levelCode, item.code]
        .some(v => String(v || '').toLowerCase().includes(text))
  })
})

const todayMinutes = computed(() => {
  const today = new Date()
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return report.value?.days.find(d => d.date === key)?.minutes ?? 0
})

const goalPercent = computed(() => {
  if (!dailyGoal.value) return 0
  return Math.min(100, Math.round((todayMinutes.value * 100) / dailyGoal.value))
})

const goalTip = computed(() => {
  if (goalPercent.value >= 100) return '今天的目标完成啦，明天继续保持！'
  if (todayMinutes.value > 0) return `再听 ${Math.max(1, dailyGoal.value - todayMinutes.value)} 分钟就完成今日目标`
  return '听一节课，就能点亮今天的学习记录'
})

const childActions = computed(() => [
  ...learnStore.children.map(c => ({name: c.nickname, subname: ageLabel(c.ageBand), id: c.id})),
  {name: '+ 新建孩子档案', id: 'new'},
  ...(currentChild.value?.id ? [{name: '编辑当前档案', id: 'edit'}] : []),
])

const ageLabel = (band?: string) => AGE_BANDS.find(b => b.value === band)?.label ?? '未设置年龄'

const presetAvatars = ['smile-o', 'star-o', 'like-o', 'music-o']
const isPresetAvatar = (avatar?: string) => Boolean(avatar && presetAvatars.includes(avatar))
const avatarIcon = (avatar?: string) => isPresetAvatar(avatar) ? avatar! : 'smile-o'

const loadCourses = async () => {
  loading.value = true
  try {
    curriculums.value = await fetchCurriculums({
      ageBand: ageBand.value || undefined,
      status: 1,
      pageNum: 1,
      pageSize: 30,
    })
  } catch (e) {
    showToast('课程加载失败，请稍后重试')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadReport = async () => {
  if (!currentChild.value?.id) {
    report.value = null
    return
  }
  try {
    report.value = await fetchWeeklyReport(currentChild.value.id)
  } catch (e) {
    report.value = null
  }
}

const loadContinue = async () => {
  const childId = currentChild.value?.id
  if (!childId) {
    continueItem.value = null
    return
  }
  try {
    const recent = await fetchRecent(childId, 10)
    const hit = recent.find(row => row.curriculumId && row.itemId)
    if (!hit?.curriculumId || !hit.itemId) {
      continueItem.value = null
      return
    }
    const detail = await fetchCurriculumDetail(hit.curriculumId, childId)
    const lesson = detail?.units.flatMap(group => group.items).find(i => i.id === hit.itemId)
    continueItem.value = {
      curriculumId: Number(hit.curriculumId),
      itemId: Number(hit.itemId),
      title: lesson?.title || `第 ${hit.itemId} 课时`,
      courseTitle: detail?.curriculum.title || '上次学习',
      positionMs: Number(hit.positionMs || 0),
    }
  } catch (e) {
    continueItem.value = null
  }
}

const loadFavorites = () => {
  favoriteIds.value = getFavoriteIds(userId.value)
}

const onRefresh = async () => {
  await Promise.all([loadCourses(), loadReport(), loadContinue()])
  loadFavorites()
}

const onSelectChild = (action: {id?: number | string; name: string}) => {
  if (action.id === 'new') {
    goCreateChild()
    return
  }
  if (action.id === 'edit') {
    if (currentChild.value?.id) router.push({path: `/learn/child/${currentChild.value.id}`})
    return
  }
  if (typeof action.id === 'number') {
    learnStore.selectChild(action.id)
  }
}

const goCreateChild = () => router.push({path: '/learn/child/new'})
const goReport = () => router.push({path: '/learn/report'})
const goDetail = (item: Curriculum) => router.push({path: `/learn/curriculum/${item.id}`})
const goRecords = () => router.push({path: '/learn/records'})
const goEntitlements = () => router.push({path: '/learn/entitlements'})
const goChildForm = () => {
  if (currentChild.value?.id) {
    router.push({path: `/learn/child/${currentChild.value.id}`})
  } else {
    goCreateChild()
  }
}
const goContinue = () => {
  if (!continueItem.value) return
  router.push({
    path: `/learn/curriculum/${continueItem.value.curriculumId}`,
    query: {focusItemId: String(continueItem.value.itemId)},
  })
}

const isFavoriteId = (id: number) => favoriteIds.value.includes(id)

const onFavorite = async (item: Curriculum) => {
  try {
    const added = await toggleFavorite(userId.value, item.id)
    favoriteIds.value = getFavoriteIds(userId.value)
    showToast(added ? '已加入收藏' : '已取消收藏')
  } catch (e) {
    showToast('收藏保存失败，请稍后重试')
  }
}

const openGoal = () => {
  goalDraft.value = dailyGoal.value
  showGoal.value = true
}

const saveGoal = async () => {
  if (!currentChild.value?.id || !userId.value) return
  try {
    dailyGoal.value = await setDailyGoal(userId.value, currentChild.value.id, goalDraft.value)
    showGoal.value = false
    showToast('目标已更新')
  } catch (e) {
    showToast('目标保存失败，请稍后重试')
  }
}

let stopFavoritesListener: (() => void) | null = null

onMounted(async () => {
  stopFavoritesListener = onFavoritesChange(() => {
    favoriteIds.value = getFavoriteIds(userId.value)
  })
  await learnStore.loadChildren()
  try {
    await loadLearnPreferences(userId.value, learnStore.children)
  } catch (e) {
    showToast('学习偏好加载失败')
  }
  favoriteIds.value = getFavoriteIds(userId.value)
  // 默认跟随当前孩子的年龄段
  if (currentChild.value?.ageBand) ageBand.value = currentChild.value.ageBand as string
  if (currentChild.value?.id) dailyGoal.value = getDailyGoal(currentChild.value.id)
  await onRefresh()
})

onUnmounted(() => {
  stopFavoritesListener?.()
})

watch(currentChild, (child) => {
  if (child?.ageBand && child.ageBand !== ageBand.value) {
    ageBand.value = child.ageBand
  }
  dailyGoal.value = getDailyGoal(child?.id)
  loadReport()
  loadContinue()
})

watch(ageBand, () => loadCourses())
</script>

<style lang="scss" scoped>
.learn-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: var(--body-bg, #f5f6f8);
}

.child-card {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.55rem 0.6rem 0;
  padding: 0.75rem 0.8rem;
  border-radius: 0.9rem;
  background: linear-gradient(135deg, #5ec2f2 0%, #3d8ef0 100%);
  box-shadow: 0 0.2rem 0.7rem rgba(56, 138, 226, 0.25);
  color: #fff;

  &--empty {
    background: linear-gradient(135deg, #9aa8bd 0%, #6d7c93 100%);
    justify-content: space-between;
  }

  &__avatar {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.22);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
  }

  &__meta {
    flex: 1;
    min-width: 0;

    h2 {
      font-size: 0.95rem;
      font-weight: 600;
      margin: 0;
    }

    p {
      margin: 0.15rem 0 0;
      font-size: 0.7rem;
      opacity: 0.85;
    }
  }

  &__switch {
    border: none;
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 0.7rem;
    padding: 0.25rem 0.55rem;
    border-radius: 1rem;
    display: flex;
    align-items: center;
    gap: 0.15rem;
  }

  &__empty {
    display: flex;
    align-items: center;
    gap: 0.5rem;

    h2 {
      font-size: 0.85rem;
      margin: 0;
      font-weight: 600;
    }

    p {
      margin: 0.2rem 0 0;
      font-size: 0.68rem;
      opacity: 0.85;
    }
  }
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.45rem;
  margin: 0.55rem 0.6rem 0;
}

.stat {
  background: var(--module-bg, #fff);
  border-radius: 0.75rem;
  padding: 0.55rem 0.3rem 0.45rem;
  text-align: center;
  box-shadow: 0 0.1rem 0.4rem rgba(0, 0, 0, 0.04);

  strong {
    display: block;
    font-size: 1.15rem;
    font-weight: 700;
    color: #2a6fd6;

    i {
      font-size: 0.62rem;
      font-style: normal;
      margin-left: 0.1rem;
      color: #8a94a6;
      font-weight: 400;
    }
  }

  span {
    font-size: 0.66rem;
    color: #8a94a6;
  }
}

.report-link {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.15rem;
  margin: 0.35rem 0.7rem 0;
  font-size: 0.7rem;
  color: #2a6fd6;
}

.age-chips {
  display: flex;
  gap: 0.4rem;
  padding: 0.5rem 0.6rem 0.2rem;
  overflow-x: auto;

  &__item {
    flex-shrink: 0;
    border: 1px solid transparent;
    background: var(--module-bg, #fff);
    color: #5b6472;
    font-size: 0.72rem;
    padding: 0.28rem 0.65rem;
    border-radius: 1rem;

    &.is-active {
      background: rgba(42, 111, 214, 0.1);
      color: #2a6fd6;
      border-color: rgba(42, 111, 214, 0.3);
      font-weight: 600;
    }
  }
}

.loading-wrap {
  display: flex;
  justify-content: center;
  padding: 1.2rem 0;
}

.course-list {
  padding: 0.5rem 0.6rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.course-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  background: var(--module-bg, #fff);
  border-radius: 0.8rem;
  padding: 0.55rem;
  box-shadow: 0 0.1rem 0.45rem rgba(0, 0, 0, 0.04);

  &__cover {
    position: relative;
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 0.6rem;
    overflow: hidden;
    flex-shrink: 0;
    background: #eef2f8;
  }

  &__free {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    text-align: center;
    font-size: 0.58rem;
    color: #fff;
    background: rgba(42, 111, 214, 0.8);
    padding: 0.08rem 0;
  }

  &__body {
    flex: 1;
    min-width: 0;

    h3 {
      font-size: 0.85rem;
      font-weight: 600;
      margin: 0;
      color: #1f2530;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__sub {
    margin: 0.18rem 0 0;
    font-size: 0.7rem;
    color: #7b8595;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    display: flex;
    gap: 0.45rem;
    margin: 0.28rem 0 0;
    font-size: 0.64rem;
    color: #9aa4b4;
  }

  &__arrow {
    color: #c2cad6;
    flex-shrink: 0;
  }
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #b9c4d4;
}

.sheet-desc {
  font-size: 0.72rem;
  color: #8a94a6;
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.45rem;
  margin: 0.6rem 0.6rem 0;

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.22rem;
    padding: 0.55rem 0.2rem;
    border: none;
    border-radius: 0.75rem;
    background: var(--module-bg, #fff);
    color: #2a6fd6;
    box-shadow: 0 0.1rem 0.4rem rgba(0, 0, 0, 0.04);

    span {
      font-size: 0.66rem;
      color: #5b6472;
    }

    &:active {
      transform: scale(0.98);
    }
  }
}

.goal-card {
  margin: 0.55rem 0.6rem 0;
  padding: 0.65rem 0.7rem 0.55rem;
  background: var(--module-bg, #fff);
  border-radius: 0.8rem;
  box-shadow: 0 0.1rem 0.4rem rgba(0, 0, 0, 0.04);

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.78rem;
      color: #1f2530;
    }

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
      padding: 0.24rem 0.5rem;
      background: rgba(255, 122, 69, 0.1);
      color: #e96b32;
      font-size: 0.64rem;
    }
  }

  &__tip {
    margin: 0.42rem 0 0;
    font-size: 0.64rem;
    color: #9aa4b4;
  }
}

.continue-card {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.55rem 0.6rem 0;
  padding: 0.6rem 0.7rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, #fff8ef 0%, #fff 100%);
  border: 1px solid rgba(255, 147, 61, 0.2);

  &__icon {
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 50%;
    background: rgba(255, 122, 69, 0.12);
    color: #ff7a45;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__body {
    flex: 1;
    min-width: 0;

    span {
      font-size: 0.62rem;
      color: #e96b32;
    }

    h3 {
      margin: 0.12rem 0 0;
      font-size: 0.8rem;
      font-weight: 600;
      color: #1f2530;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    p {
      margin: 0.18rem 0 0;
      font-size: 0.64rem;
      color: #9aa4b4;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.filter-bar {
  padding: 0.45rem 0.6rem 0;

  :deep(.van-search) {
    padding: 0;
    background: transparent;
  }

  :deep(.van-search__content) {
    background: var(--module-bg, #fff);
    border-radius: 1rem;
  }
}

.filter-tabs {
  display: flex;
  gap: 0.4rem;
  margin-top: 0.35rem;

  button {
    border: 1px solid transparent;
    background: var(--module-bg, #fff);
    color: #7b8595;
    font-size: 0.68rem;
    padding: 0.24rem 0.6rem;
    border-radius: 1rem;

    &.is-active {
      border-color: rgba(42, 111, 214, 0.25);
      background: rgba(42, 111, 214, 0.08);
      color: #2a6fd6;
      font-weight: 600;
    }
  }
}

.course-item__favorite {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  width: 1.35rem;
  height: 1.35rem;
  border: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.35);
  color: #fff;

  &.is-active {
    background: rgba(255, 178, 46, 0.9);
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