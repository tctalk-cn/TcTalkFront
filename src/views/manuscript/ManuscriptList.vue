<template>
  <div class="manuscript-page" :class="{'is-managing': managing}">
    <HeaderTop go-back="true" head-title="稿件管理" go-back-url="/member">
      <template #actions>
        <!-- 管理态：切换批量选择；退出管理态时清空已选，避免残留选中项误删 -->
        <button type="button" class="header-action" @click="toggleManage">
          {{ managing ? '完成' : '管理' }}
        </button>
        <van-icon name="add-o" @click="goPublish"/>
      </template>
    </HeaderTop>

    <!-- 数据概览：全部取自后端全量聚合（不能按已加载分页累加，否则没翻到的页会少算） -->
    <section class="overview">
      <div class="overview__item">
        <b>{{ numberFormat(stat.totalCount) }}</b>
        <span>稿件总数</span>
      </div>
      <div class="overview__item">
        <b>{{ numberFormat(stat.totalPlay) }}</b>
        <span>累计播放</span>
      </div>
      <div class="overview__item">
        <b>{{ numberFormat(stat.totalComment) }}</b>
        <span>累计评论</span>
      </div>
      <div class="overview__item">
        <b>{{ numberFormat(stat.totalPraised) }}</b>
        <span>累计点赞</span>
      </div>
    </section>

    <section class="manuscript-body">
      <!-- 标题搜索：输入变化后 300ms 防抖再查，避免每敲一个字打一次接口 -->
      <van-search
          v-model="keyword"
          class="manuscript-search"
          placeholder="搜索稿件标题"
          shape="round"
      />

      <!-- 排序：new/old 走ID游标，play/praise 走 offset，切换时重载列表 -->
      <div class="sort-bar">
        <button
            v-for="item in sortOptions"
            :key="item.value"
            type="button"
            class="sort-bar__item"
            :class="{'is-active': sort === item.value}"
            @click="onSortChange(item.value)"
        >{{ item.label }}
        </button>
      </div>

      <!-- 状态筛选：上传中/草稿是未发布的稿件，点进去继续编辑而不是新建一条数据 -->
      <div class="status-bar">
        <button
            v-for="item in statusOptions"
            :key="item.value"
            type="button"
            class="status-bar__item"
            :class="{'is-active': statusFilter === item.value}"
            @click="onStatusChange(item.value)"
        >{{ item.label }}
        </button>
      </div>

      <van-tabs v-model:active="activeTab" shrink @change="onTabChange">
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
            <article
                v-for="item in visibleList"
                :key="item.id"
                class="manuscript-card"
                :class="{'is-managing': managing, 'is-selected': isSelected(item)}"
                @click="onCardClick(item)"
            >
              <!-- 管理态展示勾选圈，点击整张卡片即切换选中 -->
              <div v-if="managing" class="manuscript-card__check">
                <van-icon :name="isSelected(item) ? 'checked' : 'circle'" :color="isSelected(item) ? '#ee5b3f' : '#c8c9cc'"/>
              </div>

              <div class="manuscript-card__cover" :class="{'is-video': item.mediaType === 0}" @click.stop="openItem(item)">
                <van-image :src="item.coverUrl" :alt="item.title" fit="cover"/>
                <span v-if="item.durationInMs" class="manuscript-card__duration">
                  {{ durationText(item.durationInMs) }}
                </span>
              </div>

              <div class="manuscript-card__content">
                <div class="manuscript-card__top">
                  <h3 class="manuscript-card__title" @click.stop="openItem(item)">{{ item.title || '未命名稿件' }}</h3>
                  <span
                      class="manuscript-card__status"
                      :class="statusClass(item.status)"
                  >{{ statusText(item.status) }}</span>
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

                <!-- 管理态隐藏单条操作，避免和批量删除混在一起误触 -->
                <div v-if="!managing" class="manuscript-card__actions">
                  <button v-if="isPublished(item)" type="button"
                          class="manuscript-card__action manuscript-card__action--primary"
                          @click.stop="goPlay(item)">查看
                  </button>
                  <!-- 三态统一继续编辑：带 manuscriptId 回上传页，发布时更新同一条数据 -->
                  <button type="button"
                          class="manuscript-card__action"
                          :class="{'manuscript-card__action--primary': !isPublished(item)}"
                          @click.stop="goEdit(item)">继续编辑
                  </button>
                  <button v-if="isPublished(item)" type="button" class="manuscript-card__action"
                          @click.stop="onShare(item)">分享
                  </button>
                  <button type="button" class="manuscript-card__action manuscript-card__action--danger"
                          @click.stop="onDelete(item)">删除
                  </button>
                </div>
              </div>
            </article>
          </div>

          <van-empty v-else-if="!listLoading" :description="emptyText">
            <van-button v-if="hasFilter" round size="small" @click="resetFilter">清空筛选</van-button>
            <van-button v-else round type="primary" size="small" @click="goPublish">去发布</van-button>
          </van-empty>
        </van-list>
      </van-pull-refresh>
    </section>

    <!-- 批量操作条：仅管理态出现；本页底部有 TabBar，需要抬起来避免被盖住 -->
    <div v-if="managing" class="batch-bar" :class="{'is-above-tabbar': hasTabBar}">
      <button type="button" class="batch-bar__btn" @click="toggleSelectAll">
        {{ allSelected ? '取消全选' : '全选本页' }}
      </button>
      <span class="batch-bar__tip">已选 {{ selectedIds.length }} 条</span>
      <button
          type="button"
          class="batch-bar__btn batch-bar__btn--danger"
          :disabled="!selectedIds.length"
          @click="onBatchDelete"
      >删除
      </button>
    </div>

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
import {computed, onMounted, onUnmounted, reactive, ref, watch} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRoute, useRouter} from 'vue-router'
import {Comment, Like, Play} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {
  useBatchDeleteMemberManuscript,
  useDeleteMemberManuscript,
  useLoadMemberManuscript,
  useQueryMemberManuscriptStat,
  MANUSCRIPT_STATUS,
} from '@/api/creation/media_api.ts'
import type {ManuscriptSort, MemberManuscript, MemberManuscriptStat} from '@/api/creation/media_api.ts'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'

