<template>
  <div class="offline-page">
    <HeaderTop head-title="离线缓存" goBack="true"/>

    <!-- 概览：条数 + 占用空间，右侧一键清空 -->
    <section class="summary">
      <div class="summary__main">
        <p class="summary__label">已缓存音频</p>
        <p class="summary__value">{{ tracks.length }}<span>集</span></p>
        <p class="summary__sub">占用 {{ totalSizeText }} · 断网也能继续听</p>
      </div>
      <button type="button" class="summary__clear" :disabled="!tracks.length" @click="onClearAll">
        清空
      </button>
    </section>

    <!-- 空态：说清楚怎么往里加内容，别让用户找不到入口 -->
    <div v-if="!loading && !tracks.length" class="empty">
      <div class="empty__icon"><van-icon name="down"/></div>
      <p class="empty__title">还没有离线内容</p>
      <p class="empty__desc">在声音详情页点「下载」，音频会存进本地，之后没网也能听。</p>
      <button type="button" class="empty__btn" @click="goHome">去找点好声音</button>
    </div>

    <van-pull-refresh v-else-if="!loading" v-model="refreshing" @refresh="onRefresh">
      <ul class="list">
        <li v-for="item in tracks" :key="item.key" class="track" :class="{'is-active': playingKey === item.key}">
          <div class="track__cover">
            <van-image v-if="item.cover" :src="item.cover" fit="cover" width="100%" height="100%">
              <template #error>
                <div class="track__cover-fallback"><van-icon name="music-o"/></div>
              </template>
            </van-image>
            <div v-else class="track__cover-fallback"><van-icon name="music-o"/></div>
          </div>

          <div class="track__body" @click="togglePlay(item)">
            <p class="track__title">{{ item.title || '未命名音频' }}</p>
            <p class="track__meta">
              <span class="track__creator">{{ item.creator || '同辰' }}</span>
              <template v-if="formatDuration(item.duration)">
                <i>·</i><span>{{ formatDuration(item.duration) }}</span>
              </template>
              <i>·</i><span>{{ formatSize(item.size) }}</span>
            </p>
          </div>

          <button type="button" class="track__play" @click="togglePlay(item)">
            <van-icon :name="playingKey === item.key && isPlaying ? 'pause' : 'play'"/>
          </button>
          <button type="button" class="track__del" @click="onRemove(item)">
            <van-icon name="delete-o"/>
          </button>
        </li>
      </ul>
      <p v-if="tracks.length" class="list__tip">已是最新 · 下拉可刷新缓存列表</p>
    </van-pull-refresh>

    <!-- 底部迷你播放器：只播本地 Blob，不依赖网络 -->
    <transition name="slide-up">
      <div v-if="playingTrack" class="mini">
        <div class="mini__top">
          <div class="mini__info">
            <p class="mini__title">{{ playingTrack.title || '未命名音频' }}</p>
            <p class="mini__meta">{{ playingTrack.creator || '同辰' }} · 离线播放</p>
          </div>
          <button type="button" class="mini__close" @click="stopPlayback">
            <van-icon name="cross"/>
          </button>
        </div>
        <div class="mini__progress" @click="seekByClick">
          <div class="mini__progress-bar" :style="{width: progressPercent + '%'}"></div>
        </div>
        <div class="mini__controls">
          <span class="mini__time">{{ formatDuration(currentTime) || '0:00' }}</span>
          <button type="button" class="mini__toggle" @click="toggleCurrent">
            <van-icon :name="isPlaying ? 'pause' : 'play'"/>
          </button>
          <span class="mini__time">{{ formatDuration(totalTime) || formatDuration(playingTrack.duration) || '0:00' }}</span>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  clearOfflineTracks,
  formatDuration,
  formatSize,
  getOfflineObjectUrl,
  listOfflineTracks,
  removeOfflineTrack,
  type OfflineTrack,
} from '@/utils/offline_cache'

const router = useRouter()

const tracks = ref<OfflineTrack[]>([])
const loading = ref(true)
const refreshing = ref(false)

// 播放态：audio 元素不放进模板，避免移动端多个实例抢音频焦点
let audio: HTMLAudioElement | null = null
let currentObjectUrl = ''
const playingTrack = ref<OfflineTrack | null>(null)
const playingKey = ref('')
const isPlaying = ref(false)
const currentTime = ref(0)
const totalTime = ref(0)

