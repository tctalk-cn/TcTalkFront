<template>
  <div class="audio-page">
    <HeaderTop go-back="true" :head-title="'声音详情'">
      <template #actions>
        <van-icon class="head-action" name="share-o" @click="handleShare"/>
      </template>
    </HeaderTop>

    <div v-if="loading" class="audio-loading">
      <van-loading size="1.1rem">加载中…</van-loading>
    </div>

    <template v-else>
      <!-- ① 顶部播放区：封面 + 标题 + 文字稿 -->
      <section class="stage">
        <div class="stage__top">
          <div class="stage__cover" :class="{'is-playing': playing}">
            <img :src="coverUrl" alt="封面"/>
          </div>
          <div class="stage__meta">
            <h1 class="stage__title">{{ media.title || '未命名声音' }}</h1>
            <p class="stage__album" v-if="media.albumName">
              <van-icon name="music-o"/>{{ media.albumName }}
            </p>
            <div class="stage__stats">
              <span><van-icon name="play-circle-o"/>{{ numberFormat(media.playCount || 0) }}</span>
              <span><van-icon name="comment-o"/>{{ numberFormat(media.commentCount || 0) }}</span>
              <span><van-icon name="like-o"/>{{ numberFormat(media.praisedCount || 0) }}</span>
            </div>
          </div>
        </div>

        <!-- 文字稿（音频转写结果） -->
        <div class="transcript" :class="{'is-open': showTranscript}" ref="transcriptRef">
          <div class="transcript__head">
            <span>文字稿</span>
            <span class="transcript__hint">{{ transcriptHint }}</span>
          </div>

          <div v-if="!showTranscript" class="transcript__teaser">
            {{ transcript[activeLine]?.text || transcriptEmptyText }}
          </div>

          <div v-else-if="transcriptLoading && !transcript.length" class="transcript__state">
            <van-loading size="0.8rem"/>
            <span>正在获取文字稿…</span>
          </div>

          <div v-else-if="isTranscribing" class="transcript__state">
            <van-loading size="0.8rem"/>
            <span>AI 正在转写这段音频，完成后自动刷新</span>
          </div>

          <div v-else-if="transcriptStatus === TRANSCRIPT_STATUS.FAILED" class="transcript__state">
            <span>文字稿生成失败{{ transcriptErrorText }}</span>
            <button type="button" class="transcript__retry" @click="retryTranscript">重新生成</button>
          </div>

          <div v-else-if="!transcript.length" class="transcript__state">
            <span>{{ transcriptEmptyText }}</span>
          </div>

          <div v-else class="transcript__body">
            <p
                v-for="(line, index) in transcript"
                :key="index"
                class="transcript__line"
                :class="{'is-active': index === activeLine}"
                @click="seekTo(line.start)"
            >
              <em class="transcript__time">{{ formatTime(line.start) }}</em>
              {{ line.text }}
            </p>
          </div>
        </div>

        <!-- 工具行：下载 / 倍速 / 弹字幕 / 评论 -->
        <div class="toolbar">
          <button type="button" class="toolbar__item" @click="handleDownload">
            <van-icon name="down"/>
            <span>下载</span>
          </button>
          <button type="button" class="toolbar__item" @click="showSpeed = true">
            <van-icon name="setting-o"/>
            <span>{{ speedLabel }}</span>
          </button>
          <button type="button" class="toolbar__item" :class="{active: showTranscript}" @click="toggleTranscript">
            <van-icon name="font-o"/>
            <span>弹字幕</span>
          </button>
          <button type="button" class="toolbar__item" @click="showComment = true">
            <van-icon name="comment-o"/>
            <span>评论</span>
          </button>
        </div>

        <!-- 进度 -->
        <div class="progress">
          <span class="progress__time">{{ formatTime(currentTime) }}</span>
          <input
              class="progress__range"
              type="range"
              min="0"
              max="1000"
              :value="seekValue"
              @input="onSeek"
          />
          <span class="progress__time">{{ formatTime(duration) }}</span>
        </div>

        <!-- 控制行：播放列表 / 快退 / 播放 / 快进 / 定时 -->
        <div class="controls">
          <button type="button" class="controls__mini" @click="openPlaylist">
            <van-icon name="bars"/>
            <span>列表</span>
          </button>
          <button type="button" class="controls__step controls__step--back" @click="skip(-15)">
            <van-icon name="play"/>
            <em>15</em>
          </button>
          <button type="button" class="controls__main" :disabled="!audioSrc" @click="togglePlay">
            <van-icon :name="playing ? 'pause' : 'play'"/>
          </button>
          <button type="button" class="controls__step" @click="skip(15)">
            <van-icon name="play"/>
            <em>15</em>
          </button>
          <button type="button" class="controls__mini" @click="showTimer = true">
            <van-icon name="clock-o"/>
            <span>{{ timerText }}</span>
          </button>
        </div>

        <audio
            ref="audioRef"
            preload="metadata"
            @timeupdate="onTimeUpdate"
            @loadedmetadata="onLoadedMetadata"
            @ended="onEnded"
            @error="onError"
        ></audio>

        <p v-if="!audioSrc" class="stage__tip">该作品暂未生成可播放的音源</p>
      </section>

      <!-- ② 作者与收益：专辑入口 + 收藏 / 投票 / 打赏 -->
      <section v-if="albumInfo" class="card author-card">
        <div class="card__head">
          <h2>本期作者</h2>
          <span class="card__sub" @click="goStreamer()">{{ authorName }}<van-icon name="arrow"/></span>
        </div>

        <div class="author-album" @click="goAlbum">
          <img class="author-album__cover" :src="albumInfo.coverUrl || nofaceImage" alt="专辑封面"/>
          <div class="author-album__info">
            <h3>{{ albumInfo.name }}</h3>
            <p class="author-album__meta">
              <span>{{ numberFormat(albumInfo.viewsCount) }} 播放</span>
              <span>{{ numberFormat(albumInfo.subscriptionCount) }} 订阅</span>
              <span>{{ feeLabel }}</span>
            </p>
          </div>
          <van-icon class="author-album__arrow" name="arrow"/>
        </div>

        <div class="earn-row">
          <button
              type="button"
              class="earn"
              :class="{'is-on': subscribed}"
              :disabled="subscribeLoading"
              @click="toggleSubscribe"
          >
            <van-icon :name="subscribed ? 'star' : 'star-o'"/>
            <span>{{ subscribed ? '已收藏' : '收藏专辑' }}</span>
          </button>
          <button type="button" class="earn" @click="showVote = true">
            <van-icon name="good-job-o"/>
            <span>投票</span>
          </button>
          <button type="button" class="earn" @click="showTip = true">
            <van-icon name="gift-o"/>
            <span>打赏</span>
          </button>
        </div>
      </section>

      <!-- ③ 主播的好伙伴：横向排列 -->
      <section v-if="partners.length" class="card">
        <div class="card__head">
          <h2>主播的好伙伴</h2>
          <span class="card__sub">{{ partners.length }} 位</span>
        </div>
        <div class="partner-scroll">
          <div
              v-for="item in partners"
              :key="item.memberId"
              class="partner"
              @click="goStreamer(item.memberId)"
          >
            <img :src="item.coverUrl || nofaceImage" :alt="item.nickname"/>
            <p class="partner__name">{{ item.nickname }}</p>
            <p class="partner__meta">{{ item.albumCount }} 张专辑</p>
          </div>
        </div>
      </section>

      <!-- ④ 专辑的其他作品 -->
      <section v-if="albumOthers.length" class="card">
        <div class="card__head">
          <h2>专辑的其他作品</h2>
          <span class="card__sub card__sub--link" @click.stop="openPlaylist">
            全部 {{ playlist.length }} 集
            <van-icon name="arrow"/>
          </span>
        </div>
        <div
            v-for="item in albumOthers"
            :key="item.id"
            class="series"
            @click="switchMedia(item)"
        >
          <img :src="item.coverUrl || nofaceImage" alt="封面"/>
          <div class="series__info">
            <p class="series__title">{{ item.title || '未命名声音' }}</p>
            <p class="series__meta">
              <span>{{ formatTime((item.durationInMs || 0) / 1000) }}</span>
              <span>{{ numberFormat(item.playCount) }} 播放</span>
            </p>
          </div>
          <van-icon name="play-circle-o" class="series__play"/>
        </div>
      </section>

      <!-- ⑤ 同系列作品 -->
      <section v-if="otherAlbums.length" class="card">
        <div class="card__head">
          <h2>同系列作品</h2>
          <span class="card__sub">主播的其他专辑</span>
        </div>
        <div class="album-scroll">
          <div
              v-for="item in otherAlbums"
              :key="item.id"
              class="album-mini"
              @click="goOtherAlbum(item)"
          >
            <img :src="item.coverUrl || nofaceImage" alt="专辑封面"/>
            <p class="album-mini__name">{{ item.name }}</p>
            <p class="album-mini__meta">{{ numberFormat(item.viewsCount) }} 播放</p>
          </div>
        </div>
      </section>

      <!-- ⑥ 单集信息：元数据，沉到页尾 -->
      <section class="card">
        <div class="card__head">
          <h2>单集信息</h2>
          <span class="card__sub">{{ episodeIndexLabel }}</span>
        </div>
        <p class="card__text">{{ media.description || '作者还没有填写简介' }}</p>
        <div class="meta-row">
          <span>发布时间</span>
          <span>{{ media.createTime ? formatDate(media.createTime, 'yyyy-MM-dd hh:mm') : '-' }}</span>
        </div>
        <div class="meta-row">
          <span>单集编号</span>
          <span>{{ media.id }}</span>
        </div>
        <div v-if="media.albumName" class="meta-row">
          <span>所属专辑</span>
          <span>{{ media.albumName }}</span>
        </div>
      </section>
    </template>

    <!-- 评论 -->
    <van-popup v-model:show="showComment" position="bottom" round :style="{height: '78%'}">
      <div class="comment-sheet">
        <div class="comment-sheet__head">
          <span>评论 {{ numberFormat(media.commentCount || 0) }}</span>
          <van-icon name="cross" @click="showComment = false"/>
        </div>
        <div class="comment-sheet__body">
          <CommentList :mediaId="mediaId" :mediaCreatorMemberId="creatorMemberId"/>
        </div>
      </div>
    </van-popup>

    <!-- 投票 -->
    <van-popup v-model:show="showVote" position="bottom" round>
      <div class="sheet">
        <p class="sheet__title">支持主播，投上一票</p>
        <div class="vote-list">
          <button
              v-for="option in voteOptions"
              :key="option.label"
              type="button"
              class="vote"
              :class="{'is-voted': votedLabel === option.label}"
              @click="vote(option)"
          >
            <span class="vote__label">{{ option.label }}</span>
            <span class="vote__count">{{ option.count }}票</span>
          </button>
        </div>
        <p class="sheet__note">每人每天可投 1 票，投票结果会展示在作者主页</p>
      </div>
    </van-popup>

    <!-- 打赏 -->
    <van-popup v-model:show="showTip" position="bottom" round>
      <div class="sheet sheet--tip">
        <p class="sheet__title">打赏作者</p>
        <div class="tip__amounts">
          <button
              v-for="amount in tipAmounts"
              :key="amount"
              type="button"
              class="tip__amount"
              :class="{'is-active': tipAmount === amount}"
              @click="tipAmount = amount"
          >
            {{ amount }}元
          </button>
        </div>
        <button type="button" class="tip__submit" @click="sendTip">打赏 {{ tipAmount }} 元</button>
        <p class="sheet__note">打赏收入全部归作者所有，用于支持持续更新</p>
      </div>
    </van-popup>

    <!-- 倍速 -->
    <van-popup v-model:show="showSpeed" position="bottom" round>
      <div class="sheet">
        <p class="sheet__title">播放倍速</p>
        <button
            v-for="item in speeds"
            :key="item"
            type="button"
            class="sheet__item"
            :class="{'is-active': item === currentSpeed}"
            @click="setSpeed(item)"
        >
          {{ item }}x
        </button>
      </div>
    </van-popup>

    <!-- 播放列表 -->
    <van-popup v-model:show="showPlaylist" position="bottom" round>
      <div class="sheet sheet--list">
        <p class="sheet__title">播放列表（{{ playlist.length }}）</p>
        <div class="sheet__scroll">
          <div
              v-for="item in playlist"
              :key="item.id"
              class="sheet__row"
              :class="{'is-active': String(item.id) === mediaId}"
              @click="switchMedia(item)"
          >
            <span class="sheet__index">{{ String(item.id) === mediaId ? '播放中' : '' }}</span>
            <span class="sheet__name">{{ item.title || '未命名声音' }}</span>
            <span class="sheet__time">{{ formatTime((item.durationInMs || 0) / 1000) }}</span>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 定时 -->
    <van-popup v-model:show="showTimer" position="bottom" round>
      <div class="sheet">
        <p class="sheet__title">定时关闭</p>
        <button
            v-for="item in timerOptions"
            :key="item.minutes"
            type="button"
            class="sheet__item"
            :class="{'is-active': timerMinutes === item.minutes}"
            @click="setTimer(item.minutes)"
        >
          {{ item.label }}
        </button>
        <p class="sheet__note" v-if="timerRemain > 0">将在 {{ formatTime(timerRemain) }} 后停止播放</p>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import CommentList from '@/views/sound/comment/CommentList.vue'
