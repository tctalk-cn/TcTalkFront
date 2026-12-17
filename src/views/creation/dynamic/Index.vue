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
              <div class="dynamic-card__avatar">{{ avatarText(item.memberNickname) }}</div>
              <div class="dynamic-card__author">
                <span class="dynamic-card__nickname">{{ item.memberNickname || '我' }}</span>
                <span class="dynamic-card__meta">
                  {{ formatTime(item.createTime) }}
                  <template v-if="item.location"> · {{ item.location }}</template>
                  <!-- 非公开动态给个可见范围提示，避免以为发布丢了 -->
                  <template v-if="permissionsText(item)"> · {{ permissionsText(item) }}</template>
                </span>
              </div>
              <button type="button" class="dynamic-card__delete" @click="onDelete(item)">删除</button>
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
              <span class="dynamic-card__stat">
                <IconPark :icon="Like" theme="filled" :size="12"/>
                {{ useNumberFormat(item.praisedCount || 0) }}
              </span>
              <span class="dynamic-card__stat">
                <IconPark :icon="Comment" theme="filled" :size="12"/>
                {{ item.commentCount || 0 }}
              </span>
              <span class="dynamic-card__stat">
                <IconPark :icon="Share" theme="filled" :size="12"/>
                {{ item.shareCount || 0 }}
              </span>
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
  </div>
</template>

<script setup lang="ts">
import {ref, watch} from 'vue'
import {showConfirmDialog, showImagePreview, showToast} from 'vant'
import {useRoute, useRouter} from 'vue-router'
import {Comment, Like, Play, Share} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {useAddDynamic, useDeleteDynamic, useListDynamics, useUploadDynamicImage} from '@/api/creation/center_tabs_api.ts'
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