const PAGE_SIZE = 10
// 搜索防抖：连续输入只发最后一次请求
const SEARCH_DEBOUNCE_MS = 300

interface TypeState {
    list: MemberManuscript[]
    // ID游标：new/old 排序使用
    cursor: string | number
    // 偏移量：play/praise 排序使用（排行榜没有单调游标）
    offset: number
    finished: boolean
    loading: boolean
}

const router = useRouter()
const route = useRoute()

// 本页挂在 Root 布局下，底部 TabBar 是否展示由路由 meta 决定；
// 批量操作条是 fixed 定位，要按 TabBar 是否存在抬高，否则会被 TabBar 压住
const hasTabBar = computed(() => !route.matched.some((record) => record.meta?.showTabBar === false))

const typeState = reactive<Record<'video' | 'audio', TypeState>>({
    video: {list: [], cursor: 0, offset: 0, finished: false, loading: false},
    audio: {list: [], cursor: 0, offset: 0, finished: false, loading: false},
})

const stat = reactive<MemberManuscriptStat>({
    totalCount: 0,
    audioCount: 0,
    videoCount: 0,
    totalPlay: 0,
    totalComment: 0,
    totalPraised: 0,
})

const activeTab = ref<'all' | 0 | 1>('all')
/** 状态筛选：all 表示不限（只排除已删除），其余对应后端 status 1/2/3 */
const statusFilter = ref<'all' | number>('all')
const listLoading = ref(false)
const refreshing = ref(false)
const keyword = ref('')
const sort = ref<ManuscriptSort>('new')
// 发布面板（音频/视频）
const showPublish = ref(false)
// 批量管理态与已选稿件ID（字符串化，避免 number/string 混用比较失效）
const managing = ref(false)
const selectedIds = ref<string[]>([])

const numberFormat = useNumberFormat