import {useVideoStore} from '@/stores/video_store.ts'
import {useAlbumStore} from '@/stores/album_store.ts'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {useQueryAlbum} from '@/api/creation/album_api.ts'
import {
  useCancelAlbumSubscription,
  useCreateAlbumSubscription,
  useIsSubscribed,
} from '@/api/creation/album_subscription_api.ts'
import {useLoadStreamerProfile, useLoadStreamerSourceAlbums} from '@/api/creation/streamer_api.ts'
import {
  aggregateStreamers,
  fillStreamerAvatars,
  pickStreamerPartners,
  type StreamerSummary,
} from '@/utils/streamer.ts'
import {useQueryTranscript, useRetryTranscript} from '@/api/creation/transcript_api.ts'
import {
  parseTranscriptSegments,
  TRANSCRIPT_STATUS,
  type MediaTranscript
} from '@/models/media_transcript.ts'
import Hls from 'hls.js'
import type {MediaData} from '@/models/media.ts'
import type {Album} from '@/models/album.ts'
import nofaceImage from '@/assets/images/noface.gif'
import {reportProgress} from '@/api/learn/learn_api.ts'
import {useLearnStore} from '@/stores/learn_store.ts'

const route = useRoute()
const router = useRouter()
const videoStore = useVideoStore()
const albumStore = useAlbumStore()
const learnStore = useLearnStore()
const numberFormat = useNumberFormat

