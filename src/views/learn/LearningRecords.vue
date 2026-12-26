<template>
  <div class="records-page">
    <HeaderTop go-back="true" variant="light" head-title="学习记录" go-back-fallback="/learn">
      <template #actions>
        <van-icon name="chart-o" @click="goReport"/>
      </template>
    </HeaderTop>

    <div v-if="children.length > 1" class="child-switch">
      <button
          v-for="child in children"
          :key="child.id"
          type="button"
          :class="{'is-active': child.id === currentChildId}"
          @click="selectChild(child.id)"
      >{{ child.nickname }}</button>
    </div>

    <section class="summary-grid">
      <div class="summary">
        <strong>{{ summary.minutes }}</strong>
        <span>累计分钟</span>
      </div>
      <div class="summary">
        <strong>{{ summary.finished }}</strong>
        <span>完成课时</span>
      </div>
      <div class="summary">
        <strong>{{ summary.plays }}</strong>
        <span>播放次数</span>
      </div>
    </section>

    <div v-if="loading" class="loading-wrap">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <template v-else-if="rows.length">
      <section v-for="group in groupedRows" :key="group.date" class="day-group">
        <h3 class="day-group__title">{{ dayLabel(group.date) }}</h3>
        <article
            v-for="row in group.rows"
            :key="`${row.itemId}-${row.lastListenTime || ''}`"
            class="record-item"
            @click="goDetail(row)"
        >
          <div class="record-item__icon">
            <van-icon :name="row.finished ? 'completed' : 'volume-o'" size="16"/>
          </div>
          <div class="record-item__body">
            <h4>{{ row.lessonTitle || `第 ${row.itemId} 课时` }}</h4>
            <p>{{ row.courseTitle || '课程' }} · {{ formatTime(row.lastListenTime) }}</p>
            <div class="record-item__meta">
              <span>收听 {{ Math.round((row.listenSec || 0) / 60) }} 分钟</span>
              <span v-if="row.playCount">播放 {{ row.playCount }} 次</span>
              <span v-if="row.replayCount">复读 {{ row.replayCount }} 次</span>
              <span v-if="row.finished" class="is-done">已完成</span>
            </div>
          </div>
          <van-icon name="arrow" size="13" color="#c2cad6"/>
        </article>
      </section>
      <p class="tip">仅展示最近 50 条学习记录</p>
    </template>

    <van-empty v-else description="还没有学习记录，去听一节课吧">
      <van-button type="primary" size="small" round @click="goLearn">去学习</van-button>
    </van-empty>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useLearnStore} from '@/stores/learn_store.ts'
import {fetchCurriculumDetail, fetchRecent} from '@/api/learn/learn_api.ts'
import type {Progress} from '@/models/learn.ts'

interface RecordRow extends Progress {
  courseTitle?: string
  lessonTitle?: string
}

interface DayGroup {
  date: string
  rows: RecordRow[]
}

const router = useRouter()
const learnStore = useLearnStore()

const rows = ref<RecordRow[]>([])
const loading = ref(true)

const children = computed(() => learnStore.children)
const currentChildId = computed(() => learnStore.currentChild?.id)

const summary = computed(() => ({
  minutes: Math.round(rows.value.reduce((sum, r) => sum + (r.listenSec || 0), 0) / 60),
  finished: rows.value.filter(r => r.finished === 1).length,
  plays: rows.value.reduce((sum, r) => sum + (r.playCount || 0), 0),
}))

const groupedRows = computed<DayGroup[]>(() => {
  const groups = new Map<string, RecordRow[]>()
  rows.value.forEach(row => {
    const date = (row.lastListenTime || '').slice(0, 10) || '未知日期'
    const list = groups.get(date) ?? []
    list.push(row)
    groups.set(date, list)
  })
  return Array.from(groups, ([date, list]) => ({date, rows: list}))
      .sort((a, b) => b.date.localeCompare(a.date))
})

const formatTime = (value?: string) => {
  if (!value) return '时间未知'
  return value.replace('T', ' ').slice(5, 16)
}

const dayLabel = (date: string) => {
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  if (date === todayKey) return '今天'
  if (date === yesterdayKey) return '昨天'
  return date
}