const sortOptions: Array<{ label: string; value: ManuscriptSort }> = [
    {label: '最新', value: 'new'},
    {label: '最早', value: 'old'},
    {label: '播放最多', value: 'play'},
    {label: '点赞最多', value: 'praise'},
]

/** 状态筛选口径与后端一致；未发布的两态也要能进列表继续编辑 */
const statusOptions: Array<{ label: string; value: 'all' | number }> = [
    {label: '全部', value: 'all'},
    {label: '已发布', value: MANUSCRIPT_STATUS.published},
    {label: '草稿', value: MANUSCRIPT_STATUS.draft},
    {label: '上传中', value: MANUSCRIPT_STATUS.uploading},
]

// 排行榜类排序不走ID游标，翻页要用 offset
const isRankSort = computed(() => sort.value === 'play' || sort.value === 'praise')

const typeKey = (mediaType: number) => (mediaType === 0 ? 'video' : 'audio')

const compareBySort = (a: MemberManuscript, b: MemberManuscript) => {
    if (sort.value === 'old') {
        return new Date(a.createTime).getTime() - new Date(b.createTime).getTime()
    }
    if (sort.value === 'play') {
        return (b.playCount || 0) - (a.playCount || 0)
    }
    if (sort.value === 'praise') {
        return (b.praisedCount || 0) - (a.praisedCount || 0)
    }
    return new Date(b.createTime).getTime() - new Date(a.createTime).getTime()
}

const visibleList = computed(() => {
    if (activeTab.value === 'all') {
        return [...typeState.video.list, ...typeState.audio.list].sort(compareBySort)
    }
    return [...typeState[typeKey(activeTab.value)].list].sort(compareBySort)
})

const isFinished = computed(() => {
    if (activeTab.value === 'all') {
        return typeState.video.finished && typeState.audio.finished
    }
    return typeState[typeKey(activeTab.value)].finished
})

const hasFilter = computed(() => !!keyword.value.trim())

const emptyText = computed(() => {
    if (hasFilter.value) {
        return `没有找到标题包含「${keyword.value.trim()}」的稿件`
    }
    return '还没有稿件，去发布第一条吧'
})

const allSelected = computed(() => visibleList.value.length > 0
    && visibleList.value.every((item) => selectedIds.value.includes(String(item.id))))

const isSelected = (item: MemberManuscript) => selectedIds.value.includes(String(item.id))

// 请求序号：关键词/排序/状态快速切换时丢弃过期响应，避免旧结果覆盖新结果
let reqSeq = 0

const isPublished = (item: MemberManuscript) => Number(item.status) === MANUSCRIPT_STATUS.published

/** 三态文案：未发布的两态给明确提示，避免用户以为数据丢了 */
const statusText = (status?: number) => {
    if (Number(status) === MANUSCRIPT_STATUS.draft) return '草稿'
    if (Number(status) === MANUSCRIPT_STATUS.uploading) return '上传中'
    return '已发布'
}

/** 给状态标签加样式类，颜色只做辅助区分，文字仍然可读 */
const statusClass = (status?: number) => {
    if (Number(status) === MANUSCRIPT_STATUS.draft) return 'is-draft'
    if (Number(status) === MANUSCRIPT_STATUS.uploading) return 'is-uploading'
    return ''
}

const loadStat = async () => {
    try {
        const res = await useQueryMemberManuscriptStat(
            statusFilter.value === 'all' ? undefined : statusFilter.value
        )
        const data = res?.data
        if (!data) return
        stat.totalCount = Number(data.totalCount || 0)
        stat.audioCount = Number(data.audioCount || 0)
        stat.videoCount = Number(data.videoCount || 0)
        stat.totalPlay = Number(data.totalPlay || 0)
        stat.totalComment = Number(data.totalComment || 0)
        stat.totalPraised = Number(data.totalPraised || 0)
    } catch (e) {
        // 概览失败不打断列表展示，保留上一次的数值
    }
}