const mediaId = computed(() => String(route.query.mediaId || ''))
const creatorMemberId = computed(() => String(route.query.creatorMemberId || ''))
const albumId = computed(() => String(route.query.albumId || ''))

// ------------------------------ 儿童学习进度上报 ------------------------------
// 从课程页跳进来时会带上 curriculumId/itemId/startAt，据此做断点续播与学习时长上报
const learnItemId = computed(() => Number(route.query.itemId) || 0)
const learnCurriculumId = computed(() => Number(route.query.curriculumId) || 0)
const learnStartAtMs = computed(() => Number(route.query.startAt) || 0)
const inLearnMode = computed(() => learnItemId.value > 0)

let listenedSeconds = 0
let lastSampleTime = 0
let lastReportAt = 0
let learnResumed = false
let learnReplayCount = 0

async function reportLearnProgress(finished = 0) {
  if (!inLearnMode.value) return
  const childId = learnStore.currentChild?.id
  if (!childId) return
  const listenSec = Math.round(listenedSeconds)
  if (!finished && listenSec < 5) return
  resetLearnCounters()
  try {
    await reportProgress({
      childId,
      curriculumId: learnCurriculumId.value || undefined,
      itemId: learnItemId.value,
      albumId: Number(albumId.value) || undefined,
      mediaId: Number(mediaId.value) || undefined,
      positionMs: Math.round((audioRef.value?.currentTime || 0) * 1000),
      listenSec,
      finished,
      replay: learnReplayCount,
    })
  } catch (e) {
    // 学习进度上报失败不影响播放
  }
}

function resetLearnCounters() {
  listenedSeconds = 0
  learnReplayCount = 0
  lastReportAt = Date.now()
}

function sampleLearnTime(el: HTMLAudioElement) {
  if (!inLearnMode.value || el.paused) {
    lastSampleTime = el.currentTime
    return
  }
  const delta = el.currentTime - lastSampleTime
  // 拖动进度条会产生大跳变，只累计正常播放增量
  if (delta > 0 && delta < 5) listenedSeconds += delta
  lastSampleTime = el.currentTime
  if (listenStoreReady() && Date.now() - lastReportAt > 30000) {
    reportLearnProgress(0)
  }
}

function listenStoreReady() {
  return Boolean(learnStore.currentChild?.id)
}

const media = ref<Partial<MediaData>>({})
const loading = ref(true)
const albumInfo = ref<Album | null>(null)
const playlist = ref<Partial<MediaData>[]>([])
const otherAlbums = ref<Album[]>([])

const audioRef = ref<HTMLAudioElement | null>(null)
const transcriptRef = ref<HTMLElement | null>(null)
const playing = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const seeking = ref(false)
const seekValue = ref(0)
const autoPlayNext = ref(false)

// 播放器设置
const speeds = [0.75, 1, 1.25, 1.5, 2]
const currentSpeed = ref(1)
const showSpeed = ref(false)
const speedLabel = computed(() => `${currentSpeed.value}x`)
const showTranscript = ref(true)

// 播放列表 / 定时
const showPlaylist = ref(false)
const showTimer = ref(false)
const timerOptions = [
  {label: '不开启', minutes: 0},
  {label: '15 分钟', minutes: 15},
  {label: '30 分钟', minutes: 30},
  {label: '60 分钟', minutes: 60},
]
const timerMinutes = ref(0)
const timerRemain = ref(0)
let timerId: number | undefined
const timerText = computed(() => {
  if (timerRemain.value <= 0) return '定时'
  return formatTime(timerRemain.value)
})

// 投票 / 打赏 / 评论
const voteOptions = ref([
  {label: '主播讲得真好', count: 128},
  {label: '求更新下一集', count: 96},
  {label: '内容干货满满', count: 64},
])
const votedLabel = ref('')
const tipAmounts = [1, 5, 10, 20, 50]
const tipAmount = ref(5)
const showVote = ref(false)
const showTip = ref(false)
const showComment = ref(false)

// 作者与收益
const subscribed = ref(false)
const subscribeLoading = ref(false)
const partners = ref<StreamerSummary[]>([])
let allStreamers: StreamerSummary[] = []
const authorName = computed(
    () => albumInfo.value?.creatorNickname || `听友${creatorMemberId.value}`
)
const feeLabel = computed(() => {
  const feeType = albumInfo.value?.feeType
  if (feeType === 'FREE') return '免费'
  if (feeType === 'PAID') return '付费'
  return 'VIP专享'
})

const audioSrc = computed(() => media.value?.playUrl || media.value?.fullHlsUrl || '')
const coverUrl = computed(() => media.value?.coverUrl || albumInfo.value?.coverUrl || nofaceImage)

// HLS 播放实例：网关的 HLS 代理需要 JWT，audio 标签无法带请求头，改用 hls.js + 带鉴权头的 XHR
let hls: Hls | null = null
let hlsBlobUrl = ''
let pendingPlay = false

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {}
  try {
    const profile = JSON.parse(localStorage.getItem('userProfile') || '{}')
    if (profile?.token) headers['Authorization'] = `Bearer ${profile.token}`
    const memberId = profile?.memberInfo?.id ?? profile?.id
    if (memberId != null && String(memberId) !== '') headers['X-Member-Id'] = String(memberId)
  } catch (e) {
    // 读不到登录信息时按匿名处理
  }
  return headers
}

const destroyHls = () => {
  if (hls) {
    hls.destroy()
    hls = null
  }
  if (hlsBlobUrl) {
    URL.revokeObjectURL(hlsBlobUrl)
    hlsBlobUrl = ''
  }
  pendingPlay = false
}

// 刚发布的作品 HLS 还在后台生成，直接起播必然 404。
// 这里不报错，改为短轮询详情，转码完成后再自动建立播放源（必要时自动续播）。
let sourceRetryTimer: number | undefined
let sourceRetryCount = 0
const SOURCE_RETRY_LIMIT = 100
const SOURCE_RETRY_INTERVAL = 3000

