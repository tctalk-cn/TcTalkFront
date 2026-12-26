<template>
  <div class="read-history">
    <HeaderTop go-back="true" head-title="历史记录" go-back-fallback="/member">
      <template #actions>
        <van-icon v-if="records.length" name="delete-o" @click="clearAll"/>
      </template>
    </HeaderTop>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          :finished-text="records.length ? '没有更多了' : ''"
          :immediate-check="false"
          @load="loadMore"
      >
        <div v-if="records.length" class="history-list">
          <div v-for="group in groupedRecords" :key="group.label" class="history-group">
            <div class="history-group__title">
              <span>{{ group.label }}</span>
              <span class="history-group__count">{{ group.items.length }} 条</span>
            </div>

            <SwipeCell v-for="item in group.items" :key="item.id" class="history-cell">
              <div class="history-item" @click="goPlay(item)">
                <div class="history-item__cover">
                  <van-image :src="item.mediaCoverUrl" fit="cover"/>
                  <span class="history-item__play"><van-icon name="play" size="9"/></span>
                </div>
                <div class="history-item__main">
                  <p class="history-item__title">{{ item.mediaTitle || '未命名音频' }}</p>
                  <p class="history-item__sub">{{ progressText(item) }}</p>
                  <div class="history-item__bar">
                    <span :style="{ width: progressPercent(item) + '%' }"/>
                  </div>
                </div>
                <span class="history-item__time">{{ timeText(item) }}</span>
              </div>
              <template #right>
                <button type="button" class="history-delete" @click="removeOne(item)">删除</button>
              </template>
            </SwipeCell>
          </div>
        </div>

        <van-empty v-else-if="!loading" description="还没有收听记录，去听听吧">
          <van-button round type="primary" size="small" @click="goHome">去首页逛逛</van-button>
        </van-empty>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {SwipeCell, showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useDeleteListenHistory, useListListenHistory} from '@/api/member/listen_history_api.ts'
import type {MemberListenHistory} from '@/models/member_listen_history.ts'
import {formatDate} from '@/utils/date.ts'
import {normalizeListenDuration} from '@/utils/listen_duration.ts'

const PAGE_SIZE = 20

const router = useRouter()
const records = ref<MemberListenHistory[]>([])
const cursor = ref('0')
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const pad = (n: number) => String(n).padStart(2, '0')

