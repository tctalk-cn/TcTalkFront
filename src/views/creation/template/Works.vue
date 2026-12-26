<template>
  <div class="template-works">
    <HeaderTop go-back="true" head-title="我的成片" go-back-fallback="/creative/center/myTemplate"/>

    <div class="works-filter">
      <button
          v-for="item in filters"
          :key="item.value === null ? 'all' : item.value"
          type="button"
          class="filter-chip"
          :class="{'filter-chip--active': status === item.value}"
          @click="onFilterChange(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="loadData('load')"
      >
        <div v-if="list.length" class="works-list">
          <article v-for="item in list" :key="item.jobNo" class="work-card">
            <button type="button" class="work-card__cover" @click="openPlayer(item)">
              <van-image v-if="item.outputCoverUrl" :src="item.outputCoverUrl" fit="cover" width="100%" height="100%"/>
              <div v-else class="work-card__cover-fallback">{{ jobStatusText(item.status) }}</div>
              <van-icon v-if="item.status === RenderJobStatus.SUCCESS" class="work-card__play" name="play-circle-o" size="26"/>
              <span class="work-card__duration">{{ durationText(item.durationMs) }}</span>
            </button>

            <div class="work-card__body">
              <div class="work-card__head">
                <span class="work-card__no">{{ item.jobNo }}</span>
                <span class="work-card__status" :class="statusClass(item.status)">{{ jobStatusText(item.status) }}</span>
              </div>
              <p class="work-card__meta">
                模板 #{{ item.templateId }} · v{{ item.templateVersion }}
              </p>
              <p v-if="item.status === RenderJobStatus.RENDERING" class="work-card__progress">
                <van-progress :percentage="item.progress || 0" :show-pivot="false" stroke-width="4" color="#ee5b3f"/>
              </p>
              <p v-if="item.failReason" class="work-card__fail">{{ item.failReason }}</p>

              <div class="work-card__actions">
                <van-button
                    v-if="item.status === RenderJobStatus.SUCCESS && item.outputUrl"
                    size="mini"
                    round
                    plain
                    type="primary"
                    @click="openPlayer(item)"
                >
                  {{ isComicWork(item) ? '去连载' : '播放' }}
                </van-button>
                <van-button
                    v-if="item.status === RenderJobStatus.PENDING"
                    size="mini"
                    round
                    plain
                    @click="onCancel(item)"
                >
                  取消
                </van-button>
                <van-button
                    v-if="item.status === RenderJobStatus.FAILED || item.status === RenderJobStatus.CANCELED"
                    size="mini"
                    round
                    plain
                    type="primary"
                    @click="goApply(item)"
                >
                  重新生成
                </van-button>
              </div>
            </div>
          </article>
        </div>
        <van-empty v-else-if="!loading" description="还没有成片，去模板广场挑一个试试"/>
      </van-list>
    </van-pull-refresh>

    <van-popup v-model:show="showPlayer" position="bottom" round :close-on-click-overlay="true">
      <div class="player-panel">
        <header class="player-panel__header">
          <span>成片预览</span>
          <van-icon name="cross" @click="showPlayer = false"/>
        </header>
        <video
            v-if="playing?.outputUrl"
            class="player-panel__video"
            :src="playing.outputUrl"
            :poster="playing.outputCoverUrl || undefined"
            controls
            autoplay
            playsinline
        />
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  jobStatusText,
  RenderJobResult,
  RenderJobStatus,
  useCancelRenderJob,
  useListMyRenderJobs,
} from '@/api/creation/template_api.ts'

const PAGE_SIZE = 10

const router = useRouter()

const filters = [
  {label: '全部', value: null as number | null},
  {label: '生成中', value: RenderJobStatus.RENDERING},
  {label: '已完成', value: RenderJobStatus.SUCCESS},
  {label: '失败', value: RenderJobStatus.FAILED},
]

const status = ref<number | null>(null)
const list = ref<RenderJobResult[]>([])
const pageNum = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const showPlayer = ref(false)
const playing = ref<RenderJobResult | null>(null)