const clearSourceRetry = () => {
  if (sourceRetryTimer) {
    window.clearTimeout(sourceRetryTimer)
    sourceRetryTimer = undefined
  }
}

const scheduleSourceRetry = (tip?: string) => {
  if (sourceRetryTimer) return
  if (sourceRetryCount >= SOURCE_RETRY_LIMIT) {
    showToast('音源还在处理中，请稍后刷新页面')
    return
  }
  if (sourceRetryCount === 0 && tip) showToast(tip)
  sourceRetryTimer = window.setTimeout(() => {
    sourceRetryTimer = undefined
    refreshMediaAndSource()
  }, SOURCE_RETRY_INTERVAL)
}

const refreshMediaAndSource = async () => {
  sourceRetryCount += 1
  try {
    const latest = await videoStore.queryMediaById(creatorMemberId.value, mediaId.value)
    if (latest) {
      media.value = latest
      duration.value = (latest.durationInMs || 0) / 1000
    }
  } catch (e) {
    // 网络抖动不打断轮询
  }
  if (media.value?.playUrl || media.value?.fullHlsUrl) {
    const shouldPlay = pendingPlay
    sourceRetryCount = 0
    await prepareSource()
    if (shouldPlay) {
      pendingPlay = true
      audioRef.value?.play().then(() => (playing.value = true)).catch(() => undefined)
    }
    return
  }
  if (Number(media.value?.transcodeStatus) === 3) {
    showToast('音源处理失败，请稍后重试')
    return
  }
  scheduleSourceRetry()
}

/**
 * 建立播放源：
 * 1. 有原始音源（mp3/mp4）直接给 audio.src，最省事也最稳；
 * 2. 只有 HLS 时先把 m3u8 用带 token 的 fetch 拉下来，把分片域名换成本地代理域名，
 *    交给 hls.js 播放，避免 <audio> 触发网关的 Basic 认证弹窗。
 */
const prepareSource = async () => {
  const el = audioRef.value
  if (!el) return
  const wantPlay = pendingPlay
  destroyHls()
  pendingPlay = wantPlay
  el.removeAttribute('src')
  el.load()

  const playUrl = media.value?.playUrl || ''
  const hlsUrl = media.value?.fullHlsUrl || ''
  const transcodeStatus = Number(media.value?.transcodeStatus)

  if (playUrl) {
    // 极少数历史数据把播放地址写成了网关地址，统一换成本地代理，避免触发 Basic 认证弹窗
    el.src = playUrl.replace(/^https?:\/\/(localhost|127\.0\.0\.1):8000/, '')
    el.load()
    sourceRetryCount = 0
    return
  }
  // 播放地址带短时效签名（?memberId=&expire=&sign=），不能直接用 endsWith('.m3u8') 判断
  if (!hlsUrl || !/\.m3u8(\?|$)/i.test(hlsUrl)) {
    if (transcodeStatus === 3) {
      showToast('音源处理失败，请稍后重试')
    } else if (transcodeStatus === 0 || transcodeStatus === 1) {
      scheduleSourceRetry('音源正在转码，完成后自动播放')
    }
    return
  }

  if (!Hls.isSupported()) {
    // Safari 等原生支持 HLS 的浏览器，直接交给 audio
    el.src = hlsUrl
    return
  }

  try {
    const sameOriginUrl = hlsUrl.replace(/^https?:\/\/[^/]+/, '')
    const headers = getAuthHeaders()
    const resp = await fetch(sameOriginUrl, {headers})
    if (resp.status === 404) {
      // 后台刚写完地址但清单还没传完，等下一轮
      scheduleSourceRetry('音源正在生成，稍后自动播放')
      return
    }
    if (!resp.ok) throw new Error(`m3u8 ${resp.status}`)
    const manifest = (await resp.text()).replace(/https?:\/\/(localhost|127\.0\.0\.1):8000/g, window.location.origin)
    if (!manifest.includes('#EXTM3U')) throw new Error('invalid m3u8')
    sourceRetryCount = 0

    hlsBlobUrl = URL.createObjectURL(new Blob([manifest], {type: 'application/vnd.apple.mpegurl'}))
    hls = new Hls({
      xhrSetup: (xhr) => {
        Object.entries(headers).forEach(([key, value]) => xhr.setRequestHeader(key, value))
      },
    })
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if (pendingPlay) {
        pendingPlay = false
        el.play().then(() => (playing.value = true)).catch(() => undefined)
      }
    })
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data?.fatal) {
        playing.value = false
        if (data.response?.code === 404) {
          scheduleSourceRetry('音源正在生成，稍后自动播放')
        } else {
          showToast('音源加载失败')
        }
      }
    })
    hls.loadSource(hlsBlobUrl)
    hls.attachMedia(el)
  } catch (e) {
    console.error('加载 HLS 失败', e)
    if (String((e as Error)?.message || '').includes('404')) {
      scheduleSourceRetry('音源正在生成，稍后自动播放')
    } else {
      showToast('音源加载失败')
    }
  }
}

const formatTime = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * 文字稿：来自后端音频转写结果（crms_media_transcript）
 * status: 0待处理 1处理中 2成功 3失败 4跳过
 */
const transcriptData = ref<MediaTranscript | null>(null)
const transcriptLoading = ref(false)
let transcriptTimer: number | undefined

const transcriptStatus = computed(() => transcriptData.value?.status ?? -1)
const isTranscribing = computed(() =>
    transcriptStatus.value === TRANSCRIPT_STATUS.PENDING || transcriptStatus.value === TRANSCRIPT_STATUS.PROCESSING)

const transcript = computed(() => {
  return parseTranscriptSegments(transcriptData.value).map(item => ({
    text: item.text,
    start: (item.start || 0) / 1000,
  }))
})

const transcriptEmptyText = computed(() => {
  if (transcriptStatus.value === TRANSCRIPT_STATUS.SKIPPED) {
    return transcriptData.value?.errorMsg || '这段音频没有识别到语音'
  }
  if (transcriptStatus.value === -1) {
    return '暂无文字稿'
  }
  return '暂无文字稿'
})
const transcriptErrorText = computed(() => {
  const msg = transcriptData.value?.errorMsg
  return msg ? `：${msg}` : ''
})
const transcriptHint = computed(() => {
  if (!showTranscript.value) return '当前已收起'
  if (isTranscribing.value) return '转写中…'
  return transcript.value.length ? '点击句子可跳转播放' : ''
})

const clearTranscriptTimer = () => {
  if (transcriptTimer) {
    window.clearTimeout(transcriptTimer)
    transcriptTimer = undefined
  }
}

// 转写中每 5 秒自动拉一次，成功后停止
const loadTranscript = async () => {
  if (!mediaId.value) return
  clearTranscriptTimer()
  transcriptLoading.value = true
  try {
    const {data} = await useQueryTranscript(mediaId.value)
    transcriptData.value = data || null
  } catch (e) {
    transcriptData.value = null
  } finally {
    transcriptLoading.value = false
  }
  if (isTranscribing.value) {
    transcriptTimer = window.setTimeout(loadTranscript, 5000)
  }
}

