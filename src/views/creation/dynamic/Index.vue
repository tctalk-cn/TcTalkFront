<template>
  <div class="dynamic-page">
    <!-- 发动态入口：创作中心动态 Tab 之前只有列表，没有发布能力 -->
    <div class="dynamic-page__bar">
      <div class="dynamic-page__bar-text">
        <b>我的动态</b>
        <span>记录创作日常，和听友保持联系</span>
      </div>
      <button type="button" class="dynamic-page__publish" @click="openComposer">
        <van-icon name="plus"/>
        <span>发动态</span>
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
        <div v-if="list.length" class="dynamic-page__list">
          <article v-for="item in list" :key="item.id" class="dynamic-card">
            <header class="dynamic-card__header">
              <div class="dynamic-card__avatar">
                <img v-if="item.memberAvatarUrl" :src="item.memberAvatarUrl" alt=""/>
                <span v-else>{{ avatarText(item.memberNickname) }}</span>
              </div>
              <div class="dynamic-card__author">
                <span class="dynamic-card__nickname">{{ item.memberNickname || '我' }}</span>
                <span class="dynamic-card__meta">
                  {{ formatTime(item.createTime) }}
                  <template v-if="item.location"> · {{ item.location }}</template>
                  <!-- 非公开动态给个可见范围提示，避免以为发布丢了 -->
                  <template v-if="permissionsText(item)"> · {{ permissionsText(item) }}</template>
                </span>
              </div>
              <button type="button" class="dynamic-card__delete" @click="onDelete(item)">
                <van-icon name="delete-o" size="15"/>
              </button>
            </header>

            <p class="dynamic-card__content">{{ item.content }}</p>

            <div v-if="images(item).length" class="dynamic-card__images" :class="{'dynamic-card__images--single': images(item).length === 1}">
              <van-image
                  v-for="(url, idx) in images(item)"
                  :key="idx"
                  :src="url"
                  fit="cover"
                  @click="previewImages(item, idx)"
              />
            </div>

            <div v-if="item.mediaTitle" class="dynamic-card__media" @click="goPlay(item)">
              <van-image class="dynamic-card__media-cover" :src="item.mediaCoverUrl" fit="cover"/>
              <div class="dynamic-card__media-info">
                <span class="dynamic-card__media-tag">{{ item.mediaType === 0 ? '视频' : '声音' }}</span>
                <span class="dynamic-card__media-title">{{ item.mediaTitle }}</span>
              </div>
              <IconPark class="dynamic-card__media-icon" :icon="Play" theme="filled" :size="16"/>
            </div>

            <footer class="dynamic-card__footer">
              <button
                  type="button"
                  class="dynamic-card__stat"
                  :class="{'is-active': item.praised}"
                  @click="onTogglePraise(item)"
              >
                <IconPark :icon="Like" theme="filled" :size="14"/>
                {{ item.praisedCount ? useNumberFormat(item.praisedCount) : '点赞' }}
              </button>
              <button type="button" class="dynamic-card__stat" @click="openComments(item)">
                <IconPark :icon="Comment" theme="filled" :size="14"/>
                {{ item.commentCount ? item.commentCount : '评论' }}
              </button>
              <button type="button" class="dynamic-card__stat" @click="openShare(item)">
                <IconPark :icon="Share" theme="filled" :size="14"/>
                {{ item.shareCount ? item.shareCount : '分享' }}
              </button>
            </footer>
          </article>
        </div>
        <van-empty v-else-if="!loading" description="还没有发布过动态">
          <button type="button" class="dynamic-page__empty-btn" @click="openComposer">发布第一条动态</button>
        </van-empty>
      </van-list>
    </van-pull-refresh>

    <!-- 发布动态弹层 -->
    <van-popup
        v-model:show="composerVisible"
        teleport="body"
        position="bottom"
        round
        :style="{maxHeight: '85%'}"
    >
      <div class="composer">
        <header class="composer__head">
          <span class="composer__title">发动态</span>
          <span class="composer__count" :class="{'is-limit': draftText.length >= MAX_CONTENT_LENGTH}">
            {{ draftText.length }}/{{ MAX_CONTENT_LENGTH }}
          </span>
          <button type="button" class="composer__close" @click="composerVisible = false">
            <van-icon name="cross" size="14"/>
          </button>
        </header>

        <textarea
            v-model="draftText"
            class="composer__input"
            :maxlength="MAX_CONTENT_LENGTH"
            placeholder="说说最近的创作进展、灵感或心情…"
        ></textarea>

        <!-- 已选图片 -->
        <div class="composer__images" v-if="draftImages.length">
          <div v-for="(url, index) in draftImages" :key="url" class="composer__image">
            <img :src="url" alt="动态图片"/>
            <button type="button" class="composer__image-del" @click="removeImage(index)">
              <van-icon name="cross"/>
            </button>
          </div>
        </div>

        <!-- 可见范围：与后端 permissions 字段一致 -->
        <div class="composer__permissions">
          <span class="composer__permissions-label">谁可以看</span>
          <div class="composer__permissions-options">
            <button
                v-for="item in permissionOptions"
                :key="item.value"
                type="button"
                class="composer__permission"
                :class="{'is-active': permissions === item.value}"
                @click="permissions = item.value"
            >{{ item.label }}</button>
          </div>
        </div>

        <div class="composer__bar">
          <button
              type="button"
              class="composer__tool"
              :disabled="draftImages.length >= MAX_IMAGE_COUNT || uploading"
              @click="openImagePicker"
          >
            <van-loading v-if="uploading" size="16"/>
            <template v-else>
              <van-icon name="photo-o"/>
              <span>{{ draftImages.length }}/{{ MAX_IMAGE_COUNT }}</span>
            </template>
          </button>
          <button
              type="button"
              class="composer__send"
              :disabled="submitting || uploading || (!draftText.trim() && !draftImages.length)"
              @click="submitDynamic"
          >{{ submitting ? '发布中' : '发布' }}</button>
        </div>

        <input
            ref="imageInputRef"
            type="file"
            accept="image/*"
            multiple
            class="composer__file"
            @change="onPickImages"
        />
      </div>
    </van-popup>
    <!-- 分享面板：微信/朋友圈 走「复制链接 + 提示去粘贴」，避免假装调起第三方 SDK -->
    <van-share-sheet
        v-model:show="shareVisible"
        title="分享这条动态"
        :options="shareOptions"
        @select="onShareSelect"
    />

    <!-- 评论弹层：一级评论 + 回复，输入框固定在底部 -->
    <CommentSheet
        v-model:show="commentVisible"
        :dynamic-id="commentDynamicId"
        :total="commentTotal"
        @count-change="onCommentCountChange"
    />
  </div>