const goPlay = (item: MemberDynamic) => {
  if (!item.mediaId) return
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
      title: '删除动态',
      message: '确定删除这条动态吗？删除后不可恢复。',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    await useDeleteDynamic(item.id)
    showToast('已删除')
    list.value = list.value.filter((row) => row.id !== item.id)
  } catch (e) {
    showToast('删除失败，请稍后重试')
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
.dynamic-page {
  &__bar {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0.1rem 0.1rem;
  }

  &__bar-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;

    b {
      color: var(--text, #333);
      font-size: 0.86rem;
      font-weight: 700;
      line-height: 1.3;
    }

    span {
      color: var(--text-secondary, #999);
      font-size: 0.6rem;
      line-height: 1.4;
    }
  }

  &__publish {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    height: 1.6rem;
    padding: 0 0.7rem;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 1;
    box-shadow: 0 2px 8px rgba(238, 91, 63, 0.3);
    cursor: pointer;

    .van-icon {
      font-size: 0.72rem;
    }

    &:active {
      opacity: 0.85;
    }
  }

  &__empty-btn {
    height: 1.8rem;
    padding: 0 1rem;
    border: 1px solid rgba(238, 91, 63, 0.4);
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.06);
    color: #ee5b3f;
    font-size: 0.68rem;
    line-height: 1;

    &:active {
      opacity: 0.75;
    }
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.6rem 0 1rem;
  }
}

.dynamic-card {
  padding: 0.8rem;
  background: var(--module-bg, #fff);
  border: 1px solid rgba(0, 0, 0, 0.04);
  border-radius: 0.75rem;
  box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);

  &__header {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  &__avatar {
    flex: none;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 0.8rem;
    font-weight: 600;
    line-height: 2rem;
    text-align: center;
  }

  &__author {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__nickname {
    color: var(--text, #333);
    font-size: 0.8rem;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    color: var(--text-secondary, #999);
    font-size: 0.6rem;
    line-height: 1.4;
  }

  &__delete {
    flex: none;
    height: 1.5rem;
    padding: 0 0.6rem;
    border: 1px solid rgba(210, 57, 49, 0.35);
    border-radius: 999px;
    background: transparent;
    color: #ee5b3f;
    font-size: 0.62rem;
    line-height: 1;

    &:active {
      opacity: 0.7;
    }
  }

  &__content {
    margin: 0.55rem 0 0;
    color: var(--text, #333);
    font-size: 0.78rem;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-word;
  }

  &__images {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.3rem;
    margin-top: 0.55rem;

    &--single {
      grid-template-columns: 1fr;
      max-width: 60%;
    }

    :deep(.van-image) {
      display: block;
      width: 100%;
      aspect-ratio: 1 / 1;
      border-radius: 0.4rem;
      overflow: hidden;
      background: var(--body-bg, #f0f0f0);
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
    gap: 0.5rem;
    margin-top: 0.55rem;
    padding: 0.45rem;
    border-radius: 0.5rem;
    background: rgba(0, 0, 0, 0.035);
    cursor: pointer;
  }

  &__media-cover {
    flex: none;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.35rem;
    overflow: hidden;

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
    gap: 0.1rem;
  }

  &__media-tag {
    align-self: flex-start;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: $blue;
    color: #fff;
    font-size: 0.52rem;
    line-height: 1.5;
  }

  &__media-title {
    color: var(--text, #333);
    font-size: 0.72rem;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__media-icon {
    flex: none;
    color: $blue;
  }

  &__footer {
    display: flex;
    gap: 1rem;
    margin-top: 0.6rem;
    padding-top: 0.55rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__stat {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    color: var(--text-secondary, #999);
    font-size: 0.65rem;
  }
}

/* 发布动态弹层 */
.composer {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  max-height: 85vh;
  overflow-y: auto;
  padding: 0.9rem 0.9rem calc(0.7rem + env(safe-area-inset-bottom));
  background: var(--module-bg, #fff);

  &__head {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }

  &__title {
    color: var(--text, #333);
    font-size: 0.86rem;
    font-weight: 700;
  }

  &__count {
    margin-right: 1.5rem;
    color: var(--text-secondary, #999);
    font-size: 0.6rem;

    &.is-limit {
      color: #ee5b3f;
    }
  }

  &__close {
    position: absolute;
    top: 0;
    right: 0;
    flex: none;
    width: 1.4rem;
    height: 1.4rem;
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
    min-height: 4.5rem;
    padding: 0;
    border: none;
    outline: none;
    resize: none;
    background: transparent;
    color: var(--text, #333);
    font-size: 0.78rem;
    line-height: 1.6;
    font-family: inherit;

    &::placeholder {
      color: #b6bcc6;
    }
  }

  &__images {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.3rem;
    margin-top: 0.5rem;
  }

  &__image {
    position: relative;
    aspect-ratio: 1 / 1;
    border-radius: 0.4rem;
    overflow: hidden;
    background: var(--body-bg, #f0f0f0);

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__image-del {
    position: absolute;
    top: 0.1rem;
    right: 0.1rem;
    width: 0.9rem;
    height: 0.9rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 0.5rem;
  }

  &__permissions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.7rem;
  }

  &__permissions-label {
    flex: none;
    color: var(--text-secondary, #999);
    font-size: 0.62rem;
  }

  &__permissions-options {
    display: flex;
    gap: 0.3rem;
  }

  &__permission {
    height: 1.3rem;
    padding: 0 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 999px;
    background: #f7f8fa;
    color: #5b6270;
    font-size: 0.6rem;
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
    gap: 0.5rem;
    margin-top: 0.75rem;
    padding-top: 0.6rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__tool {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    height: 1.6rem;
    padding: 0 0.5rem;
    border: 1px solid #eceef2;
    border-radius: 0.8rem;
    background: #f7f8fa;
    color: #6b7686;
    font-size: 0.6rem;

    .van-icon {
      font-size: 0.8rem;
    }

    &:disabled {
      opacity: 0.55;
    }
  }

  &__send {
    flex: 1;
    height: 1.8rem;
    border: none;
    border-radius: 0.9rem;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 600;
    line-height: 1;

    &:disabled {
      background: #f0f1f4;
      color: #b6bcc6;
      font-weight: 400;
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
  }

  .dynamic-card__footer {
    border-color: rgba(255, 255, 255, 0.08);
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