const retryTranscript = async () => {
  if (!mediaId.value) return
  try {
    const {code, message} = await useRetryTranscript(mediaId.value)
    if (code !== 200) {
      showToast(message || '提交失败')
      return
    }
    showToast('已提交重新转写')
    transcriptData.value = transcriptData.value
        ? {...transcriptData.value, status: TRANSCRIPT_STATUS.PENDING}
        : null
    loadTranscript()
  } catch (e: any) {
    showToast(e?.message || '提交失败')
  }
}

const activeLine = computed(() => {
  if (!transcript.value.length) return 0
  let index = 0
  transcript.value.forEach((line, i) => {
    if (currentTime.value >= line.start) index = i
  })
  return index
})

// 专辑的其他作品：播放列表里排除当前这一集
const albumOthers = computed(() => playlist.value.filter(item => String(item.id) !== mediaId.value).slice(0, 6))

const episodeIndexLabel = computed(() => {
  const index = playlist.value.findIndex(item => String(item.id) === mediaId.value)
  return index >= 0 ? `第 ${index + 1} 集 / 共 ${playlist.value.length} 集` : '单集'
})

const onLoadedMetadata = () => {
  const el = audioRef.value
  duration.value = el?.duration || (media.value?.durationInMs || 0) / 1000
  // 课程断点续播：只在首次进入时恢复一次
  if (el && inLearnMode.value && !learnResumed && learnStartAtMs.value > 8000) {
    learnResumed = true
    const target = Math.min(learnStartAtMs.value / 1000, (el.duration || Infinity) - 1)
    if (target > 0) {
      el.currentTime = target
      currentTime.value = target
      showToast('已从上次听到的位置继续')
    }
  }
  lastSampleTime = el?.currentTime || 0
  lastReportAt = Date.now()
}

const onTimeUpdate = () => {
  const el = audioRef.value
  if (!el || seeking.value) return
  currentTime.value = el.currentTime
  seekValue.value = el.duration ? Math.round((el.currentTime / el.duration) * 1000) : 0
  sampleLearnTime(el)
}

const onSeek = (event: Event) => {
  const el = audioRef.value
  if (!el) return
  const value = Number((event.target as HTMLInputElement).value)
  seeking.value = true
  seekValue.value = value
  const target = el.duration ? (value / 1000) * el.duration : 0
  el.currentTime = target
  currentTime.value = target
  seeking.value = false
}

const seekTo = (seconds: number) => {
  const el = audioRef.value
  if (!el) return
  el.currentTime = seconds
  currentTime.value = seconds
  if (el.paused) {
    el.play().then(() => (playing.value = true)).catch(() => undefined)
  }
}

const skip = (seconds: number) => {
  const el = audioRef.value
  if (!el) return
  el.currentTime = Math.min(Math.max(0, el.currentTime + seconds), el.duration || 0)
  currentTime.value = el.currentTime
  showToast(seconds > 0 ? '快进 15 秒' : '快退 15 秒')
}

const togglePlay = async () => {
  const el = audioRef.value
  if (!el) return
  if (!audioSrc.value) {
    // 音源还没准备好（刚发布仍在转码），先记下播放意图，就绪后自动播
    if (Number(media.value?.transcodeStatus) === 3) {
      showToast('音源处理失败，请稍后重试')
      return
    }
    pendingPlay = true
    scheduleSourceRetry('音源正在转码，完成后自动播放')
    return
  }
  try {
    if (el.paused) {
      await el.play()
      playing.value = true
    } else {
      el.pause()
      playing.value = false
    }
  } catch (e) {
    // HLS 清单还没解析完时先占位，解析完成后自动开播
    if (hls) {
      pendingPlay = true
      showToast('正在缓冲，稍后自动播放')
      return
    }
    showToast('播放失败，请稍后重试')
  }
}

const setSpeed = (speed: number) => {
  currentSpeed.value = speed
  if (audioRef.value) {
    audioRef.value.playbackRate = speed
  }
  showSpeed.value = false
}

const toggleTranscript = () => {
  showTranscript.value = !showTranscript.value
}

const onEnded = () => {
  playing.value = false
  // 课程课时播完：上报完成，供周报统计
  reportLearnProgress(1)
  // 播放列表顺序播放下一集
  const index = playlist.value.findIndex(item => String(item.id) === mediaId.value)
  if (index >= 0 && index < playlist.value.length - 1) {
    autoPlayNext.value = true
    switchMedia(playlist.value[index + 1])
  }
}

const onError = () => {
  playing.value = false
  showToast('音源加载失败')
}

const handleDownload = () => {
  if (!audioSrc.value) {
    showToast('暂无可下载的音源')
    return
  }
  const link = document.createElement('a')
  link.href = audioSrc.value
  link.download = `${media.value?.title || '声音'}.mp3`
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  showToast('已开始下载，若被浏览器拦截请长按音源另存')
}

