<template>
  <div class="manuscript-page">
    <HeaderTop go-back="true" head-title="稿件管理" go-back-url="/member">
      <template #actions>
        <van-icon name="add-o" @click="goPublish"/>
      </template>
    </HeaderTop>

    <!-- 数据概览 -->
    <section class="overview">
      <div class="overview__item">
        <b>{{ totalCount }}</b>
        <span>稿件总数</span>
      </div>
      <div class="overview__item">
        <b>{{ numberFormat(totalPlay) }}</b>
        <span>累计播放</span>
      </div>
      <div class="overview__item">
        <b>{{ numberFormat(totalComment) }}</b>
        <span>累计评论</span>
      </div>
    </section>

    <!-- 筛选 -->
    <section class="manuscript-body">
      <van-tabs v-model:active="activeTab" shrink>
        <van-tab name="all" title="全部"/>
        <van-tab :name="0" title="视频"/>
        <van-tab :name="1" title="音频"/>
      </van-tabs>

      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <van-list
            v-model:loading="listLoading"
            :finished="isFinished"
            :finished-text="visibleList.length ? '没有更多稿件了' : ''"
            :immediate-check="false"
            @load="onLoad"
        >
          <div v-if="visibleList.length" class="manuscript-list">
            <article v-for="item in visibleList" :key="item.id" class="manuscript-card">
              <div class="manuscript-card__cover" :class="{'is-video': item.mediaType === 0}" @click="goPlay(item)">
                <van-image :src="item.coverUrl" :alt="item.title" fit="cover"/>
                <span v-if="item.durationInMs" class="manuscript-card__duration">
                  {{ durationText(item.durationInMs) }}
                </span>
              </div>

              <div class="manuscript-card__content">
                <div class="manuscript-card__top">
                  <h3 class="manuscript-card__title" @click="goPlay(item)">{{ item.title || '未命名稿件' }}</h3>
                  <span class="manuscript-card__status">已发布</span>
                </div>

                <div class="manuscript-card__meta">
                  <span class="manuscript-card__meta-item">{{ item.mediaType === 0 ? '视频' : '音频' }}</span>
                  <span class="manuscript-card__meta-item">稿件号 {{ item.id }}</span>
                  <span class="manuscript-card__meta-item">{{ formatTime(item.createTime) }}</span>
                </div>

                <div class="manuscript-card__stats">
                  <span class="manuscript-card__stat">
                    <IconPark :icon="Play" theme="filled" :size="11"/>
                    {{ numberFormat(item.playCount || 0) }}
                  </span>
                  <span class="manuscript-card__stat">
                    <IconPark :icon="Comment" theme="filled" :size="11"/>
                    {{ item.commentCount || 0 }}
                  </span>
                  <span class="manuscript-card__stat">
                    <IconPark :icon="Like" theme="filled" :size="11"/>
                    {{ numberFormat(item.praisedCount || 0) }}
                  </span>
                  <span v-if="item.albumName" class="manuscript-card__stat manuscript-card__stat--album">
                    {{ item.albumName }}
                  </span>
                </div>

                <div class="manuscript-card__actions">
                  <button type="button" class="manuscript-card__action manuscript-card__action--primary"
                          @click="goPlay(item)">查看
                  </button>
                  <button type="button" class="manuscript-card__action" @click="onShare(item)">分享</button>
                  <button type="button" class="manuscript-card__action manuscript-card__action--danger"
                          @click="onDelete(item)">删除
                  </button>
                </div>
              </div>
            </article>
          </div>

          <van-empty v-else-if="!listLoading" description="还没有稿件，去发布第一条吧">
            <van-button round type="primary" size="small" @click="goPublish">去发布</van-button>
          </van-empty>
        </van-list>
      </van-pull-refresh>
    </section>

    <!--发布作品：音频/视频二选一-->
    <van-action-sheet
        v-model:show="showPublish"
        title="发布作品"
        :actions="publishActions"
        cancel-text="取消"
        close-on-click-action
        @select="onPublishSelect"
    />
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRouter} from 'vue-router'
import {Comment, Like, Play} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {useDeleteMemberManuscript, useLoadMemberManuscript} from '@/api/creation/media_api.ts'
import type {MemberManuscript} from '@/api/creation/media_api.ts'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'

const PAGE_SIZE = 10

interface TypeState {
    list: MemberManuscript[]
    cursor: string | number
    finished: boolean
    loading: boolean
}

const router = useRouter()

const typeState = reactive<Record<'video' | 'audio', TypeState>>({
    video: {list: [], cursor: 0, finished: false, loading: false},
    audio: {list: [], cursor: 0, finished: false, loading: false},
})