</template>

<script setup lang="ts">
import {ref, watch} from 'vue'
import {showConfirmDialog, showImagePreview, showToast} from 'vant'
import {useRoute, useRouter} from 'vue-router'
import {Comment, Like, Play, Share} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import CommentSheet from './CommentSheet.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {
  useAddDynamic,
  useDeleteDynamic,
  useListDynamics,
  useShareDynamic,
  useToggleDynamicPraise,
  useUploadDynamicImage,
} from '@/api/creation/center_tabs_api.ts'
import type {MemberDynamic} from '@/models/member_dynamic.ts'

const router = useRouter()
const route = useRoute()

const PAGE_SIZE = 6
/** 正文上限，与 crms_member_dynamic.content varchar(1000) 对齐 */
const MAX_CONTENT_LENGTH = 1000
/** 单条动态最多图片数，与后端校验保持一致 */
const MAX_IMAGE_COUNT = 9
/** 单张图片大小上限：超过走 OSS 上传会很慢，先在前端拦掉 */
const MAX_IMAGE_SIZE = 5 * 1024 * 1024

const list = ref<MemberDynamic[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const cursor = ref<number | string>(0)

const loadData = async (type: 'load' | 'refresh' = 'load') => {
  if (type === 'refresh') {
    cursor.value = 0
    finished.value = false
  }
  try {
    const res = await useListDynamics(cursor.value, PAGE_SIZE)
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
  }
}

loadData('refresh')

const onRefresh = () => {
  refreshing.value = true
  loadData('refresh')
}

const avatarText = (nickname?: string) => (nickname ? nickname.slice(0, 1) : '我')

const images = (item: MemberDynamic): string[] =>
    item.imageUrls ? item.imageUrls.split(',').map((s) => s.trim()).filter(Boolean) : []

const previewImages = (item: MemberDynamic, index: number) => {
  const urls = images(item)
  if (!urls.length) return
  showImagePreview({images: urls, startPosition: index, closeable: true})
}

// 可见范围文案：0-公开不显示，只在非公开时提示
const permissionsText = (item: MemberDynamic) => {
  if (item.permissions === 1) return '仅自己可见'
  if (item.permissions === 2) return '仅好友可见'
  return ''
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

const goPlay = (item: MemberDynamic) => {  if (!item.mediaId) return
  // 与作品详情跳转口径一致：mediaType=0 视频走视频详情，其余（1-音频）走音频详情
  const path = Number(item.mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail'
  router.push({
    path,
    query: {
      albumId: String(item.albumId ?? ''),
      mediaId: String(item.mediaId),
      creatorMemberId: String(item.memberId ?? ''),
    },
  })
}

const onDelete = async (item: MemberDynamic) => {
  try {
    await showConfirmDialog({
      title: '移入回收站',
      message: '这条动态将移入回收站，7 天内可恢复，到期后自动彻底删除。',
      confirmButtonText: '移入回收站',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    await useDeleteDynamic(item.id)
    showToast('已移入回收站')
    list.value = list.value.filter((row) => row.id !== item.id)
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}

// ---------------- 点赞 / 评论 / 分享 ----------------

/**
 * 点赞切换：先本地乐观更新再请求，失败回滚。
 * 这样点下去立刻有反馈，弱网下也不会觉得按钮没响应。
 */
const onTogglePraise = async (item: MemberDynamic) => {
  const prevPraised = !!item.praised
  const prevCount = Number(item.praisedCount || 0)
  item.praised = !prevPraised
  item.praisedCount = Math.max(0, prevCount + (prevPraised ? -1 : 1))
  try {
    const res = await useToggleDynamicPraise(item.id)
    const data = res?.data
    if (data) {
      // 以服务端为准：并发点赞/取消时本地推算可能与实际不一致
      item.praised = !!data.praised
      item.praisedCount = Number(data.praisedCount ?? item.praisedCount)
    }
  } catch (e) {
    item.praised = prevPraised
    item.praisedCount = prevCount
    showToast('操作失败，请稍后重试')
  }
}

const commentVisible = ref(false)
const commentDynamicId = ref<number | string | null>(null)
const commentTotal = ref(0)
/** 评论操作针对的动态，用于回填评论数 */
let commentTarget: MemberDynamic | null = null

const openComments = (item: MemberDynamic) => {
  commentTarget = item
  commentDynamicId.value = item.id
  commentTotal.value = Number(item.commentCount || 0)
  commentVisible.value = true
}

/** 评论数变化：弹层里新增/删除后同步卡片计数 */
const onCommentCountChange = (delta: number) => {
  if (!commentTarget) return
  commentTarget.commentCount = Math.max(0, Number(commentTarget.commentCount || 0) + delta)
  commentTotal.value = commentTarget.commentCount
}

const shareVisible = ref(false)
/** 分享操作针对的动态 */
let shareTarget: MemberDynamic | null = null

const shareOptions = [
  [
    {name: '微信', icon: 'wechat'},
    {name: '朋友圈', icon: 'wechat-moments'},
  ],
  [
    {name: '复制链接', icon: 'link'},
  ],
]

const openShare = (item: MemberDynamic) => {
  shareTarget = item
  shareVisible.value = true
}

/** 动态没有独立详情页，链接统一指向创作中心动态 Tab，带上动态ID便于后续扩展 */
const buildShareLink = (item: MemberDynamic) => {
  const origin = window.location.origin
  return `${origin}/#/creative/center/myDynamic?id=${item.id}`
}

const copyText = async (text: string) => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch (e) {
    // 非安全上下文会抛错，回退到 textarea 方案
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch (e) {
    return false
  }
}

const onShareSelect = async (option: { name: string }) => {
  shareVisible.value = false
  const item = shareTarget
  if (!item) return
  const link = buildShareLink(item)
  const summary = item.content ? item.content.slice(0, 40) : '分享一条动态'
  const copied = await copyText(`${summary} ${link}`)
  if (!copied) {
    showToast('复制失败，请手动长按复制')
    return
  }
  if (option.name === '复制链接') {
    showToast('链接已复制')
  } else {
    showToast(`链接已复制，去${option.name}粘贴给好友`)
  }
  // 真正分享出去才计数：这里以「用户选了一个渠道」为准，每次 +1
  try {
    const res = await useShareDynamic(item.id)
    if (typeof res?.data === 'number') {
      item.shareCount = res.data
    }
  } catch (e) {
    // 计数失败不影响分享本身，不打断用户
  }
}

// ---------------- 发布动态 ----------------
const composerVisible = ref(false)
const draftText = ref('')
const draftImages = ref<string[]>([])
const permissions = ref(0)
const uploading = ref(false)
const submitting = ref(false)
const imageInputRef = ref<HTMLInputElement>()

const permissionOptions = [
  {label: '公开', value: 0},
  {label: '仅好友可见', value: 2},
  {label: '仅自己可见', value: 1},
]

/** 打开发布弹层：每次进来清空草稿，避免上一次没发出去的内容串到新动态里 */
const openComposer = () => {
  draftText.value = ''
  draftImages.value = []
  permissions.value = 0
  composerVisible.value = true
}

const openImagePicker = () => {
  if (draftImages.value.length >= MAX_IMAGE_COUNT) {
    showToast(`最多上传 ${MAX_IMAGE_COUNT} 张图片`)
    return
  }
  imageInputRef.value?.click()
}

const removeImage = (index: number) => {
  draftImages.value.splice(index, 1)
}

const onPickImages = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  // 立刻清空，否则连续选同一张图不会触发 change
  input.value = ''
  for (const file of files) {
    if (draftImages.value.length >= MAX_IMAGE_COUNT) {
      showToast(`最多上传 ${MAX_IMAGE_COUNT} 张图片`)
      break
    }
    if (!file.type.startsWith('image/')) {
      showToast('请选择图片文件')
      continue
    }
    if (file.size > MAX_IMAGE_SIZE) {
      showToast('单张图片不能超过 5MB')
      continue
    }
    const formData = new FormData()
    formData.append('file', file)
    uploading.value = true
    try {
      const res = await useUploadDynamicImage(formData)
      if (res?.data) {
        draftImages.value.push(res.data)
      } else {
        showToast('图片上传失败')
      }
    } catch (e) {
      showToast('图片上传失败')
    } finally {
      uploading.value = false
    }
  }
}

const submitDynamic = async () => {
  const content = draftText.value.trim()
  if (!content && !draftImages.value.length) {
    showToast('写点什么或者配张图再发布吧')
    return
  }
  submitting.value = true
  try {
    await useAddDynamic({
      content,
      imageUrls: draftImages.value.join(','),
      permissions: permissions.value,
    })
    composerVisible.value = false
    draftText.value = ''
    draftImages.value = []
    showToast('动态已发布')
    // 从第一页重新拉，保证刚发的动态（按 id 倒序）排在最前
    await loadData('refresh')
  } catch (e) {
    showToast('发布失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}

// 支持从其它入口带参数直接拉起发布弹层：/creative/center/myDynamic?compose=1
// 用 watch 而不是 onMounted：创作中心是 keep-alive 页面，二次进入不会重新 mount
watch(
    () => route.query.compose,
    (compose) => {
      if (String(compose ?? '') === '1') {
        openComposer()
      }
    },
    {immediate: true}
)
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，动态卡片统一用 px：正文 14px、昵称 15px、辅助 11.5~12.5px */
.dynamic-page {
  &__bar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 2px 12px;
  }

  &__bar-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;

    b {
      color: var(--text, #1f2329);
      font-size: 16px;
      font-weight: 700;
      line-height: 1.3;
      letter-spacing: 0.2px;
    }

    span {
      color: var(--text-secondary, #8b929e);
      font-size: 12px;
      line-height: 1.4;
    }
  }

  &__publish {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    height: 30px;
    padding: 0 13px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    box-shadow: 0 4px 10px rgba(238, 91, 63, 0.28);
    cursor: pointer;

    .van-icon {
      font-size: 13px;
    }

    &:active {
      opacity: 0.86;
    }
  }

  &__empty-btn {
    height: 36px;
    padding: 0 18px;
    border: 1px solid rgba(238, 91, 63, 0.35);
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.06);
    color: #ee5b3f;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1;

    &:active {
      opacity: 0.75;
    }
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 2px 0 16px;
  }
}

/* ---------------- 动态卡片 ---------------- */
.dynamic-card {
  padding: 14px;
  background: var(--module-bg, #fff);
  border: 1px solid #eceef2;
  border-radius: 16px;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);

  &__header {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  &__avatar {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    overflow: hidden;
    background: linear-gradient(135deg, #ff9a62, #ee5b3f);
    color: #fff;
    font-size: 16px;
    font-weight: 600;
    line-height: 40px;
    text-align: center;
    box-shadow: 0 2px 6px rgba(238, 91, 63, 0.22);

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__author {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  &__nickname {
    color: var(--text, #1f2329);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    color: var(--text-secondary, #9aa0a8);
    font-size: 11.5px;
    line-height: 1.4;
  }

  /* 删除做成淡灰图标按钮，常驻但不抢视觉；悬停/按下变橙提示危险操作 */
  &__delete {
    flex: none;
    width: 30px;
    height: 30px;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    color: #b6bcc6;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    &:active {
      background: rgba(238, 91, 63, 0.1);
      color: #ee5b3f;
    }
  }

  &__content {
    margin: 10px 0 0;
    color: var(--text, #303540);
    font-size: 14px;
    line-height: 1.72;
    letter-spacing: 0.1px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  &__images {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 5px;
    margin-top: 10px;

    /* 单图不铺满，按 4:3 展示，避免一张图撑出半屏 */
    &--single {
      grid-template-columns: minmax(0, 68%);

      :deep(.van-image) {
        aspect-ratio: 4 / 3;
      }
    }

    :deep(.van-image) {
      display: block;
      width: 100%;
      aspect-ratio: 1 / 1;
      border-radius: 10px;
      overflow: hidden;
      background: var(--body-bg, #f0f2f5);
    }

    :deep(img) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__media {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 10px;
    padding: 8px;
    border-radius: 12px;
    background: #f7f8fa;
    border: 1px solid #eff1f4;
    cursor: pointer;

    &:active {
      background: #f1f3f6;
    }
  }

  &__media-cover {
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: 8px;
    overflow: hidden;
    background: #e9ecf1;

    :deep(img) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__media-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__media-tag {
    align-self: flex-start;
    padding: 0 6px;
    border-radius: 999px;
    background: rgba(59, 111, 182, 0.1);
    color: #3b6fb6;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1.6;
  }

  &__media-title {
    color: var(--text, #1f2329);
    font-size: 13.5px;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__media-icon {
    flex: none;
    color: #3b6fb6;
  }

  &__footer {
    display: flex;
    gap: 8px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #f2f4f7;
  }

  /* 三个互动按钮：等宽药丸、可点区域放大、已点赞高亮成品牌橙 */
  &__stat {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: 999px;
    background: #f5f6f8;
    color: #6b7686;
    font-size: 12.5px;
    line-height: 1;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: background-color 0.15s, color 0.15s;

    &:active {
      background: #eceef2;
    }

    &.is-active {
      background: rgba(238, 91, 63, 0.1);
      color: #ee5b3f;
      font-weight: 600;
    }
  }
}

/* ---------------- 发布动态弹层 ---------------- */
.composer {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  max-height: 85vh;
  overflow-y: auto;
  padding: 18px 16px calc(14px + env(safe-area-inset-bottom));
  background: var(--module-bg, #fff);

  &__head {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }

  &__title {
    color: var(--text, #1f2329);
    font-size: 16px;
    font-weight: 700;
  }

  &__count {
    margin-right: 28px;
    color: var(--text-secondary, #9aa0a8);
    font-size: 11.5px;

    &.is-limit {
      color: #ee5b3f;
    }
  }

  &__close {
    position: absolute;
    top: 0;
    right: 0;
    flex: none;
    width: 24px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f4f5f8;
    color: #6b7686;
  }

  &__input {
    width: 100%;
    min-height: 88px;
    padding: 0;
    border: none;
    outline: none;
    resize: none;
    background: transparent;
    color: var(--text, #1f2329);
    font-size: 14.5px;
    line-height: 1.7;
    font-family: inherit;

    &::placeholder {
      color: #b6bcc6;
    }
  }

  &__images {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    margin-top: 10px;
  }

  &__image {
    position: relative;
    aspect-ratio: 1 / 1;
    border-radius: 10px;
    overflow: hidden;
    background: var(--body-bg, #f0f2f5);

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__image-del {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 18px;
    height: 18px;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 10px;
  }

  &__permissions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 14px;
  }

  &__permissions-label {
    flex: none;
    color: var(--text-secondary, #8b929e);
    font-size: 12.5px;
  }

  &__permissions-options {
    display: flex;
    gap: 6px;
  }

  &__permission {
    height: 28px;
    padding: 0 12px;
    border: 1px solid #eceef2;
    border-radius: 999px;
    background: #f7f8fa;
    color: #5b6270;
    font-size: 12.5px;
    line-height: 1;

    &.is-active {
      border-color: rgba(238, 91, 63, 0.45);
      background: rgba(238, 91, 63, 0.08);
      color: #ee5b3f;
      font-weight: 600;
    }
  }

  &__bar {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid #f0f2f5;
  }

  &__tool {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    height: 30px;
    padding: 0 12px;
    border: 1px solid #eceef2;
    border-radius: 999px;
    background: #f7f8fa;
    color: #6b7686;
    font-size: 12px;

    .van-icon {
      font-size: 14px;
    }

    &:disabled {
      opacity: 0.55;
    }
  }

  &__send {
    flex: 1;
    height: 38px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    line-height: 1;
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.24);

    &:disabled {
      background: #f0f1f4;
      color: #b6bcc6;
      font-weight: 400;
      box-shadow: none;
    }
  }

  &__file {
    display: none;
  }
}

:global(#root-body.dark) .dynamic-card {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);

  .dynamic-card__media {
    background: rgba(255, 255, 255, 0.06);
    border-color: rgba(255, 255, 255, 0.08);
  }

  .dynamic-card__footer {
    border-color: rgba(255, 255, 255, 0.08);
  }

  .dynamic-card__stat {
    background: rgba(255, 255, 255, 0.06);
    color: #b6bcc6;
  }
}

:global(#root-body.dark) .composer {
  &__close,
  &__tool {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.1);
  }

  &__permission {
    border-color: rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.06);
    color: #b6bcc6;

    &.is-active {
      border-color: rgba(238, 91, 63, 0.5);
      background: rgba(238, 91, 63, 0.16);
      color: #ff8c67;
    }
  }

  &__bar {
    border-color: rgba(255, 255, 255, 0.08);
  }
}
</style>