const handleShare = async () => {
  const shareUrl = window.location.href
  if (navigator.share) {
    try {
      await navigator.share({title: media.value?.title || '声音详情', url: shareUrl})
      return
    } catch (e: any) {
      if (e?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(shareUrl)
    showToast('链接已复制')
  } catch (e) {
    showToast('复制失败，请手动复制地址栏链接')
  }
}

/** 收藏 / 取消收藏专辑 */
const toggleSubscribe = async () => {
  const album = albumInfo.value
  if (!album || subscribeLoading.value) return
  const creatorId = String(album.creatorMemberId || creatorMemberId.value)
  subscribeLoading.value = true
  try {
    if (subscribed.value) {
      await useCancelAlbumSubscription({subscribedAlbumId: String(album.id), subscribedCreatorMemberId: creatorId})
      subscribed.value = false
      album.subscriptionCount = Math.max(0, Number(album.subscriptionCount || 0) - 1)
      showToast('已取消收藏')
    } else {
      await useCreateAlbumSubscription({subscribedAlbumId: String(album.id), subscribedCreatorMemberId: creatorId})
      subscribed.value = true
      album.subscriptionCount = Number(album.subscriptionCount || 0) + 1
      showToast('收藏成功，作者会收到你的支持')
    }
  } catch (e) {
    showToast('操作失败，请稍后重试')
  } finally {
    subscribeLoading.value = false
  }
}

/** 查询当前用户是否已收藏该专辑 */
const loadSubscribeState = async (album: Album) => {
  subscribed.value = false
  try {
    const {data} = await useIsSubscribed(String(album.creatorMemberId || creatorMemberId.value), String(album.id))
    subscribed.value = Boolean(data)
  } catch (e) {
    // 未登录或接口不可用时保持默认未收藏态
  }
}

/** 跳到主播主页 */
const goStreamer = (memberId?: string) => {
  const id = memberId || creatorMemberId.value
  if (!id) return
  router.push({path: '/streamer/streamerDetail', query: {memberId: id}})
}

/** 好伙伴：同一批全站主播里按分类挑，排除当前作者 */
const loadPartners = async () => {
  if (allStreamers.length) {
    syncPartners()
    return
  }
  try {
    const {data} = await useLoadStreamerSourceAlbums(200)
    const list = aggregateStreamers(data || [], 24)
    const withAvatar = await fillStreamerAvatars(list.slice(0, 12), async (id) => {
      const {data: item} = await useLoadStreamerProfile(id)
      return item
    })
    allStreamers = [...withAvatar, ...list.slice(12)]
    syncPartners()
  } catch (e) {
    partners.value = []
  }
}

const syncPartners = () => {
  const current: StreamerSummary = {
    memberId: creatorMemberId.value,
    nickname: authorName.value,
    coverUrl: albumInfo.value?.coverUrl || '',
    albumCount: otherAlbums.value.length || 1,
    viewsCount: Number(albumInfo.value?.viewsCount || 0),
    categoryLevel1Id: albumInfo.value?.categoryLevel1Id || '',
    categoryLevel1Name: albumInfo.value?.categoryLevel1Name || '',
    albums: albumInfo.value ? [albumInfo.value] : [],
  }
  partners.value = pickStreamerPartners(allStreamers, current, 8)
}

const openPlaylist = () => {
  if (!playlist.value.length) {
    showToast('播放列表为空')
    return
  }
  showPlaylist.value = true
}

const switchMedia = (item: Partial<MediaData>) => {
  if (!item?.id) return
  showPlaylist.value = false
  router.replace({
    path: '/sound/audioDetail',
    query: {
      albumId: String(item.albumId || albumId.value || ''),
      mediaId: String(item.id),
      creatorMemberId: String(item.creatorMemberId || creatorMemberId.value),
    },
  })
}

const goAlbum = () => {
  if (!albumInfo.value) return
  router.push({path: '/album/albumDetail', query: {albumId: albumInfo.value.id, albumCreatorMemberId: albumInfo.value.creatorMemberId}})
}

const goOtherAlbum = (item: Album) => {
  router.push({path: '/album/albumDetail', query: {albumId: item.id, albumCreatorMemberId: item.creatorMemberId}})
}

const vote = (option: { label: string; count: number }) => {
  if (votedLabel.value === option.label) {
    showToast('今天已经投过这一项了')
    return
  }
  if (votedLabel.value) {
    const prev = voteOptions.value.find(item => item.label === votedLabel.value)
    if (prev) prev.count = Math.max(0, prev.count - 1)
  }
  option.count += 1
  votedLabel.value = option.label
  showVote.value = false
  showToast('投票成功')
}

const sendTip = () => {
  showTip.value = false
  showToast(`感谢打赏 ${tipAmount.value} 元（演示）`)
}

const clearTimer = () => {
  if (timerId) {
    window.clearInterval(timerId)
    timerId = undefined
  }
  timerRemain.value = 0
}

const setTimer = (minutes: number) => {
  clearTimer()
  timerMinutes.value = minutes
  showTimer.value = false
  if (!minutes) return
  timerRemain.value = minutes * 60
  timerId = window.setInterval(() => {
    timerRemain.value -= 1
    if (timerRemain.value <= 0) {
      clearTimer()
      timerMinutes.value = 0
      audioRef.value?.pause()
      playing.value = false
      showToast('定时结束，已暂停播放')
    }
  }, 1000)
  showToast(`已开启 ${minutes} 分钟定时关闭`)
}

const loadDetail = async () => {
  if (!mediaId.value || !creatorMemberId.value) {
    showToast('缺少作品参数')
    loading.value = false
    return
  }
  loading.value = true
  clearSourceRetry()
  sourceRetryCount = 0
  albumInfo.value = null
  playlist.value = []
  otherAlbums.value = []
  subscribed.value = false
  // 文字稿与作品详情并行拉取，转写中会自动轮询
  transcriptData.value = null
  loadTranscript()
  try {
    media.value = (await videoStore.queryMediaById(creatorMemberId.value, mediaId.value)) || {}
    duration.value = (media.value.durationInMs || 0) / 1000
  } catch (e) {
    showToast('作品加载失败')
  } finally {
    loading.value = false
  }

  // 专辑、播放列表、主播其他专辑互不影响
  const currentAlbumId = String(media.value.albumId || albumId.value || '')
  const albumCreatorId = String(media.value.creatorMemberId || creatorMemberId.value)

  if (currentAlbumId) {
    useQueryAlbum(albumCreatorId, currentAlbumId)
        .then(({data}) => {
          albumInfo.value = data || null
          if (data) loadSubscribeState(data)
        })
        .catch(() => undefined)
    // 专辑里可能混排视频，这里只保留音频类（非 0）做播放列表
    albumStore.listMediaByAlbum(currentAlbumId, '0', 30, -1)
        .then((data: any) => {
          const all: Partial<MediaData>[] = data?.list || []
          const audios = all.filter(item => Number(item.mediaType) !== 0)
          playlist.value = audios.length ? audios : all
        })
        .catch(() => undefined)
  }

  albumStore.listStreamerOtherAlbums(albumCreatorId, currentAlbumId)
      .then((data: any) => {
        otherAlbums.value = data || []
      })
      .catch(() => undefined)

  // 伙伴列表与专辑/播放列表并行加载
  loadPartners()
}

onMounted(async () => {
  if (inLearnMode.value) learnStore.loadChildren().catch(() => undefined)
  await loadDetail()
  const el = audioRef.value
  if (!el) return
  el.playbackRate = currentSpeed.value
  if (autoPlayNext.value) {
    pendingPlay = true
    el.play().then(() => (playing.value = true)).catch(() => undefined)
    autoPlayNext.value = false
  }
  await prepareSource()
  el.playbackRate = currentSpeed.value
})

// 切换集数：重新拉数据，并保持当前倍速
watch(() => route.query.mediaId, async (newId, oldId) => {
  if (!newId || newId === oldId) return
  const shouldPlay = playing.value || autoPlayNext.value
  await loadDetail()
  const el = audioRef.value
  if (!el) return
  currentTime.value = 0
  seekValue.value = 0
  duration.value = (media.value?.durationInMs || 0) / 1000
  await prepareSource()
  el.playbackRate = currentSpeed.value
  if (shouldPlay) {
    pendingPlay = true
    el.play().then(() => (playing.value = true)).catch(() => undefined)
  }
})

// 文字稿自动跟随当前句：只滚动文字稿内部容器，并把当前句放在中间
const scrollToActiveLine = (behavior: ScrollBehavior = 'smooth') => {
  const container = transcriptRef.value?.querySelector<HTMLElement>('.transcript__body')
  const line = container?.querySelector<HTMLElement>('.transcript__line.is-active')
  if (!container || !line) return
  const target = line.offsetTop - (container.clientHeight - line.offsetHeight) / 2
  container.scrollTo({top: Math.max(0, target), behavior})
}

watch(activeLine, () => {
  if (!showTranscript.value) return
  // 等 DOM 上的 is-active 换到新的一行后再滚动，否则会滚到上一句
  nextTick(() => scrollToActiveLine())
})

watch(showTranscript, (open) => {
  if (open) {
    nextTick(() => scrollToActiveLine('auto'))
  }
})

onBeforeUnmount(() => {
  reportLearnProgress(0)
  audioRef.value?.pause()
  clearSourceRetry()
  destroyHls()
  clearTimer()
  clearTranscriptTimer()
})
</script>

<style scoped lang="scss">
.audio-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: #f4f5f8;
}

.head-action {
  font-size: 1.05rem;
  color: #1f2b3d;
}

.audio-loading {
  display: flex;
  justify-content: center;
  padding: 3rem 0;
}

/* ① 播放区 */
.stage {
  margin: 0.55rem 0.7rem 0.85rem;
  padding: 1.15rem 0.95rem 1rem;
  border-radius: 1.2rem;
  background: linear-gradient(160deg, #2f3644 0%, #1d222c 100%);
  box-shadow: 0 10px 26px rgba(23, 28, 38, 0.28);
  color: #fff;

  &__top {
    display: flex;
    gap: 0.75rem;
  }

  &__cover {
    flex: none;
    width: 6.3rem;
    height: 6.3rem;
    border-radius: 1rem;
    overflow: hidden;
    border: 0.16rem solid rgba(255, 255, 255, 0.16);
    background: #2a303c;

    &.is-playing {
      animation: cover-pulse 3.4s ease-in-out infinite;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  &__title {
    margin: 0;
    font-size: 1.02rem;
    font-weight: 700;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__album {
    margin: 0.32rem 0 0;
    font-size: 0.68rem;
    color: rgba(255, 255, 255, 0.62);
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
  }

  &__stats {
    display: flex;
    gap: 0.7rem;
    margin-top: 0.42rem;
    font-size: 0.66rem;
    color: rgba(255, 255, 255, 0.58);

    span {
      display: inline-flex;
      align-items: center;
      gap: 0.15rem;
    }
  }

  &__tip {
    margin: 0.6rem 0 0;
    text-align: center;
    font-size: 0.68rem;
    color: rgba(255, 255, 255, 0.55);
  }
}

@keyframes cover-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.015); }
}

/* 文字稿 */
.transcript {
  margin-top: 0.9rem;
  padding: 0.65rem 0.7rem;
  border-radius: 0.85rem;
  background: rgba(255, 255, 255, 0.07);

  &__head {
    display: flex;
    justify-content: space-between;
    font-size: 0.66rem;
    color: rgba(255, 255, 255, 0.55);
  }

  &__body {
    position: relative;
    max-height: 10.5rem;
    margin-top: 0.35rem;
    padding: 0.15rem 0.2rem 0.25rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  &__line {
    display: flex;
    gap: 0.35rem;
    margin: 0 -0.15rem;
    padding: 0.2rem 0.3rem;
    border-radius: 0.45rem;
    font-size: 0.75rem;
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.5);
    transition: color 0.2s ease, background-color 0.2s ease;

    &.is-active {
      color: #fff;
      font-weight: 600;
      background: rgba(255, 143, 192, 0.18);
    }
  }

  &__time {
    flex: none;
    padding-top: 0.04rem;
    font-style: normal;
    font-size: 0.6rem;
    color: rgba(255, 255, 255, 0.35);
    font-variant-numeric: tabular-nums;

    .is-active & {
      color: rgba(255, 255, 255, 0.7);
    }
  }

  &__state {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem;
    margin-top: 0.4rem;
    font-size: 0.7rem;
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.65);
  }

  &__retry {
    margin-left: 0.2rem;
    padding: 0.12rem 0.45rem;
    border: 1px solid rgba(255, 255, 255, 0.28);
    border-radius: 0.5rem;
    background: transparent;
    color: #fff;
    font-size: 0.62rem;

    &:active {
      opacity: 0.7;
    }
  }

  &__teaser {
    margin-top: 0.32rem;
    font-size: 0.76rem;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.86);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

/* 工具行 */
.toolbar {
  display: flex;
  margin-top: 0.9rem;
  padding-top: 0.7rem;
  border-top: 1px solid rgba(255, 255, 255, 0.09);

  &__item {
    flex: 1;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 0.16rem;
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.75);
    font-size: 0.64rem;

    .van-icon {
      font-size: 0.95rem;
    }

    &.active {
      color: #ffd166;
    }
  }
}

/* 进度 */
.progress {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 0.55rem;

  &__time {
    flex: none;
    min-width: 2.1rem;
    font-size: 0.62rem;
    color: rgba(255, 255, 255, 0.55);
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  &__range {
    flex: 1;
    height: 0.2rem;
    appearance: none;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
    outline: none;

    &::-webkit-slider-thumb {
      appearance: none;
      width: 0.6rem;
      height: 0.6rem;
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.25);
    }
  }
}

/* 控制行 */
.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.7rem;
  padding: 0 0.15rem;

  &__mini {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 0.12rem;
    min-width: 2.3rem;
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.7);
    font-size: 0.6rem;

    .van-icon {
      font-size: 1rem;
    }
  }

  &__step {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.05rem;
    height: 2.05rem;
    border: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.12);
    color: #fff;

    .van-icon {
      font-size: 0.95rem;
      margin-top: -0.14rem;
    }

    /* 快退：把三角翻转成朝左，和快进对称 */
    &--back .van-icon {
      transform: rotate(180deg);
    }

    em {
      position: absolute;
      bottom: 0.2rem;
      font-size: 0.42rem;
      font-style: normal;
      color: rgba(255, 255, 255, 0.8);
    }
  }

  &__main {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.2rem;
    height: 3.2rem;
    border: none;
    border-radius: 50%;
    color: #202531;
    background: #fff;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);

    .van-icon {
      font-size: 1.25rem;
    }

    &:disabled {
      background: rgba(255, 255, 255, 0.4);
      box-shadow: none;
    }
  }
}

