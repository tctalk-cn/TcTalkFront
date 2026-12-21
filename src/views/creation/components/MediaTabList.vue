<template>
  <div class="media-tab">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="loadData('load')"
      >
        <div v-if="list.length" class="media-tab__list">
          <MediaItem
              v-for="item in list"
              :key="item.id"
              :id="item.id"
              :title="item.title"
              :description="item.description"
              :cover-url="item.coverUrl"
              :media-type="item.mediaType"
              :duration-in-ms="item.durationInMs"
              :play-count="item.playCount"
              :comment-count="item.commentCount"
              :praised-count="item.praisedCount"
              :album-name="item.albumName"
              :create-time="item.createTime"
              @play="goPlay(item)"
              @share="onShare(item)"
              @delete="onDelete(item)"
          />
        </div>
        <van-empty v-else-if="!loading" :description="emptyText"/>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {onActivated, ref, watch} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRouter} from 'vue-router'
import MediaItem from '@/views/creation/components/MediaItem.vue'
import {useLoadMediaByType} from '@/api/creation/media_api.ts'
import {useDeleteMediaById} from '@/api/creation/video_api.ts'
import type {MediaData} from '@/models/media.ts'

const props = defineProps<{
  /** 媒体类型，0-视频；1-音频 */
  mediaType: number
  emptyText?: string
}>()

const router = useRouter()

const PAGE_SIZE = 6

const list = ref<MediaData[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const cursor = ref<string | number>(0)
const loaded = ref(false)

const loadData = async (type: 'load' | 'refresh' = 'load') => {
  if (type === 'refresh') {
    cursor.value = 0
    finished.value = false
  }
  try {
    const res = await useLoadMediaByType(props.mediaType, cursor.value, PAGE_SIZE)
    const rows = res?.data ?? []
    if (type === 'refresh') {
      list.value = rows
    } else {
      list.value = list.value.concat(rows)
    }
    if (rows.length < PAGE_SIZE) {
      finished.value = true
    } else {
      cursor.value = rows[rows.length - 1].id
    }
  } catch (e) {
    finished.value = true
    showToast('加载失败，请稍后重试')
  } finally {
    loading.value = false
    refreshing.value = false
    loaded.value = true
  }
}

// 创作中心是 keepAlive 的，发布完回到列表时要重新拉一次，否则看不到刚发的作品
onActivated(() => {
  if (loaded.value && !loading.value) {
    loadData('refresh')
  }
})

const onRefresh = () => {
  refreshing.value = true
  loadData('refresh')
}

// 切换 Tab（声音 <-> 视频）时重置并重新加载
watch(
    () => props.mediaType,
    () => {
      list.value = []
      loadData('refresh')
    },
    {immediate: true},
)

const goPlay = (item: MediaData) => {
  // 音频（含音频节目）走独立的声音详情页，视频仍走视频作品详情
  const path = Number(item.mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail'
  router.push({
    path,
    query: {
      albumId: String(item.albumId ?? ''),
      mediaId: String(item.id),
      creatorMemberId: String(item.creatorMemberId ?? ''),
    },
  })
}

const onShare = async (item: MediaData) => {
  const path = Number(item.mediaType) === 0 ? 'soundDetail' : 'audioDetail'
  const url = `${window.location.origin}${window.location.pathname}#/sound/${path}?mediaId=${item.id}&creatorMemberId=${item.creatorMemberId ?? ''}`
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url)
      showToast('链接已复制')
      return
    }
  } catch (e) {
    // 走兜底方案
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = url
    textarea.style.position = 'fixed'
    textarea.style.top = '-9999px'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    showToast(ok ? '链接已复制' : '复制失败，请稍后重试')
  } catch (e) {
    showToast('复制失败，请稍后重试')
  }
}

const onDelete = async (item: MediaData) => {
  try {
    await showConfirmDialog({
      title: '移入回收站',
      message: `「${item.title || '未命名作品'}」将移入回收站，7 天内可恢复，到期后自动彻底删除。`,
      confirmButtonText: '移入回收站',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    await useDeleteMediaById(String(item.id))
    showToast('已移入回收站')
    // 先本地移除：作者看到的列表应立刻少一条，不必等重新拉分页
    list.value = list.value.filter((row) => row.id !== item.id)
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}
</script>

<style lang="scss" scoped>
.media-tab {
  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.5rem 0 1rem;
  }
}
</style>
