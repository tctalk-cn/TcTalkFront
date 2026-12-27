<template>
  <div class="manuscript-page" :class="{'is-managing': managing}">
    <HeaderTop go-back="true" head-title="稿件管理" go-back-fallback="/member">
      <template #actions>
        <!-- 管理态：切换批量选择；退出管理态时清空已选，避免残留选中项误删。
             文字按钮走 header-pill，和右侧圆形「+」保持同高同底，否则一高一低很不协调 -->
        <button type="button" class="header-pill" @click="toggleManage">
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

      <!-- 筛选区收成一行：左边类型（全部/视频/音频），右边两个下拉（排序 / 状态）。
           原来"排序栏 + 状态栏 + 类型 tabs"三行叠着，纯按钮就吃掉首屏一大截 -->
      <div class="filter-bar">
        <van-tabs v-model:active="activeTab" class="filter-bar__types" shrink @change="onTabChange">
          <van-tab name="all" title="全部"/>
          <van-tab :name="0" title="视频"/>
          <van-tab :name="1" title="音频"/>
        </van-tabs>

        <van-dropdown-menu class="filter-bar__dropdown" active-color="#ee5b3f">
          <van-dropdown-item v-model="sortModel" :options="sortDropdownOptions"/>
          <van-dropdown-item v-model="statusModel" :options="statusDropdownOptions"/>
        </van-dropdown-menu>
      </div>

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
                      :class="statusClass(item)"
                  >{{ statusText(item) }}</span>
                  <!-- 删除这类不可恢复操作收进「…」，卡片上只留高频动作，避免滑列表时误触 -->
                  <button v-if="!managing" type="button" class="manuscript-card__more"
                          aria-label="更多操作" @click.stop="openMore(item)">
                    <IconPark :icon="More" :size="15"/>
                  </button>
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

                <!-- 管理态隐藏单条操作，避免和批量删除混在一起误触。
                     已发布作品不再给「继续编辑」：内容一改就要重审，作者在列表里通常只想看数据、
                     调可见性或者下线，编辑入口回到发布页反而容易误触 -->
                <div v-if="!managing" class="manuscript-card__actions">
                  <button v-if="isPublished(item)" type="button"
                          class="manuscript-card__action manuscript-card__action--primary"
                          @click.stop="goPlay(item)">查看
                  </button>
                  <button v-if="isPublished(item)" type="button" class="manuscript-card__action"
                          @click.stop="onShare(item)">分享
                  </button>
                  <!-- 三态未发布（草稿/上传中）继续编辑：带 manuscriptId 回上传页，发布时更新同一条数据 -->
                  <button v-else type="button"
                          class="manuscript-card__action manuscript-card__action--primary"
                          @click.stop="goEdit(item)">继续编辑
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

    <!-- 单条「…」菜单：已发布的收「可见性 / 下线 / 删除」，未发布的只有删除。
         不用 van-action-sheet 的 actions（纯文字居中堆叠、无分隔、底部一片空白），
         改成和作品动作面板同一套结构：头部交代操作对象 + 分组列表 + 独立取消 -->
    <van-popup
        v-model:show="showMore"
        teleport="body"
        round
        position="bottom"
        safe-area-inset-bottom
        class="more-sheet"
    >
      <div class="more-sheet__head">
        <p class="more-sheet__title">{{ moreItem?.title || '未命名稿件' }}</p>
        <div class="more-sheet__sub">
          <span class="more-sheet__chip">{{ moreItem?.mediaType === 0 ? '视频' : '音频' }}</span>
          <span v-if="moreItem" class="more-sheet__chip" :class="statusClass(moreItem)">{{ statusText(moreItem) }}</span>
          <span v-if="moreItem?.createTime" class="more-sheet__date">{{ formatTime(moreItem.createTime) }}</span>
        </div>
      </div>

      <div class="more-sheet__group">
        <button v-if="moreItem && isPublished(moreItem)" type="button" class="more-sheet__item"
                @click="onMoreVisibility">
          <van-icon name="eye-o" class="more-sheet__icon"/>
          <span class="more-sheet__label">修改可见性</span>
          <van-icon name="arrow" class="more-sheet__arrow"/>
        </button>
        <button v-if="moreItem && isPublished(moreItem)" type="button" class="more-sheet__item"
                @click="onMoreOffline">
          <van-icon name="down" class="more-sheet__icon"/>
          <span class="more-sheet__label">下线</span>
          <span class="more-sheet__hint">仅自己可见</span>
        </button>
        <button type="button" class="more-sheet__item more-sheet__item--danger" @click="onMoreDelete">
          <van-icon name="delete-o" class="more-sheet__icon"/>
          <span class="more-sheet__label">删除稿件</span>
        </button>
      </div>

      <button type="button" class="more-sheet__cancel" @click="showMore = false">取消</button>
    </van-popup>

    <!-- 可见范围面板：公开 / 仅自己 / 仅好友；下线就是这里的「仅自己可见」 -->
    <van-action-sheet
        v-model:show="showVisibility"
        :title="visibilityItem?.title || '修改可见性'"
        cancel-text="取消"
        close-on-click-action
    >
      <div class="visibility-panel">
        <button
            v-for="opt in VISIBILITY_OPTIONS"
            :key="opt.value"
            type="button"
            class="visibility-item"
            :class="{'is-active': currentPermissions === opt.value}"
            @click="onVisibilitySelect(opt.value)"
        >
          <span class="visibility-item__text">
            <b>{{ opt.label }}</b>
            <i>{{ opt.desc }}</i>
          </span>
          <van-icon v-if="currentPermissions === opt.value" name="success" class="visibility-item__check"/>
        </button>
        <p v-if="visibilityLoading" class="visibility-hint">正在读取当前可见范围…</p>
      </div>
    </van-action-sheet>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, reactive, ref, watch} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRoute, useRouter} from 'vue-router'