/* 通用卡片 */
.card {
  margin: 0 0.7rem 0.75rem;
  padding: 0.8rem 0.85rem;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h2 {
      margin: 0;
      font-size: 0.86rem;
      font-weight: 700;
      color: #1f2b3d;
    }
  }

  &__sub {
    font-size: 0.64rem;
    color: #9aa4b2;

    &--link {
      display: inline-flex;
      align-items: center;
      gap: 0.06rem;
      color: #ff4d88;
      font-weight: 600;
    }
  }

  &__text {
    margin: 0 0 0.5rem;
    font-size: 0.74rem;
    line-height: 1.65;
    color: #5d6a7e;
    white-space: pre-wrap;
  }
}

.meta-row {
  display: flex;
  justify-content: space-between;
  padding: 0.26rem 0;
  font-size: 0.7rem;
  color: #8d97a6;

  span:last-child {
    max-width: 62%;
    color: #3d4a5d;
    text-align: right;
    word-break: break-all;
  }
}

/* 专辑 */
/* 作者与收益 */
.author-card {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.author-album {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.55rem;
  border-radius: 0.8rem;
  background: #f7f9fc;

  &__cover {
    flex: none;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 0.65rem;
    object-fit: cover;
    background: #eef1f6;
  }

  &__info {
    flex: 1;
    min-width: 0;

    h3 {
      margin: 0;
      font-size: 0.82rem;
      font-weight: 600;
      color: #1f2b3d;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__meta {
    display: flex;
    gap: 0.55rem;
    margin: 0.3rem 0 0;
    font-size: 0.64rem;
    color: #9aa4b2;
  }

  &__arrow {
    flex: none;
    color: #c3cad6;
  }
}

.earn-row {
  display: flex;
  gap: 0.5rem;
}

.earn {
  flex: 1;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 0.18rem;
  padding: 0.5rem 0;
  border: 1px solid #ffe0ec;
  border-radius: 0.75rem;
  background: #fff6fa;
  color: #ff4d88;
  font-size: 0.66rem;

  .van-icon {
    font-size: 1.05rem;
  }

  &.is-on {
    border-color: #ff4d88;
    background: #ff4d88;
    color: #fff;
  }

  &:disabled {
    opacity: 0.6;
  }
}

/* 主播的好伙伴 */
.partner-scroll {
  display: flex;
  gap: 0.7rem;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 0.1rem;

  &::-webkit-scrollbar {
    display: none;
  }
}

.partner {
  flex: 0 0 auto;
  width: 3.3rem;
  text-align: center;

  img {
    width: 2.7rem;
    height: 2.7rem;
    border-radius: 50%;
    object-fit: cover;
    border: 1px solid #f0f2f6;
    background: #eef1f6;
  }

  &__name {
    margin: 0.28rem 0 0;
    font-size: 0.66rem;
    color: #1f2b3d;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    margin: 0.1rem 0 0;
    font-size: 0.58rem;
    color: #9aa4b2;
  }
}

/* 评论弹层：评论组件默认按整页绝对定位，弹层里改回文档流由外层滚动 */
.comment-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;

  :deep(.comment-list-container) {
    position: relative;
    height: auto;
    margin-bottom: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 0.9rem 0.5rem;
    border-bottom: 1px solid #f2f4f8;
    font-size: 0.82rem;
    font-weight: 600;
    color: #1f2b3d;

    .van-icon {
      font-size: 0.9rem;
      color: #9aa4b2;
    }
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
}

/* 投票 */
.vote-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.vote {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.6rem;
  border: 1px solid #e8ecf3;
  border-radius: 999px;
  background: #f8fafc;
  font-size: 0.7rem;
  color: #4a5768;

  &__count {
    color: #9aa4b2;
    font-size: 0.64rem;
  }

  &.is-voted {
    border-color: #ffc7de;
    background: #fff0f7;
    color: #e2559a;

    .vote__count {
      color: #e2559a;
    }
  }
}

.tip {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 0.7rem;
  padding-top: 0.6rem;
  border-top: 1px dashed #eef1f6;

  &__label {
    flex: none;
    font-size: 0.72rem;
    color: #8d97a6;
  }

  &__amounts {
    flex: 1;
    display: flex;
    gap: 0.3rem;
    overflow-x: auto;
  }

  &__amount {
    flex: none;
    padding: 0.26rem 0.5rem;
    border: 1px solid #e8ecf3;
    border-radius: 999px;
    background: #fff;
    font-size: 0.68rem;
    color: #4a5768;

    &.is-active {
      border-color: #ffb3d1;
      color: #e2559a;
      background: #fff6fa;
    }
  }

  &__submit {
    flex: none;
    padding: 0.34rem 0.8rem;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff8fc0 0%, #ea5a9b 100%);
    color: #fff;
    font-size: 0.7rem;
    font-weight: 600;
  }
}

/* 其他专辑横滑 */
.album-scroll {
  display: flex;
  gap: 0.6rem;
  overflow-x: auto;
  padding-bottom: 0.1rem;
}

.album-mini {
  flex: none;
  width: 5rem;

  img {
    width: 5rem;
    height: 5rem;
    border-radius: 0.7rem;
    object-fit: cover;
    background: #eef1f6;
  }

  &__name {
    margin: 0.3rem 0 0;
    font-size: 0.7rem;
    color: #2f3a4b;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__meta {
    margin: 0.16rem 0 0;
    font-size: 0.62rem;
    color: #9aa4b2;
  }
}

/* 同系列 */
.series {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0;
  border-bottom: 1px solid #f2f4f8;

  &:last-child {
    border-bottom: none;
  }

  img {
    flex: none;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.55rem;
    object-fit: cover;
    background: #eef1f6;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.76rem;
    color: #2f3a4b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: flex;
    gap: 0.5rem;
    margin: 0.2rem 0 0;
    font-size: 0.62rem;
    color: #9aa4b2;
  }

  &__play {
    flex: none;
    color: #ff8fc0;
    font-size: 1.1rem;
  }
}

/* 弹层 */
.sheet {
  padding: 0.9rem 0.9rem 1.2rem;

  &__title {
    margin: 0 0 0.5rem;
    font-size: 0.84rem;
    font-weight: 600;
    text-align: center;
    color: #1f2b3d;
  }

  &__item {
    display: block;
    width: 100%;
    padding: 0.65rem 0;
    border: none;
    border-bottom: 1px solid #f4f6f9;
    background: transparent;
    font-size: 0.8rem;
    color: #3d4a5d;

    &.is-active {
      color: #e2559a;
      font-weight: 600;
    }
  }

  &__note {
    margin: 0.6rem 0 0;
    font-size: 0.68rem;
    color: #9aa4b2;
    text-align: center;
  }

  &__scroll {
    max-height: 48vh;
    overflow-y: auto;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.55rem 0.1rem;
    border-bottom: 1px solid #f4f6f9;
    font-size: 0.76rem;
    color: #3d4a5d;

    &.is-active {
      color: #e2559a;
      font-weight: 600;
    }
  }

  &__index {
    flex: none;
    width: 3.2rem;
    font-size: 0.62rem;
    color: #e2559a;
  }

  &__name {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__time {
    flex: none;
    font-size: 0.64rem;
    color: #9aa4b2;
  }
}

/* 打赏弹层：金额平铺，按钮通栏 */
.sheet--tip {
  .tip__amounts {
    flex: none;
    flex-wrap: wrap;
    gap: 0.45rem;
    overflow: visible;
  }

  .tip__amount {
    flex: none;
    padding: 0.45rem 0.8rem;
    font-size: 0.74rem;
  }

  .tip__submit {
    width: 100%;
    margin-top: 0.9rem;
    padding: 0.62rem 0;
    border-radius: 0.7rem;
    font-size: 0.8rem;
  }
}
</style>