const totalSize = computed(() => tracks.value.reduce((sum, item) => sum + (item.size || 0), 0))
const totalSizeText = computed(() => formatSize(totalSize.value))
const progressPercent = computed(() => {
  if (!totalTime.value) return 0
  return Math.min(100, (currentTime.value / totalTime.value) * 100)
})

/** 加载本地缓存列表（纯本地读取，不依赖接口） */
const load = async () => {
  try {
    tracks.value = await listOfflineTracks()
  } catch (e: any) {
    showToast(e?.message || '读取离线缓存失败')
    tracks.value = []
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = async () => {
  refreshing.value = true
  await load()
}

/** 释放当前播放的 objectURL，否则 Blob 会一直占着内存 */
const releaseAudio = () => {
  if (audio) {
    audio.pause()
    audio.src = ''
    audio = null
  }
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl)
    currentObjectUrl = ''
  }
  isPlaying.value = false
  currentTime.value = 0
  totalTime.value = 0
}

const stopPlayback = () => {
  releaseAudio()
  playingTrack.value = null
  playingKey.value = ''
}

const toggleCurrent = () => {
  if (!audio) return
  if (audio.paused) {
    audio.play().catch(() => showToast('播放失败，缓存可能已损坏'))
  } else {
    audio.pause()
  }
}

/** 点列表某一集：同一集切换播放/暂停，不同集直接换源播放 */
const togglePlay = async (item: OfflineTrack) => {
  if (playingKey.value === item.key && audio) {
    toggleCurrent()
    return
  }
  stopPlayback()
  const url = await getOfflineObjectUrl(item.key)
  if (!url) {
    showToast('缓存文件已丢失，请重新下载')
    await load()
    return
  }
  currentObjectUrl = url
  audio = new Audio(url)
  audio.preload = 'auto'
  audio.addEventListener('timeupdate', () => {
    if (!audio) return
    currentTime.value = audio.currentTime || 0
  })
  audio.addEventListener('loadedmetadata', () => {
    if (!audio) return
    totalTime.value = Number.isFinite(audio.duration) ? audio.duration : 0
  })
  audio.addEventListener('ended', () => {
    isPlaying.value = false
  })
  audio.addEventListener('play', () => {
    isPlaying.value = true
  })
  audio.addEventListener('pause', () => {
    isPlaying.value = false
  })
  playingTrack.value = item
  playingKey.value = item.key
  totalTime.value = Number(item.duration) || 0
  audio.play().catch(() => showToast('播放失败，缓存可能已损坏'))
}

/** 点击进度条按比例定位（不做拖动，避免和页面滚动打架） */
const seekByClick = (event: MouseEvent) => {
  if (!audio || !totalTime.value) return
  const target = event.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  audio.currentTime = ratio * totalTime.value
}