import {Comment, Like, More, Play} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {
  useBatchDeleteMemberManuscript,
  useDeleteMemberManuscript,
  useLoadMemberManuscript,
  useMediaAuditStatusByIds,
  useQueryMemberManuscriptStat,
  MANUSCRIPT_STATUS,
} from '@/api/creation/media_api.ts'
import type {ManuscriptSort, MemberManuscript, MemberManuscriptStat} from '@/api/creation/media_api.ts'
import {useQueryMediaById, useUpdateMediaVisibility} from '@/api/creation/video_api.ts'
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

/** 状态筛选口径与后端一致；未发布的两态也要能进列表继续编辑，"审核中"由后端按作品审核态折算 */
const statusOptions: Array<{ label: string; value: 'all' | number }> = [
    {label: '全部', value: 'all'},
    {label: '已发布', value: MANUSCRIPT_STATUS.published},
    {label: '审核中', value: MANUSCRIPT_STATUS.auditing},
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

/**
 * 作品ID -> 可见范围（0-公开 / 1-仅自己可见 / 2-仅好友可见）。
 *
 * 稿件列表接口只回发布态、不回 permissions，这里只缓存"进过面板或改过的"那几条；
 * 没缓存过的按公开展示，需要精确值时才按作品ID补查（见 syncCurrentPermissions）。
 */
const permissionMap = ref<Record<string, number>>({})

/** 已发布但被设为仅自己可见 = 下线；草稿/上传中本来就不对外，不算下线 */
const isOffline = (item: MemberManuscript) => isPublished(item)
    && permissionMap.value[String(item.mediaId ?? '')] === 1

/** 作品机审状态，对应 crms_media.audit_status（0-未审；1-机审通过；2-驳回转人工复审；3-审核中） */
const MEDIA_AUDIT_STATUS = {
    pass: 1,
    pendingManual: 2,
    auditing: 3,
} as const

// 作品ID -> 机审状态。稿件表只记发布/草稿/上传中，审核进度要以创作中心作品为准
const auditStatusMap = ref<Record<string, number>>({})

/**
 * 审核态轮询：作品发布后要等机审（几十秒级）出结论，列表不能一直停在"审核中"让作者手动刷。
 * 只有在列表里确实存在"审核中/复审中"的稿件时才轮询，全部出结果就自动停，避免空转打接口。
 */
const AUDIT_POLL_MS = 8000
let auditTimer: ReturnType<typeof setInterval> | null = null

/** 本页在等审核结果的稿件ID（只查已发布且还没定的） */
const pendingAuditIds = () => {
    const ids = visibleList.value
        .map((item) => {
            const state = manuscriptState(item)
            if (state !== 'auditing' && state !== 'reviewing') return ''
            return String(item.mediaId ?? '')
        })
        .filter((id) => id && id !== '0')
    return Array.from(new Set(ids))
}

/** 强制重查审核态：先清缓存再请求，否则 syncAuditStatus 会认为"查过了"直接跳过 */
const refreshPendingAudit = async () => {
    const ids = pendingAuditIds()
    if (!ids.length) {
        stopAuditPolling()
        return
    }
    const next = {...auditStatusMap.value}
    ids.forEach((id) => {
        delete next[id]
    })
    auditStatusMap.value = next
    await syncAuditStatus(visibleList.value)
    if (!pendingAuditIds().length) {
        stopAuditPolling()
    }
}

const startAuditPolling = () => {
    if (auditTimer) return
    auditTimer = setInterval(() => {
        void refreshPendingAudit()
    }, AUDIT_POLL_MS)
}

const stopAuditPolling = () => {
    if (auditTimer) {
        clearInterval(auditTimer)
        auditTimer = null
    }
}

// 列表里出现待审稿件就开始轮询，审完自动停
watch(
    () => pendingAuditIds().join(','),
    (ids) => {
        if (ids) {
            startAuditPolling()
        } else {
            stopAuditPolling()
        }
    },
)

/**
 * 批量补齐列表里已发布稿件的机审状态。
 *
 * 发布后作品先进入"审核中"，机审通过才算真正上架，机审驳回转人工复审，
 * 所以稿件 status=1 时不能直接说"已发布"。只查还没查过的作品ID，翻页不会重复打接口。
 * 失败不提示：审核态只影响标签文案，退回"已发布"展示即可，不能打断列表。
 */
const syncAuditStatus = async (rows: MemberManuscript[]) => {
    const pendingIds = rows
        .filter((item) => Number(item.status) === MANUSCRIPT_STATUS.published)
        .map((item) => String(item.mediaId ?? ''))
        .filter((id) => id && id !== '0' && auditStatusMap.value[id] === undefined)
    const ids = Array.from(new Set(pendingIds))
    if (!ids.length) return
    try {
        const res = await useMediaAuditStatusByIds(ids)
        const data = res?.data ?? {}
        const next = {...auditStatusMap.value}
        Object.keys(data).forEach((id) => {
            next[id] = Number(data[id])
        })
        auditStatusMap.value = next
    } catch (e) {
        // 静默兜底：拿不到审核态时仍按已发布展示
    }
}

/** 稿件展示状态：草稿 / 上传中 / 审核中 / 复审中 / 已发布 */
const manuscriptState = (item: MemberManuscript): 'draft' | 'uploading' | 'auditing' | 'reviewing' | 'published' => {
    if (Number(item.status) === MANUSCRIPT_STATUS.draft) return 'draft'
    if (Number(item.status) === MANUSCRIPT_STATUS.uploading) return 'uploading'
    const mediaId = String(item.mediaId ?? '')
    const auditStatus = mediaId ? auditStatusMap.value[mediaId] : undefined
    if (auditStatus === MEDIA_AUDIT_STATUS.auditing) return 'auditing'
    // 机审驳回待人工复审：内容还没放行，对作者同样是"等审核"，只是等的是人工
    if (auditStatus === MEDIA_AUDIT_STATUS.pendingManual) return 'reviewing'
    // auditStatus=0 是改造前的历史作品、查不到作品时都按已发布，避免老数据永远显示审核中
    return 'published'
}

const STATE_TEXT: Record<ReturnType<typeof manuscriptState>, string> = {
    draft: '草稿',
    uploading: '上传中',
    auditing: '审核中',
    reviewing: '复审中',
    published: '已发布',
}

/** 状态文案：已发布也要看作品机审进度，审完之前不能说已发布；被下线（仅自己可见）单独标一档 */
const statusText = (item: MemberManuscript) => isOffline(item) ? '已下线' : STATE_TEXT[manuscriptState(item)]

/** 给状态标签加样式类，颜色只做辅助区分，文字仍然可读 */
const statusClass = (item: MemberManuscript) => {
    if (isOffline(item)) return 'is-offline'
    const state = manuscriptState(item)
    if (state === 'draft') return 'is-draft'
    if (state === 'uploading') return 'is-uploading'
    if (state === 'auditing') return 'is-auditing'
    if (state === 'reviewing') return 'is-reviewing'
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
        // 补查本页已发布作品的机审状态：审核没通过的稿件不能显示成"已发布"
        void syncAuditStatus(rows)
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
    // 审核态缓存一起清掉：下拉刷新的目的就是看最新进度，命中旧缓存等于没刷
    auditStatusMap.value = {}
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

/** 下拉菜单的选项：vant 需要 {text, value}；状态里"全部"要区分于排序的"全部"，改叫"全部状态" */
const sortDropdownOptions = sortOptions.map((item) => ({text: item.label, value: item.value}))
const statusDropdownOptions = statusOptions.map((item) => ({
    text: item.value === 'all' ? '全部状态' : item.label,
    value: item.value,
}))

/**
 * 下拉的 v-model 代理：选中值变化直接走既有的 onSortChange/onStatusChange，
 * 排序/状态的加载口径（ID 游标 vs offset）只在一个地方实现，避免下拉和原来的按钮两条路径算得不一样。
 */
const sortModel = computed<ManuscriptSort>({
    get: () => sort.value,
    set: (value) => {
        if (value !== sort.value) onSortChange(value)
    },
})
const statusModel = computed<'all' | number>({
    get: () => statusFilter.value,
    set: (value) => {
        if (value !== statusFilter.value) onStatusChange(value)
    },
})

onMounted(async () => {
    listLoading.value = true
    try {
        await loadScope(true)
    } finally {
        listLoading.value = false
    }
    await loadStat()
})

// 组件卸载时清掉防抖定时器与审核轮询，避免离开页面后仍发请求
onUnmounted(() => {
    if (searchTimer) {
        clearTimeout(searchTimer)
        searchTimer = null
    }
    stopAuditPolling()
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

/** 继续编辑：带 manuscriptId 回上传页，发布时更新同一条稿件，不再新建数据；已发布的作品不再走这条路 */
const goEdit = (item: MemberManuscript) => {
    if (managing.value) {
        toggleSelect(item)
        return
    }
    // 兜底：已发布内容改动必然触发重审，列表里不该出现编辑入口
    if (isPublished(item)) {
        showToast('已发布的作品不支持编辑')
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
            message: `确定删除「${item.title || '未命名稿件'}」吗？稿件会移入回收站，7 天内可恢复。`,
            confirmButtonColor: '#ee5b3f',
        })
    } catch (e) {
        return
    }
    try {
        await useDeleteMemberManuscript(String(item.id))
        removeFromList([String(item.id)])
        showToast('已移入回收站')
        loadStat()
    } catch (e) {
        showToast('删除失败，请稍后重试')
    }
}

/** 「…」菜单当前操作的稿件：卡片上只画按钮，具体作用于哪条在这里记 */
const showMore = ref(false)
const moreItem = ref<MemberManuscript | null>(null)

const openMore = (item: MemberManuscript) => {
    moreItem.value = item
    showMore.value = true
}

/**
 * 三个动作各自一个入口：面板先收起再执行，避免"改可见性"面板叠在动作面板上面。
 * 删除仍走二次确认（onDelete 内部弹确认框），不因为点了菜单就直接删。
 */
const onMoreVisibility = () => {
    const item = moreItem.value
    showMore.value = false
    if (item) {
        void openVisibility(item)
    }
}

const onMoreOffline = () => {
    const item = moreItem.value
    showMore.value = false
    if (item) {
        void onOffline(item)
    }
}

const onMoreDelete = () => {
    const item = moreItem.value
    showMore.value = false
    if (item) {
        void onDelete(item)
    }
}

/** 可见范围三档，与后端 PermissionTypeConstants 对齐 */
const VISIBILITY_OPTIONS: Array<{ value: number; label: string; desc: string }> = [
    {value: 0, label: '公开', desc: '所有人可见，可被搜索和推荐'},
    {value: 1, label: '仅自己可见', desc: '等同下线，只有你自己能看到'},
    {value: 2, label: '仅好友可见', desc: '只对互相关注的好友可见'},
]

const showVisibility = ref(false)
const visibilityItem = ref<MemberManuscript | null>(null)
// 面板里正在选中的档位；进面板前后都要能对上，否则用户会以为没生效
const currentPermissions = ref(0)
const visibilityLoading = ref(false)
// 连点两档时只认最后一次结果，避免慢回来的旧响应把新选择覆盖回去
let visibilitySeq = 0

/** 打开面板并按作品ID补查当前可见范围（列表接口不带 permissions） */
const openVisibility = async (item: MemberManuscript) => {
    visibilityItem.value = item
    showVisibility.value = true
    const mediaId = String(item.mediaId ?? '')
    currentPermissions.value = permissionMap.value[mediaId] ?? 0
    if (!mediaId || mediaId === '0') return
    const seq = ++visibilitySeq
    visibilityLoading.value = true
    try {
        const res = await useQueryMediaById(String(item.creatorMemberId ?? ''), mediaId)
        const permissions = res?.data?.permissions
        if (seq !== visibilitySeq) return
        if (typeof permissions === 'number') {
            currentPermissions.value = permissions
            permissionMap.value = {...permissionMap.value, [mediaId]: permissions}
        }
    } catch (e) {
        // 查不到就按公开展示，用户仍可主动选一档覆盖
    } finally {
        if (seq === visibilitySeq) visibilityLoading.value = false
    }
}

/** 落库一次可见范围，成功后只改本地缓存，不整页重拉（滚动位置和筛选都不丢） */
const persistPermissions = async (item: MemberManuscript, permissions: number, tip: string) => {
    const mediaId = String(item.mediaId ?? '')
    if (!mediaId || mediaId === '0') {
        showToast('作品还没发布成功，暂时不能改可见范围')
        return false
    }
    try {
        const res = await useUpdateMediaVisibility(mediaId, permissions)
        if (!res?.data) {
            // 审核中的作品改回公开会被后端拒绝，这里给出明确口径而不是笼统的"失败"
            showToast(permissions === 0 ? '作品还在审核中，审核通过后才能设为公开' : '修改失败，请稍后重试')
            return false
        }
        permissionMap.value = {...permissionMap.value, [mediaId]: permissions}
        currentPermissions.value = permissions
        showToast(tip)
        return true
    } catch (e) {
        showToast('修改失败，请稍后重试')
        return false
    }
}

const onVisibilitySelect = async (permissions: number) => {
    const item = visibilityItem.value
    if (!item || permissions === currentPermissions.value) {
        showVisibility.value = false
        return
    }
    const tip = permissions === 1 ? '已设为仅自己可见（下线）' : permissions === 0 ? '已设为公开' : '已设为仅好友可见'
    const ok = await persistPermissions(item, permissions, tip)
    if (ok) showVisibility.value = false
}

/** 下线 = 收回成仅自己可见：不删数据、不进回收站，随时可再放开 */
const onOffline = async (item: MemberManuscript) => {
    try {
        await showConfirmDialog({
            title: '下线作品',
            message: `下线后「${item.title || '未命名稿件'}」只有你自己可见，可以随时在可见性里重新设为公开。`,
            confirmButtonColor: '#ee5b3f',
        })
    } catch (e) {
        return
    }
    await persistPermissions(item, 1, '作品已下线，仅自己可见')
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

/* 顶栏右侧文字按钮：高度/圆角/底色都对齐圆形图标按钮，
   否则纯文字「管理」和圆形「+」并排会一高一低、一深一浅 */
.header-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 1.5rem;
    padding: 0 0.6rem;
    border: none;
    border-radius: 999px;
    background: var(--hd-icon-bg, rgba(255, 255, 255, 0.15));
    color: var(--hd-fg, #fff);
    font-size: 0.62rem;
    font-weight: 500;
    line-height: 1;

    &:active {
        background: var(--hd-icon-active, rgba(255, 255, 255, 0.28));
    }
}

.overview {
    display: flex;
    /* 顶栏 2.1rem 贴着页面顶部，概览卡片再拉开一点，避免数字顶到标题下沿 */
    margin: 0.9rem 0.6rem 0;
    padding: 0.85rem 0.2rem;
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
    margin: 0.7rem 0.6rem 0;
    padding: 0.25rem 0.5rem 0;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
}

.manuscript-search {
    padding: 0.55rem 0 0.15rem;

    :deep(.van-search__content) {
        background: var(--body-bg, #f5f5f5);
    }

    :deep(.van-field__control) {
        font-size: 0.68rem;
    }
}

/* 筛选区：类型 tabs 与排序/状态下拉同处一行。
   排序是展示口径、状态是工作流口径，靠"文字下拉"而不是两排按钮区分，省掉原来两行高度 */
.filter-bar {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.15rem 0 0.2rem;
    border-bottom: 1px solid var(--border, #f4f5f7);

    &__types {
        flex: 1;
        min-width: 0;

        :deep(.van-tabs__wrap) {
            height: 1.9rem;
        }

        :deep(.van-tabs__nav) {
            background: transparent;
        }

        :deep(.van-tab) {
            flex: none;
            padding: 0 0.45rem;
            font-size: 0.68rem;
            line-height: 1.9rem;
            color: var(--text-secondary, #666);
        }

        :deep(.van-tab--active) {
            color: #ee5b3f;
            font-weight: 600;
        }

        :deep(.van-tabs__line) {
            width: 0.9rem;
            height: 2px;
            border-radius: 2px;
            background: #ee5b3f;
        }
    }

    &__dropdown {
        flex: none;
        width: 7.4rem;

        :deep(.van-dropdown-menu__bar) {
            height: 1.9rem;
            gap: 0.15rem;
            background: transparent;
            box-shadow: none;
        }

        :deep(.van-dropdown-menu__item) {
            flex: none;
            min-width: 0;
        }

        :deep(.van-dropdown-menu__title) {
            padding: 0 0.22rem;
            font-size: 0.66rem;
            color: var(--text-secondary, #666);

            &::after {
                right: 0.05rem;
                border-color: currentColor transparent transparent;
            }

            &.van-dropdown-menu__title--active {
                color: #ee5b3f;
            }
        }
    }
}

.manuscript-list {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding: 0.6rem 0 1.1rem;
}

.manuscript-card {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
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

        /* 审核中：和上传中的橙区分开，用蓝色表示"已提交、等系统审核" */
        &.is-auditing {
            background: rgba(24, 144, 255, 0.12);
            color: #1677ff;
        }

        /* 复审中：机审未过转人工，用琥珀色提示比普通审核更需要等待 */
        &.is-reviewing {
            background: rgba(250, 125, 20, 0.14);
            color: #b45309;
        }

        /* 已下线：中性灰，和"已发布"的绿色拉开，避免误以为还在线 */
        &.is-offline {
            background: rgba(0, 0, 0, 0.06);
            color: var(--text-secondary, #999);
        }
    }

    /* 「…」热区比图标大一圈，手指容易点中，同时不挤占标题宽度 */
    &__more {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.4rem;
        height: 1.4rem;
        margin: -0.28rem -0.2rem -0.28rem 0;
        padding: 0;
        border: none;
        background: transparent;
        color: var(--text-secondary, #999);
        cursor: pointer;

        &:active {
            opacity: 0.6;
        }
    }

    &__meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-top: 0.35rem;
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
        justify-content: flex-end;
        gap: 0.35rem;
        margin-top: 0.4rem;
    }

    /* 操作按钮只占自身内容宽度、右对齐：早先 flex:1 让它撑满整行，
       单动作的卡片会凭空多出一整行高度，列表被拉得很长 */
    &__action {
        flex: none;
        min-width: 0;
        height: 1.55rem;
        padding: 0 0.75rem;
        border: 1px solid var(--border, #e5e5e5);
        border-radius: 999px;
        background: transparent;
        color: var(--text-secondary, #666);
        font-size: 0.58rem;
        line-height: 1;
        white-space: nowrap;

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

/* 可见范围面板：三档整行可点，当前档位右侧打勾，避免用户猜"现在到底是哪一档" */
.visibility-panel {
    padding: 0.3rem 0.9rem calc(1rem + env(safe-area-inset-bottom, 0px));
}

.visibility-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    width: 100%;
    padding: 0.65rem 0.7rem;
    margin-bottom: 0.5rem;
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 0.6rem;
    background: var(--module-bg, #fff);
    text-align: left;

    &__text {
        display: flex;
        flex-direction: column;
        gap: 0.12rem;
        min-width: 0;

        b {
            color: var(--text, #333);
            font-size: 0.72rem;
            font-weight: 600;
        }

        i {
            color: var(--text-secondary, #999);
            font-size: 0.58rem;
            font-style: normal;
        }
    }

    &__check {
        flex: none;
        color: #ee5b3f;
        font-size: 0.85rem;
    }

    &.is-active {
        border-color: rgba(238, 91, 63, 0.45);
        background: rgba(238, 91, 63, 0.05);
    }
}

.visibility-hint {
    margin: 0.2rem 0 0;
    color: var(--text-secondary, #999);
    font-size: 0.58rem;
    text-align: center;
}

/* 单条「…」动作面板：头部说明操作对象 + 分组列表 + 独立取消。
   高度随内容走（不再像 van-action-sheet 那样把三行字铺满一屏、下面全空），
   删除单列一行标红，和列表里"误触即毁"的操作拉开距离 */
.more-sheet {
    background: var(--page-bg, #f5f6f8);
    overflow: hidden;
    /* 底部安全区：iPhone 上没有这条，"取消"会被小白条压住 */
    padding-bottom: calc(0.25rem + env(safe-area-inset-bottom, 0px));

    &__head {
        padding: 0.7rem 0.85rem 0.55rem;
        background: var(--module-bg, #fff);
        border-bottom: 1px solid var(--border, #f0f1f4);
    }

    &__title {
        margin: 0;
        color: var(--text, #1f2329);
        font-size: 0.75rem;
        font-weight: 600;
        line-height: 1.4;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
    }

    &__sub {
        display: flex;
        align-items: center;
        gap: 0.3rem;
        margin-top: 0.35rem;
    }

    &__chip {
        flex: none;
        padding: 0.06rem 0.34rem;
        border-radius: 0.3rem;
        background: var(--page-bg, #f2f3f5);
        color: var(--text-secondary, #6b7280);
        font-size: 0.58rem;
        line-height: 1.5;
    }

    &__date {
        margin-left: auto;
        color: var(--text-secondary, #b0b6be);
        font-size: 0.58rem;
        font-variant-numeric: tabular-nums;
    }

    &__group {
        margin-top: 0.35rem;
        background: var(--module-bg, #fff);
        border-radius: 0.7rem;
        overflow: hidden;
    }

    &__item {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 0.6rem;
        height: 2.6rem;
        padding: 0 0.85rem;
        border: 0;
        border-bottom: 1px solid var(--border, #f4f5f7);
        background: var(--module-bg, #fff);
        color: var(--text, #1f2329);
        font-size: 0.75rem;
        text-align: left;

        &:last-child {
            border-bottom: 0;
        }

        &:active {
            background: var(--page-bg, #f7f8fa);
        }

        &--danger {
            color: #ee5b3f;
        }
    }

    &__icon {
        flex: none;
        font-size: 0.9rem;
        color: var(--text-secondary, #6b7280);
    }

    &__item--danger &__icon {
        color: #ee5b3f;
    }

    &__label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    &__hint {
        flex: none;
        color: var(--text-secondary, #b7bcc3);
        font-size: 0.6rem;
    }

    &__arrow {
        flex: none;
        color: var(--text-secondary, #d5dbe4);
        font-size: 0.7rem;
    }

    &__cancel {
        width: 100%;
        height: 2.5rem;
        margin-top: 0.35rem;
        padding: 0 0.85rem;
        border: 0;
        background: var(--module-bg, #fff);
        color: var(--text, #4e5969);
        font-size: 0.75rem;
        font-weight: 600;

        &:active {
            background: var(--page-bg, #f7f8fa);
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