const activeTab = ref<'all' | 0 | 1>('all')
const listLoading = ref(false)
const refreshing = ref(false)
// 发布面板（音频/视频）
const showPublish = ref(false)

const typeKey = (mediaType: number) => (mediaType === 0 ? 'video' : 'audio')

const numberFormat = useNumberFormat

const visibleList = computed(() => {
    if (activeTab.value === 'all') {
        return [...typeState.video.list, ...typeState.audio.list]
            .sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime())
    }
    return typeState[typeKey(activeTab.value)].list
})

const isFinished = computed(() => {
    if (activeTab.value === 'all') {
        return typeState.video.finished && typeState.audio.finished
    }
    return typeState[typeKey(activeTab.value)].finished
})

const totalCount = computed(() => typeState.video.list.length + typeState.audio.list.length)
const totalPlay = computed(() =>
    [...typeState.video.list, ...typeState.audio.list].reduce((sum, item) => sum + (item.playCount || 0), 0))
const totalComment = computed(() =>
    [...typeState.video.list, ...typeState.audio.list].reduce((sum, item) => sum + (item.commentCount || 0), 0))

const loadType = async (mediaType: number, reset = false) => {
    const state = typeState[typeKey(mediaType)]
    if (!reset && (state.finished || state.loading)) {
        return
    }
    if (reset) {
        state.cursor = 0
        state.finished = false
    }
    state.loading = true
    try {
        const res = await useLoadMemberManuscript(mediaType, state.cursor, PAGE_SIZE)
        const rows = res?.data ?? []
        state.list = reset ? rows : state.list.concat(rows)
        if (rows.length < PAGE_SIZE) {
            state.finished = true
        } else {
            state.cursor = rows[rows.length - 1].id
        }
    } catch (e) {
        state.finished = true
        showToast('稿件加载失败，请稍后重试')
    } finally {
        state.loading = false
    }
}

const loadScope = async (reset = false) => {
    if (activeTab.value === 'all') {
        await Promise.all([loadType(0, reset), loadType(1, reset)])
    } else {
        await loadType(activeTab.value, reset)
    }
}

const onLoad = async () => {
    listLoading.value = true
    try {
        await loadScope()
    } finally {
        listLoading.value = false
    }
}

const onRefresh = async () => {
    refreshing.value = true
    listLoading.value = false
    try {
        await loadScope(true)
    } finally {
        refreshing.value = false
    }
}

onMounted(async () => {
    listLoading.value = true
    try {
        await loadScope(true)
    } finally {
        listLoading.value = false
    }
})

const durationText = (ms?: number) => {
    if (!ms || ms <= 0) return ''
    const totalSec = Math.floor(ms / 1000)
    const h = Math.floor(totalSec / 3600)
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

const formatTime = (time?: string) => {
    if (!time) return '刚刚'
    const ts = new Date(time).getTime()
    if (isNaN(ts)) return '刚刚'
    const diffMin = (Date.now() - ts) / 60000
    if (diffMin < 1) return '刚刚'
    if (diffMin < 60) return `${Math.floor(diffMin)}分钟前`
    if (diffMin < 1440) return `${Math.floor(diffMin / 60)}小时前`
    if (diffMin < 43200) return `${Math.floor(diffMin / 1440)}天前`
    return formatDate(new Date(ts), 'yyyy-MM-dd')
}

const goPlay = (item: MemberManuscript) => {
    // 音频（含音频节目）走独立的声音详情页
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

const goPublish = () => {
    showPublish.value = true
}

const publishActions = [
    {name: '上传音频', subname: '支持 mp3 / m4a / wav 等常见格式，200MB 内', type: 'audio'},
    {name: '上传视频', subname: '支持 mp4 / mov 等常见格式，200MB 内', type: 'video'},
]

const onPublishSelect = (action: { type?: string }) => {
    router.push({name: 'quickUpload', query: {type: action?.type || 'audio'}})
}

const onShare = async (item: MemberManuscript) => {
    const detailPath = Number(item.mediaType) === 0 ? 'soundDetail' : 'audioDetail'
    const url = `${window.location.origin}${window.location.pathname}#/sound/${detailPath}?mediaId=${item.id}&creatorMemberId=${item.creatorMemberId ?? ''}`
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(url)
            showToast('稿件链接已复制')
            return
        }
        const textarea = document.createElement('textarea')
        textarea.value = url
        textarea.style.position = 'fixed'
        textarea.style.top = '-9999px'
        document.body.appendChild(textarea)
        textarea.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(textarea)
        showToast(ok ? '稿件链接已复制' : '复制失败，请稍后重试')
    } catch (e) {
        showToast('复制失败，请稍后重试')
    }
}