const loadType = async (mediaType: number, reset = false, seq = reqSeq) => {
    const state = typeState[typeKey(mediaType)]
    if (!reset && (state.finished || state.loading)) {
        return
    }
    if (reset) {
        state.cursor = 0
        state.offset = 0
        state.finished = false
    }
    state.loading = true
    try {
        const res = await useLoadMemberManuscript(
            mediaType,
            state.cursor,
            PAGE_SIZE,
            keyword.value.trim(),
            sort.value,
            isRankSort.value ? state.offset : 0,
            statusFilter.value === 'all' ? undefined : statusFilter.value,
        )
        // 期间用户改了关键词/排序，本次结果已过期
        if (seq !== reqSeq) {
            return
        }
        const rows = res?.data ?? []
        state.list = reset ? rows : state.list.concat(rows)
        if (isRankSort.value) {
            state.offset = state.list.length
        } else if (rows.length) {
            state.cursor = rows[rows.length - 1].id
        }
        if (rows.length < PAGE_SIZE) {
            state.finished = true
        }
    } catch (e) {
        if (seq === reqSeq) {
            state.finished = true
            showToast('稿件加载失败，请稍后重试')
        }
    } finally {
        state.loading = false
    }
}

const loadScope = async (reset = false) => {
    const seq = reqSeq
    if (activeTab.value === 'all') {
        await Promise.all([loadType(0, reset, seq), loadType(1, reset, seq)])
    } else {
        await loadType(activeTab.value, reset, seq)
    }
}

/** 重新拉首屏：关键词/排序/筛选变化后调用，并同步刷新概览 */
const reload = async () => {
    // 手主动作（切排序、清筛选）可能和待执行的搜索防抖撞上，直接作废掉定时器
    if (searchTimer) {
        clearTimeout(searchTimer)
        searchTimer = null
    }
    reqSeq += 1
    selectedIds.value = []
    listLoading.value = true
    try {
        await loadScope(true)
    } finally {
        listLoading.value = false
    }
    await loadStat()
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
        await reload()
    } finally {
        refreshing.value = false
    }
}

const onTabChange = async () => {
    selectedIds.value = []
    listLoading.value = true
    try {
        await loadScope(true)
    } finally {
        listLoading.value = false
    }
}

// 搜索防抖：清空输入也走同一条链路，保证列表回到全量
let searchTimer: ReturnType<typeof setTimeout> | null = null
const scheduleSearch = () => {
    if (searchTimer) {
        clearTimeout(searchTimer)
    }
    searchTimer = setTimeout(() => {
        reload()
    }, SEARCH_DEBOUNCE_MS)
}

const resetFilter = () => {
    const hadKeyword = !!keyword.value
    keyword.value = ''
    sort.value = 'new'
    statusFilter.value = 'all'
    // 关键词从有到无会触发上面的 watch（300ms 后重载），这里只在没有关键词变化时补一次
    if (!hadKeyword) {
        reload()
    }
}

const onStatusChange = (value: 'all' | number) => {
    if (statusFilter.value === value) return
    statusFilter.value = value
    reload()
}

const onSortChange = (value: ManuscriptSort) => {
    if (sort.value === value) return
    sort.value = value
    reload()
}

onMounted(async () => {
    listLoading.value = true
    try {
        await loadScope(true)
    } finally {
        listLoading.value = false
    }
    await loadStat()
})

// 组件卸载时清掉防抖定时器，避免离开页面后仍发请求
onUnmounted(() => {
    if (searchTimer) {
        clearTimeout(searchTimer)
        searchTimer = null
    }
})