const formatDuration = (seconds?: number) => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${pad(m)}:${pad(s)}`
}

const progressPercent = (item: MemberListenHistory) => {
  const {total, listened} = normalizeListenDuration(item.mediaTotalDuration, item.mediaListenTo)
  if (total <= 0) return 0
  return Math.min(100, Math.round((listened / total) * 100))
}

const progressText = (item: MemberListenHistory) => {
  const {total, listened} = normalizeListenDuration(item.mediaTotalDuration, item.mediaListenTo)
  if (total <= 0) return '未记录播放进度'
  return `已听 ${formatDuration(listened)} / ${formatDuration(total)}`
}

const timeOf = (item: MemberListenHistory) => {
  const raw = item.updateTime || item.createTime
  const date = raw ? new Date(raw) : null
  return date && !isNaN(date.getTime()) ? date : null
}

const timeText = (item: MemberListenHistory) => {
  const date = timeOf(item)
  if (!date) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  return sameDay ? formatDate(date, 'hh:mm') : formatDate(date, 'MM-dd')
}

const dayLabel = (item: MemberListenHistory) => {
  const date = timeOf(item)
  if (!date) return '更早'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(date)
  target.setHours(0, 0, 0, 0)
  const diff = Math.round((today.getTime() - target.getTime()) / 86400000)
  if (diff <= 0) return '今天'
  if (diff === 1) return '昨天'
  if (diff < 7) return '近七天'
  return '更早'
}

const groupedRecords = computed(() => {
  const order = ['今天', '昨天', '近七天', '更早']
  const map = new Map<string, MemberListenHistory[]>()
  records.value.forEach((item) => {
    const label = dayLabel(item)
    if (!map.has(label)) map.set(label, [])
    map.get(label)!.push(item)
  })
  return order.filter((label) => map.has(label)).map((label) => ({label, items: map.get(label)!}))
})

const loadMore = async () => {
  if (finished.value) {
    loading.value = false
    return
  }
  try {
    const {data} = await useListListenHistory(cursor.value, PAGE_SIZE)
    const list = data?.list ?? []
    records.value = cursor.value === '0' ? list : records.value.concat(list)
    if (list.length < PAGE_SIZE) {
      finished.value = true
    } else {
      cursor.value = String(list[list.length - 1]?.id ?? '0')
    }
  } catch (e) {
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const reload = () => {
  records.value = []
  cursor.value = '0'
  finished.value = false
  loading.value = true
  loadMore()
}

const onRefresh = () => {
  refreshing.value = true
  finished.value = false
  cursor.value = '0'
  loadMore()
}

const removeLocal = (ids: string[]) => {
  records.value = records.value.filter((item) => !ids.includes(String(item.id)))
}

const removeOne = async (item: MemberListenHistory) => {
  try {
    await useDeleteListenHistory([item.id])
    removeLocal([String(item.id)])
    showToast('已删除')
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}

const clearAll = async () => {
  try {
    await showConfirmDialog({
      title: '清空历史',
      message: '确定清空已加载的收听记录吗？该操作不可恢复。',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  const ids = records.value.map((item) => String(item.id))
  try {
    await useDeleteListenHistory(ids)
    records.value = []
    showToast('已清空')
  } catch (e) {
    showToast('清空失败，请稍后重试')
  }
}

const goPlay = (item: MemberListenHistory) => {
  // 按作品类型分流：0=视频进作品详情，音频进声音详情（此前一律当视频，音频点进去是黑屏）
  const isVideo = item.mediaType == null || Number(item.mediaType) === 0
  router.push({
    path: isVideo ? '/sound/soundDetail' : '/sound/audioDetail',
    query: {
      mediaId: String(item.mediaId),
      albumId: String(item.albumId ?? ''),
      // 历史行里落的是作者快照；老数据没有这个字段时留空，由详情接口按作品ID兜底
      creatorMemberId: item.creatorMemberId ? String(item.creatorMemberId) : '',
    },
  })
}

const goHome = () => router.push('/home/recommend')

onMounted(reload)
</script>

<style lang="scss" scoped>
.read-history {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f5f5);
}

.history-list {
  padding: 0.2rem 0.5rem 0.6rem;
}

.history-group {
  margin-top: 0.5rem;

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0.15rem 0.3rem;
    color: var(--text, #333);
    font-size: 0.72rem;
    font-weight: 700;
  }

  &__count {
    color: var(--text-secondary, #999);
    font-size: 0.56rem;
    font-weight: 400;
  }
}

.history-cell {
  margin-bottom: 0.35rem;
  border-radius: 0.6rem;
  overflow: hidden;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.6rem;
  background: var(--module-bg, #fff);
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }

  &__cover {
    position: relative;
    flex: none;
    width: 2.9rem;
    height: 2.9rem;
    border-radius: 0.45rem;
    overflow: hidden;
    background: #e7e7e7;

    :deep(.van-image),
    :deep(img) {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__play {
    position: absolute;
    right: 0.15rem;
    bottom: 0.15rem;
    width: 0.95rem;
    height: 0.95rem;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    color: var(--text, #222);
    font-size: 0.76rem;
    font-weight: 600;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__sub {
    margin: 0.18rem 0 0;
    color: var(--text-secondary, #999);
    font-size: 0.56rem;
    line-height: 1.4;
  }

  &__bar {
    position: relative;
    height: 0.14rem;
    margin-top: 0.3rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.07);
    overflow: hidden;

    span {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      border-radius: 999px;
      background: $blue;
    }
  }

  &__time {
    flex: none;
    align-self: flex-start;
    margin-top: 0.1rem;
    color: var(--text-secondary, #aaa);
    font-size: 0.52rem;
  }
}

.history-delete {
  height: 100%;
  width: 3.2rem;
  border: 0;
  background: #ee5b3f;
  color: #fff;
  font-size: 0.68rem;
}

:global(#root-body.dark) .history-item__bar {
  background: rgba(255, 255, 255, 0.1);
}
</style>