const onDelete = async (item: MemberManuscript) => {
    try {
        await showConfirmDialog({
            title: '删除稿件',
            message: `确定删除「${item.title || '未命名稿件'}」吗？删除后不可恢复。`,
            confirmButtonColor: '#d23931',
        })
    } catch (e) {
        return
    }
    try {
        await useDeleteMemberManuscript(String(item.id))
        const state = typeState[typeKey(item.mediaType)]
        state.list = state.list.filter((row) => row.id !== item.id)
        showToast('稿件已删除')
    } catch (e) {
        showToast('删除失败，请稍后重试')
    }
}
</script>

<style lang="scss" scoped>
.manuscript-page {
    min-height: 100vh;
    padding-bottom: 1.5rem;
    background: var(--body-bg, #f5f5f5);
}

.overview {
    display: flex;
    margin: 0.5rem 0.6rem 0;
    padding: 0.75rem 0.4rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    &__item {
        position: relative;
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;

        &:not(:last-child)::after {
            content: '';
            position: absolute;
            right: 0;
            top: 20%;
            width: 1px;
            height: 60%;
            background: rgba(0, 0, 0, 0.06);
        }

        b {
            color: var(--text, #333);
            font-size: 1.05rem;
            font-weight: 700;
            line-height: 1.2;
        }

        span {
            margin-top: 0.15rem;
            color: var(--text-secondary, #999);
            font-size: 0.58rem;
        }
    }
}

.manuscript-body {
    margin: 0.5rem 0.6rem 0;
    padding: 0.2rem 0.5rem 0;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    :deep(.van-tabs__wrap) {
        height: 2.1rem;
    }

    :deep(.van-tab) {
        font-size: 0.7rem;
    }
}

.manuscript-list {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    padding: 0.5rem 0 1rem;
}

.manuscript-card {
    display: flex;
    gap: 0.65rem;
    padding: 0.7rem;
    border: 1px solid rgba(0, 0, 0, 0.04);
    border-radius: 0.7rem;
    background: var(--module-bg, #fff);
    box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);

    &__cover {
        position: relative;
        flex: 0 0 5.2rem;
        width: 5.2rem;
        height: 3.6rem;
        border-radius: 0.45rem;
        overflow: hidden;
        background: var(--body-bg, #f0f0f0) url('@/assets/images/tv.png') no-repeat center / 1.6rem;
        cursor: pointer;

        :deep(.van-image),
        :deep(img) {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
    }

    &__duration {
        position: absolute;
        right: 0.25rem;
        bottom: 0.25rem;
        padding: 0.02rem 0.26rem;
        border-radius: 0.2rem;
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        font-size: 0.52rem;
        line-height: 1.5;
    }

    &__content {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
    }

    &__top {
        display: flex;
        align-items: flex-start;
        gap: 0.35rem;
    }

    &__title {
        flex: 1;
        margin: 0;
        color: var(--text, #333);
        font-size: 0.78rem;
        font-weight: 600;
        line-height: 1.35;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 1;
        overflow: hidden;
        word-break: break-all;
        cursor: pointer;
    }

    &__status {
        flex: none;
        padding: 0.02rem 0.28rem;
        border-radius: 999px;
        background: rgba(92, 184, 92, 0.12);
        color: #3f9c3f;
        font-size: 0.52rem;
        line-height: 1.6;
    }

    &__meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-top: 0.3rem;
        color: var(--text-secondary, #999);
        font-size: 0.58rem;
    }

    &__meta-item {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
    }

    &__stats {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3rem;
        margin-top: 0.35rem;
    }

    &__stat {
        display: inline-flex;
        align-items: center;
        gap: 0.15rem;
        padding: 0.06rem 0.3rem;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.035);
        color: var(--text-secondary, #999);
        font-size: 0.56rem;
        line-height: 1.5;

        &--album {
            max-width: 6rem;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            display: inline-block;
        }
    }

    &__actions {
        display: flex;
        gap: 0.4rem;
        margin-top: auto;
        padding-top: 0.55rem;
    }

    &__action {
        flex: 1;
        min-width: 0;
        height: 1.6rem;
        border: 1px solid var(--border, #e5e5e5);
        border-radius: 999px;
        background: transparent;
        color: var(--text-secondary, #666);
        font-size: 0.62rem;
        line-height: 1;

        &:active {
            opacity: 0.75;
        }

        &--primary {
            border-color: $blue;
            color: $blue;
        }

        &--danger {
            color: #d23931;
        }
    }
}

:global(#root-body.dark) .manuscript-card {
    border-color: rgba(255, 255, 255, 0.06);
    box-shadow: none;

    .manuscript-card__stat {
        background: rgba(255, 255, 255, 0.06);
    }
}
</style>