const onRemove = async (item: OfflineTrack) => {
  try {
    await showConfirmDialog({
      title: '删除离线缓存',
      message: `确定删除「${item.title || '未命名音频'}」的本地文件吗？删除后需重新下载。`,
      confirmButtonText: '删除',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  try {
    await removeOfflineTrack(item.key)
    if (playingKey.value === item.key) stopPlayback()
    await load()
    showToast('已删除')
  } catch (e: any) {
    showToast(e?.message || '删除失败')
  }
}

const onClearAll = async () => {
  if (!tracks.value.length) return
  try {
    await showConfirmDialog({
      title: '清空离线缓存',
      message: `将删除全部 ${tracks.value.length} 集本地音频（${totalSizeText.value}），清空后需重新下载。`,
      confirmButtonText: '清空',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  try {
    await clearOfflineTracks()
    stopPlayback()
    await load()
    showToast('已清空')
  } catch (e: any) {
    showToast(e?.message || '清空失败')
  }
}

const goHome = () => {
  router.push('/')
}

onMounted(load)

// 离开页面时停掉本地播放并释放 Blob，避免后台还在放用户已经看不见的音频
onBeforeUnmount(stopPlayback)
</script>

<style scoped lang="scss">
/* 说明：项目没有 rem 基准脚本，1rem = 16px，这里统一用 px，保证字号可读 */
.offline-page {
  min-height: 100vh;
  background: #f5f7fa;
  padding-bottom: 110px;
}

.summary {
  margin: 12px 12px 0;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, #fff4ee 0%, #fff 62%);
  border: 1px solid #ffe2d5;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.04);
  display: flex;
  align-items: center;
  justify-content: space-between;

  &__label {
    font-size: 12px;
    color: #9aa0a8;
    line-height: 1.2;
  }

  &__value {
    margin-top: 4px;
    font-size: 24px;
    font-weight: 700;
    color: #1f2329;
    line-height: 1.1;

    span {
      margin-left: 3px;
      font-size: 12px;
      font-weight: 500;
      color: #7a8290;
    }
  }

  &__sub {
    margin-top: 5px;
    font-size: 11.5px;
    color: #9aa0a8;
  }

  &__clear {
    flex: none;
    height: 32px;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid #f0d4c7;
    background: #fff;
    color: #ee5b3f;
    font-size: 13px;
    font-weight: 600;
    line-height: 30px;

    &:disabled {
      color: #c2c6cc;
      border-color: #eceef2;
    }
  }
}

.empty {
  margin: 40px 24px 0;
  text-align: center;

  &__icon {
    width: 64px;
    height: 64px;
    margin: 0 auto 14px;
    border-radius: 20px;
    background: #fff;
    border: 1px solid #eceef2;
    box-shadow: 0 4px 14px rgba(17, 35, 60, 0.05);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    color: #ee5b3f;
  }

  &__title {
    font-size: 15px;
    font-weight: 700;
    color: #1f2329;
  }

  &__desc {
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.7;
    color: #8d939c;
  }

  &__btn {
    margin-top: 18px;
    height: 38px;
    padding: 0 22px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
    color: #fff;
    font-size: 13.5px;
    font-weight: 600;
    box-shadow: 0 6px 16px rgba(238, 91, 63, 0.24);
  }
}

.list {
  padding: 12px 12px 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  list-style: none;
  margin: 0;

  &__tip {
    padding: 14px 0 4px;
    text-align: center;
    font-size: 11.5px;
    color: #b0b5bd;
  }
}

.track {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #fff;
  border: 1px solid #eceef2;
  border-radius: 14px;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.04);
  transition: border-color 0.2s, box-shadow 0.2s;

  &.is-active {
    border-color: #ffd7c6;
    box-shadow: 0 4px 14px rgba(238, 91, 63, 0.1);
  }

  &__cover {
    flex: none;
    width: 54px;
    height: 54px;
    border-radius: 12px;
    overflow: hidden;
    background: #f2f4f7;
  }

  &__cover-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    color: #c7ccd4;
    background: #f2f4f7;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: 14.5px;
    font-weight: 600;
    color: #1f2329;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  &__meta {
    margin-top: 5px;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    color: #9aa0a8;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    i {
      font-style: normal;
      color: #ccd1d8;
    }
  }

  &__creator {
    color: #ee5b3f;
    font-weight: 500;
  }

  &__play {
    flex: none;
    width: 34px;
    height: 34px;
    border: none;
    border-radius: 50%;
    background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
    color: #fff;
    font-size: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 10px rgba(238, 91, 63, 0.22);
  }

  &__del {
    flex: none;
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    color: #c2c6cc;
    font-size: 17px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.mini {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: 16px;
  z-index: 20;
  padding: 12px 14px 10px;
  border-radius: 16px;
  background: rgba(31, 35, 41, 0.94);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 26px rgba(17, 23, 33, 0.24);

  &__top {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: 14px;
    font-weight: 600;
    color: #fff;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin-top: 3px;
    font-size: 11px;
    color: rgba(255, 255, 255, 0.55);
  }

  &__close {
    flex: none;
    width: 24px;
    height: 24px;
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.6);
    font-size: 15px;
  }

  &__progress {
    margin: 10px 0 6px;
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    overflow: hidden;
  }

  &__progress-bar {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #ffb08a, #ee5b3f);
    transition: width 0.2s linear;
  }

  &__controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__time {
    font-size: 11px;
    color: rgba(255, 255, 255, 0.6);
    font-variant-numeric: tabular-nums;
  }

  &__toggle {
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 50%;
    background: #fff;
    color: #ee5b3f;
    font-size: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.24s ease, opacity 0.24s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(16px);
  opacity: 0;
}
</style>