// van-search 的 v-model 变化统一走防抖（clear 与逐字输入都覆盖）
watch(keyword, () => {
    scheduleSearch()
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

/** 点封面/标题：已发布去详情，未发布回到上传页续编辑 */
const openItem = (item: MemberManuscript) => {
    if (managing.value) {
        toggleSelect(item)
        return
    }
    if (isPublished(item)) {
        goPlay(item)
    } else {
        goEdit(item)
    }
}

const goPlay = (item: MemberManuscript) => {
    if (managing.value) {
        toggleSelect(item)
        return
    }
    // 音频（含音频节目）走独立的声音详情页；新发布的数据用创作中心作品ID，老种子数据用稿件ID兜底
    const path = Number(item.mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail'
    router.push({
        path,
        query: {
            albumId: String(item.albumId ?? ''),
            mediaId: String(item.mediaId ?? item.id),
            creatorMemberId: String(item.creatorMemberId ?? ''),
        },
    })
}

/** 继续编辑：带 manuscriptId 回上传页，发布时更新同一条稿件，不再新建数据 */
const goEdit = (item: MemberManuscript) => {
    if (managing.value) {
        toggleSelect(item)
        return
    }
    router.push({
        name: 'quickUpload',
        query: {
            type: Number(item.mediaType) === 0 ? 'video' : 'audio',
            manuscriptId: String(item.id),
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
    const url = `${window.location.origin}${window.location.pathname}#/sound/${detailPath}?mediaId=${item.mediaId ?? item.id}&creatorMemberId=${item.creatorMemberId ?? ''}`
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

/** 从两个类型列表里摘掉已删除的稿件，避免整页重拉导致滚动位置丢失 */
const removeFromList = (ids: string[]) => {
    const idSet = new Set(ids)
    typeState.video.list = typeState.video.list.filter((row) => !idSet.has(String(row.id)))
    typeState.audio.list = typeState.audio.list.filter((row) => !idSet.has(String(row.id)))
    selectedIds.value = selectedIds.value.filter((id) => !idSet.has(id))
}

const onDelete = async (item: MemberManuscript) => {
    try {
        await showConfirmDialog({
            title: '删除稿件',
            message: `确定删除「${item.title || '未命名稿件'}」吗？删除后不可恢复。`,
            confirmButtonColor: '#ee5b3f',
        })
    } catch (e) {
        return
    }
    try {
        await useDeleteMemberManuscript(String(item.id))
        removeFromList([String(item.id)])
        showToast('稿件已删除')
        loadStat()
    } catch (e) {
        showToast('删除失败，请稍后重试')
    }
}

const toggleManage = () => {
    managing.value = !managing.value
    if (!managing.value) {
        selectedIds.value = []
    }
}

const toggleSelect = (item: MemberManuscript) => {
    const id = String(item.id)
    if (selectedIds.value.includes(id)) {
        selectedIds.value = selectedIds.value.filter((row) => row !== id)
    } else {
        selectedIds.value = [...selectedIds.value, id]
    }
}

const onCardClick = (item: MemberManuscript) => {
    if (managing.value) {
        toggleSelect(item)
    }
}

const toggleSelectAll = () => {
    if (allSelected.value) {
        selectedIds.value = []
        return
    }
    selectedIds.value = visibleList.value.map((item) => String(item.id))
}

const onBatchDelete = async () => {
    if (!selectedIds.value.length) return
    try {
        await showConfirmDialog({
            title: '批量删除稿件',
            message: `确定删除选中的 ${selectedIds.value.length} 条稿件吗？删除后不可恢复。`,
            confirmButtonColor: '#ee5b3f',
        })
    } catch (e) {
        return
    }
    try {
        const ids = [...selectedIds.value]
        const res = await useBatchDeleteMemberManuscript(ids)
        const deleted = Number(res?.data || 0)
        removeFromList(ids)
        showToast(deleted > 0 ? `已删除 ${deleted} 条稿件` : '删除失败，请稍后重试')
        if (!typeState.video.list.length && !typeState.audio.list.length) {
            reload()
        } else {
            loadStat()
        }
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

    // 管理态多出一条批量操作条，留出空间避免最后一张卡片被遮住
    &.is-managing {
        padding-bottom: 5rem;
    }
}

.header-action {
    padding: 0 0.2rem;
    border: none;
    background: transparent;
    color: var(--text, #333);
    font-size: 0.72rem;
    line-height: 1;
}

.overview {
    display: flex;
    margin: 0.5rem 0.6rem 0;
    padding: 0.75rem 0.2rem;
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
            font-size: 1.02rem;
            font-weight: 700;
            line-height: 1.2;
        }

        span {
            margin-top: 0.15rem;
            color: var(--text-secondary, #999);
            font-size: 0.56rem;
        }
    }
}

.manuscript-body {
    margin: 0.5rem 0.6rem 0;
    padding: 0.1rem 0.5rem 0;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    :deep(.van-tabs__wrap) {
        height: 2.1rem;
    }

    :deep(.van-tab) {
        font-size: 0.7rem;
    }
}

.manuscript-search {
    padding: 0.4rem 0 0;

    :deep(.van-search__content) {
        background: var(--body-bg, #f5f5f5);
    }

    :deep(.van-field__control) {
        font-size: 0.68rem;
    }
}

.sort-bar {
    display: flex;
    gap: 0.4rem;
    padding: 0.1rem 0 0.45rem;
    overflow-x: auto;

    &__item {
        flex: none;
        padding: 0.18rem 0.55rem;
        border: none;
        border-radius: 999px;
        background: var(--body-bg, #f0f0f0);
        color: var(--text-secondary, #666);
        font-size: 0.62rem;
        line-height: 1.5;

        &.is-active {
            background: rgba(238, 91, 63, 0.12);
            color: #ee5b3f;
            font-weight: 600;
        }
    }
}

// 状态筛选与排序分开两行：状态是工作流口径，排序是展示口径，混在一起用户分不清
.status-bar {
    display: flex;
    gap: 0.4rem;
    padding: 0 0 0.5rem;
    overflow-x: auto;

    &__item {
        flex: none;
        padding: 0.16rem 0.6rem;
        border: 1px solid var(--border, #e5e5e5);
        border-radius: 999px;
        background: transparent;
        color: var(--text-secondary, #666);
        font-size: 0.62rem;
        line-height: 1.5;

        &.is-active {
            border-color: rgba(238, 91, 63, 0.4);
            background: rgba(238, 91, 63, 0.08);
            color: #ee5b3f;
            font-weight: 600;
        }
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
    align-items: flex-start;
    gap: 0.55rem;
    padding: 0.7rem;
    border: 1px solid rgba(0, 0, 0, 0.04);
    border-radius: 0.7rem;
    background: var(--module-bg, #fff);
    box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);
    transition: border-color 0.15s ease;

    &.is-managing {
        cursor: pointer;
    }

    &.is-selected {
        border-color: rgba(238, 91, 63, 0.45);
    }

    &__check {
        flex: none;
        display: flex;
        align-items: center;
        height: 3.6rem;
        font-size: 0.95rem;
    }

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

        &.is-draft {
            background: rgba(238, 91, 63, 0.12);
            color: #ee5b3f;
        }

        &.is-uploading {
            background: rgba(250, 173, 20, 0.14);
            color: #d48806;
        }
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
        gap: 0.35rem;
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
        font-size: 0.6rem;
        line-height: 1;

        &:active {
            opacity: 0.75;
        }

        &--primary {
            border-color: $blue;
            color: $blue;
        }

        &--danger {
            color: #ee5b3f;
        }
    }
}

.batch-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0.7rem calc(0.55rem + env(safe-area-inset-bottom, 0px));
    background: var(--module-bg, #fff);
    box-shadow: 0 -2px 12px rgba(17, 24, 39, 0.08);

    // van-tabbar 默认高 50px，抬高一个身位避免被底部导航覆盖
    &.is-above-tabbar {
        bottom: 50px;
    }

    &__btn {
        flex: none;
        height: 1.85rem;
        padding: 0 0.75rem;
        border: 1px solid var(--border, #e5e5e5);
        border-radius: 999px;
        background: transparent;
        color: var(--text-secondary, #666);
        font-size: 0.66rem;

        &--danger {
            border-color: #ee5b3f;
            color: #ee5b3f;

            &:disabled {
                border-color: var(--border, #e5e5e5);
                color: var(--text-secondary, #bbb);
            }
        }
    }

    &__tip {
        flex: 1;
        text-align: center;
        color: var(--text-secondary, #999);
        font-size: 0.64rem;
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