const loadData = async (type: 'load' | 'refresh' = 'load') => {
  if (type === 'refresh') {
    pageNum.value = 1
    finished.value = false
  }
  try {
    const res = await useListMyRenderJobs(pageNum.value, PAGE_SIZE, status.value)
    // 后端 CommonResult 的 code 是字符串 "200"，必须转数字再比较
    if (Number(res.code) !== 200) {
      showToast(res.message || '成片记录加载失败')
      finished.value = true
      return
    }
    const rows = res.data?.list ?? []
    list.value = type === 'refresh' ? rows : [...list.value, ...rows]
    const total = res.data?.total ?? list.value.length
    finished.value = list.value.length >= total || rows.length < PAGE_SIZE
    pageNum.value += 1
  } catch (e) {
    console.warn('成片记录加载失败', e)
    showToast('成片记录加载失败')
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  loadData('refresh')
}

const onFilterChange = (value: number | null) => {
  if (status.value === value) {
    return
  }
  status.value = value
  list.value = []
  pageNum.value = 1
  finished.value = false
  loading.value = true
  loadData('refresh')
}

const durationText = (ms?: number | null) => {
  if (!ms || ms <= 0) {
    return '--:--'
  }
  const totalSeconds = Math.round(ms / 1000)
  const minute = Math.floor(totalSeconds / 60)
  const second = totalSeconds % 60
  return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`
}

const statusClass = (value: number) => {
  if (value === RenderJobStatus.SUCCESS) {
    return 'work-card__status--success'
  }
  if (value === RenderJobStatus.FAILED) {
    return 'work-card__status--fail'
  }
  return 'work-card__status--pending'
}

const isComicWork = (item: RenderJobResult) => !!item.outputUrl && item.outputUrl.startsWith('comic:')

const openPlayer = (item: RenderJobResult) => {
  if (item.status !== RenderJobStatus.SUCCESS || !item.outputUrl) {
    showToast(item.status === RenderJobStatus.FAILED ? (item.failReason || '生成失败') : '成片还没生成好')
    return
  }
  // 漫画模板的成片是一本书（outputUrl=comic:bookId），没有可播视频，直接进作品管理
  if (item.outputUrl.startsWith('comic:')) {
    router.push({path: `/creation/comic/edit/${item.outputUrl.slice('comic:'.length)}`})
    return
  }
  playing.value = item
  showPlayer.value = true
}

const onCancel = async (item: RenderJobResult) => {
  try {
    await showConfirmDialog({title: '取消任务', message: '取消后需要重新生成，确认取消？'})
  } catch {
    return
  }
  try {
    const res = await useCancelRenderJob(item.jobNo)
    if (Number(res.code) !== 200) {
      showToast(res.message || '取消失败')
      return
    }
    showToast('已取消')
    loadData('refresh')
  } catch (e: any) {
    showToast(e?.message || '取消失败')
  }
}

const goApply = (item: RenderJobResult) => {
  router.push({path: '/creative/templateApply', query: {templateId: String(item.templateId)}})
}

onMounted(() => {
  loading.value = true
  loadData('refresh')
})
</script>

<style lang="scss" scoped>
.template-works {
  min-height: 100vh;
  padding-bottom: 1rem;
  background: #f5f7fa;
}

.works-filter {
  display: flex;
  gap: 0.4rem;
  padding: 0.5rem 0.6rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.filter-chip {
  flex: none;
  height: 1.5rem;
  padding: 0 0.65rem;
  border: 1px solid #e4e9f0;
  border-radius: 0.75rem;
  background: #fff;
  color: #5b6572;
  font-size: $font-size-xs;
  font-family: inherit;

  &--active {
    border-color: transparent;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-weight: 600;
  }
}

.works-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0 0.6rem;
}

.work-card {
  display: flex;
  gap: 0.5rem;
  padding: 0.5rem;
  border-radius: 0.5rem;
  background: #fff;
  box-shadow: 0 0.1rem 0.3rem rgba(17, 34, 61, 0.05);

  &__cover {
    position: relative;
    flex: none;
    width: 3.6rem;
    height: 4.6rem;
    padding: 0;
    border: 0;
    border-radius: 0.4rem;
    overflow: hidden;
    background: #eef2f7;
  }

  &__cover-fallback {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    font-size: 0.55rem;
    color: #9aa5b2;
    background: linear-gradient(160deg, #eef4fb, #dfe9f6);
  }

  &__play {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    color: rgba(255, 255, 255, 0.92);
    text-shadow: 0 0 0.2rem rgba(0, 0, 0, 0.4);
  }

  &__duration {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    padding: 0 0.2rem;
    border-radius: 0.2rem;
    background: rgba(15, 28, 48, 0.6);
    color: #fff;
    font-size: 0.45rem;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
  }

  &__no {
    font-size: 0.55rem;
    color: #8a94a1;
    font-family: Consolas, Monaco, monospace;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__status {
    flex: none;
    padding: 0.03rem 0.3rem;
    border-radius: 0.3rem;
    font-size: 0.5rem;
    font-weight: 600;

    &--success {
      background: #e7f7ee;
      color: #1a9c58;
    }

    &--fail {
      background: #fdecec;
      color: #d9534f;
    }

    &--pending {
      background: #eef3fb;
      color: #ee5b3f;
    }
  }

  &__meta {
    margin: 0.25rem 0 0;
    font-size: 0.55rem;
    color: #8a94a1;
  }

  &__progress {
    margin: 0.3rem 0 0;
  }

  &__fail {
    margin: 0.25rem 0 0;
    font-size: 0.55rem;
    color: #d9534f;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__actions {
    display: flex;
    gap: 0.35rem;
    margin-top: 0.4rem;
  }
}

.player-panel {
  padding: 0.7rem 0.7rem calc(0.8rem + env(safe-area-inset-bottom));

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.6rem;
    font-size: $font-size-sm;
    font-weight: 600;
    color: #1b222c;
  }

  &__video {
    width: 100%;
    max-height: 60vh;
    border-radius: 0.4rem;
    background: #000;
  }
}
</style>