const load = async () => {
  loading.value = true
  try {
    await learnStore.loadChildren()
    const childId = currentChildId.value
    if (!childId) {
      rows.value = []
      return
    }
    const recent = await fetchRecent(childId, 50)
    const curriculumIds = Array.from(new Set(
        recent.map(r => r.curriculumId).filter((id): id is number => Boolean(id))
    ))
    const details = await Promise.all(curriculumIds.map(async id => {
      try {
        return await fetchCurriculumDetail(id, childId)
      } catch (e) {
        return null
      }
    }))
    const detailMap = new Map(details.filter(Boolean).map(d => [d!.curriculum.id, d!]))

    rows.value = recent.map(row => {
      const detail = row.curriculumId ? detailMap.get(Number(row.curriculumId)) : undefined
      const lesson = detail?.units.flatMap(g => g.items).find(i => i.id === row.itemId)
      return {
        ...row,
        courseTitle: detail?.curriculum.title,
        lessonTitle: lesson?.title,
      }
    })
  } catch (e) {
    rows.value = []
    showToast('学习记录加载失败')
  } finally {
    loading.value = false
  }
}

const selectChild = (id?: number) => {
  if (id) learnStore.selectChild(id)
}

const goDetail = (row: RecordRow) => {
  if (!row.curriculumId) {
    showToast('这条记录没有关联课程')
    return
  }
  router.push({
    path: `/learn/curriculum/${row.curriculumId}`,
    query: row.itemId ? {focusItemId: String(row.itemId)} : {},
  })
}

const goReport = () => router.push({path: '/learn/report'})
const goLearn = () => router.push({path: '/learn'})

onMounted(load)
watch(currentChildId, () => load())
</script>

<style lang="scss" scoped>
.records-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: var(--body-bg, #f5f6f8);
}

.child-switch {
  display: flex;
  gap: 0.4rem;
  padding: 0.55rem 0.6rem 0;
  overflow-x: auto;

  button {
    flex-shrink: 0;
    border: 1px solid transparent;
    background: var(--module-bg, #fff);
    color: #7b8595;
    font-size: 0.7rem;
    padding: 0.28rem 0.7rem;
    border-radius: 1rem;

    &.is-active {
      border-color: rgba(42, 111, 214, 0.25);
      background: rgba(42, 111, 214, 0.08);
      color: #ee5b3f;
      font-weight: 600;
    }
  }
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.45rem;
  margin: 0.55rem 0.6rem 0;
}

.summary {
  background: var(--module-bg, #fff);
  border-radius: 0.75rem;
  padding: 0.55rem 0.3rem;
  text-align: center;

  strong {
    display: block;
    font-size: 1.05rem;
    color: #ee5b3f;
  }

  span {
    font-size: 0.64rem;
    color: #9aa4b4;
  }
}

.loading-wrap {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.day-group {
  margin: 0.65rem 0.6rem 0;
}

.day-group__title {
  margin: 0 0 0.35rem 0.15rem;
  font-size: 0.72rem;
  color: #7b8595;
  font-weight: 600;
}

.record-item {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.6rem 0.65rem;
  background: var(--module-bg, #fff);
  border-radius: 0.75rem;
  box-shadow: 0 0.1rem 0.4rem rgba(0, 0, 0, 0.04);

  & + & {
    margin-top: 0.4rem;
  }

  &__icon {
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 50%;
    background: rgba(42, 111, 214, 0.08);
    color: #ee5b3f;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__body {
    flex: 1;
    min-width: 0;

    h4 {
      margin: 0;
      font-size: 0.78rem;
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
    }
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: 0.3rem;

    span {
      font-size: 0.6rem;
      color: #8a94a6;
      background: #f5f7fa;
      border-radius: 0.4rem;
      padding: 0.1rem 0.32rem;
    }

    .is-done {
      background: rgba(47, 158, 109, 0.1);
      color: #2f9e6d;
    }
  }
}

.tip {
  margin: 0.7rem 0.7rem 0;
  text-align: center;
  font-size: 0.62rem;
  color: #a3adbb;
}
</style>

