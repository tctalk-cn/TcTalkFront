<template>
  <div class="notes-page">
    <!-- 写笔记入口：笔记 Tab 之前只有列表，没有新增能力 -->
    <div class="notes-page__bar">
      <div class="notes-page__bar-text">
        <b>我的笔记</b>
        <span>选题、听感、复盘，写成可检索的笔记</span>
      </div>
      <button type="button" class="notes-page__publish" @click="openComposer">
        <van-icon name="edit"/>
        <span>写笔记</span>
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
        <div v-if="list.length" class="notes-page__list">
          <article v-for="item in list" :key="item.id" class="note-card">
            <div class="note-card__main">
              <div class="note-card__body">
                <h3 class="note-card__title">{{ item.title }}</h3>
                <p v-if="item.content" class="note-card__content">{{ item.content }}</p>

                <div v-if="tags(item).length" class="note-card__tags">
                  <span v-for="(tag, idx) in tags(item)" :key="idx" class="note-card__tag"># {{ tag }}</span>
                </div>
              </div>
              <van-image
                  v-if="item.coverUrl"
                  class="note-card__cover"
                  :src="item.coverUrl"
                  fit="cover"
              />
            </div>

            <div v-if="item.mediaTitle" class="note-card__media" @click="goPlay(item)">
              <IconPark class="note-card__media-icon" :icon="Play" theme="filled" :size="14"/>
              <span class="note-card__media-title">{{ item.mediaTitle }}</span>
              <span v-if="item.noteTimeInMs > 0" class="note-card__media-time">
                {{ durationText(item.noteTimeInMs) }}
              </span>
            </div>

            <footer class="note-card__footer">
              <span class="note-card__time">
                {{ formatTime(item.createTime) }}
                <template v-if="item.permissions === 1"> · 仅自己可见</template>
              </span>
              <div class="note-card__stats">
                <span class="note-card__stat">
                  <IconPark :icon="Like" theme="filled" :size="11"/>
                  {{ useNumberFormat(item.praisedCount || 0) }}
                </span>
                <span class="note-card__stat">
                  <IconPark :icon="Comment" theme="filled" :size="11"/>
                  {{ item.commentCount || 0 }}
                </span>
                <button type="button" class="note-card__delete" @click="onDelete(item)">删除</button>
              </div>
            </footer>
          </article>
        </div>
        <van-empty v-else-if="!loading" description="还没有写过笔记">
          <button type="button" class="notes-page__empty-btn" @click="openComposer">写第一篇笔记</button>
        </van-empty>
      </van-list>
    </van-pull-refresh>

    <!-- 写笔记弹层 -->
    <van-popup
        v-model:show="composerVisible"
        teleport="body"
        position="bottom"
        round
        :style="{maxHeight: '88%'}"
    >
      <div class="composer">
        <header class="composer__head">
          <span class="composer__title">写笔记</span>
          <span class="composer__count" :class="{'is-limit': draftContent.length >= MAX_CONTENT_LENGTH}">
            {{ draftContent.length }}/{{ MAX_CONTENT_LENGTH }}
          </span>
          <button type="button" class="composer__close" @click="composerVisible = false">
            <van-icon name="cross" size="14"/>
          </button>
        </header>

        <input
            v-model="draftTitle"
            class="composer__title-input"
            type="text"
            :maxlength="MAX_TITLE_LENGTH"
            placeholder="标题（必填），例如「月亮船的航行」听后的三点想法"
        />

        <textarea
            v-model="draftContent"
            class="composer__input"
            :maxlength="MAX_CONTENT_LENGTH"
            placeholder="正文：记录下来，之后做选题、复盘都能翻回来"
        ></textarea>

        <!-- 标签 -->
        <div class="composer__field">
          <input
              v-model="draftTags"
              class="composer__tag-input"
              type="text"
              maxlength="60"
              placeholder="标签，用空格或逗号分隔，最多 5 个"
          />
          <div v-if="parsedTags.length" class="composer__tag-list">
            <span v-for="tag in parsedTags" :key="tag" class="composer__tag"># {{ tag }}</span>
          </div>
        </div>

        <!-- 封面 -->
        <div class="composer__cover-row">
          <span class="composer__label">封面（选填）</span>
          <div v-if="draftCover" class="composer__cover">
            <img :src="draftCover" alt="笔记封面"/>
            <button type="button" class="composer__cover-del" @click="draftCover = ''">
              <van-icon name="cross"/>
            </button>
          </div>
          <button
              v-else
              type="button"
              class="composer__cover-add"
              :disabled="uploading"
              @click="openCoverPicker"
          >
            <van-loading v-if="uploading" size="16"/>
            <van-icon v-else name="plus"/>
          </button>
          <input
              ref="coverInputRef"
              type="file"
              accept="image/*"
              class="composer__file"
              @change="onPickCover"
          />
        </div>

        <!-- 可见范围：与后端 permissions 字段一致（笔记只有公开 / 仅自己） -->
        <div class="composer__permissions">
          <span class="composer__label">谁可以看</span>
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
          <span class="composer__hint">笔记会按发布时间倒序保存在「笔记」里</span>
          <button
              type="button"
              class="composer__send"
              :disabled="submitting || uploading || !draftTitle.trim()"
              @click="submitNote"
          >{{ submitting ? '保存中' : '保存笔记' }}</button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRoute, useRouter} from 'vue-router'
import {Comment, Like, Play} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {useAddNote, useDeleteNote, useListNotes, useUploadNoteCover} from '@/api/creation/center_tabs_api.ts'
import type {MemberNote} from '@/models/member_note.ts'

const router = useRouter()
const route = useRoute()

const PAGE_SIZE = 6
/** 标题上限：UI 侧收窄到 60 字，后端列是 200 */
const MAX_TITLE_LENGTH = 60
/** 正文上限：后端列是 text（2 万字符上限），UI 先卡 5000 字保证列表体验 */
const MAX_CONTENT_LENGTH = 5000
/** 标签上限 */
const MAX_TAG_COUNT = 5
/** 封面单图大小上限 */
const MAX_COVER_SIZE = 5 * 1024 * 1024

const list = ref<MemberNote[]>([])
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
    const res = await useListNotes(cursor.value, PAGE_SIZE)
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

const tags = (item: MemberNote): string[] =>
    item.tags ? item.tags.split(',').map((s) => s.trim()).filter(Boolean) : []

const durationText = (ms?: number) => {
  if (!ms || ms <= 0) return ''
  const totalSec = Math.floor(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${pad(m)}:${pad(s)}`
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

const goPlay = (item: MemberNote) => {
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

const onDelete = async (item: MemberNote) => {
  try {
    await showConfirmDialog({
      title: '移入回收站',
      message: `「${item.title}」将移入回收站，7 天内可恢复，到期后自动彻底删除。`,
      confirmButtonText: '移入回收站',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    await useDeleteNote(item.id)
    showToast('已移入回收站')
    list.value = list.value.filter((row) => row.id !== item.id)
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}

// ---------------- 写笔记 ----------------
const composerVisible = ref(false)
const draftTitle = ref('')
const draftContent = ref('')
const draftTags = ref('')
const draftCover = ref('')
const permissions = ref(0)
const uploading = ref(false)
const submitting = ref(false)
const coverInputRef = ref<HTMLInputElement>()

const permissionOptions = [
  {label: '公开', value: 0},
  {label: '仅自己可见', value: 1},
]

// 输入过程中就把标签拆好，发布时和后端存储口径完全一致（英文逗号分隔）
const parsedTags = computed(() => {
  const source = draftTags.value || ''
  const tokens = source.split(/[,，\s]+/).map((s) => s.trim().replace(/^#/, '')).filter(Boolean)
  const unique: string[] = []
  for (const token of tokens) {
    if (unique.length >= MAX_TAG_COUNT) break
    if (!unique.includes(token)) unique.push(token)
  }
  return unique
})

/** 打开弹层：清空草稿，避免上一次没保存的内容串进新笔记 */
const openComposer = () => {
  draftTitle.value = ''
  draftContent.value = ''
  draftTags.value = ''
  draftCover.value = ''
  permissions.value = 0
  composerVisible.value = true
}

const openCoverPicker = () => {
  coverInputRef.value?.click()
}

const onPickCover = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // 立刻清空，否则连续选同一张图不会触发 change
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件')
    return
  }
  if (file.size > MAX_COVER_SIZE) {
    showToast('封面不能超过 5MB')
    return
  }
  const formData = new FormData()
  formData.append('file', file)
  uploading.value = true
  try {
    const res = await useUploadNoteCover(formData)
    if (res?.data) {
      draftCover.value = res.data
    } else {
      showToast('封面上传失败')
    }
  } catch (e) {
    showToast('封面上传失败')
  } finally {
    uploading.value = false
  }
}

const submitNote = async () => {
  const title = draftTitle.value.trim()
  if (!title) {
    showToast('给笔记起个标题吧')
    return
  }
  submitting.value = true
  try {
    await useAddNote({
      title,
      content: draftContent.value.trim(),
      coverUrl: draftCover.value,
      tags: parsedTags.value.join(','),
      permissions: permissions.value,
    })
    composerVisible.value = false
    showToast('笔记已保存')
    // 从第一页重新拉，新笔记（按 id 倒序）会排在最前
    await loadData('refresh')
  } catch (e) {
    showToast('保存失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}

// 支持从其它入口带参数直接拉起写作弹层：/creative/center/myNotes?compose=1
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
.notes-page {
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
    background: linear-gradient(135deg, #4c9ef0, #2f7cf6);
    color: #fff;
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 1;
    box-shadow: 0 2px 8px rgba(47, 124, 246, 0.28);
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
    border: 1px solid rgba(47, 124, 246, 0.4);
    border-radius: 999px;
    background: rgba(47, 124, 246, 0.06);
    color: #2f7cf6;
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

.note-card {
  padding: 0.8rem;
  background: var(--module-bg, #fff);
  border: 1px solid rgba(0, 0, 0, 0.04);
  border-radius: 0.75rem;
  box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);

  &__main {
    display: flex;
    gap: 0.6rem;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    color: var(--text, #333);
    font-size: 0.85rem;
    font-weight: 600;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    word-break: break-all;
  }

  &__content {
    margin: 0.35rem 0 0;
    color: var(--text-secondary, #888);
    font-size: 0.72rem;
    line-height: 1.6;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
    word-break: break-word;
  }

  &__cover {
    flex: none;
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 0.45rem;
    overflow: hidden;
    background: var(--body-bg, #f0f0f0);

    :deep(img) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: 0.45rem;
  }

  &__tag {
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    background: rgba(49, 144, 232, 0.1);
    color: $blue;
    font-size: 0.6rem;
    line-height: 1.5;
  }

  &__media {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.55rem;
    padding: 0.4rem 0.5rem;
    border-radius: 0.5rem;
    background: rgba(0, 0, 0, 0.035);
    cursor: pointer;
  }

  &__media-icon {
    flex: none;
    color: $blue;
  }

  &__media-title {
    flex: 1;
    min-width: 0;
    color: var(--text, #333);
    font-size: 0.7rem;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__media-time {
    flex: none;
    color: var(--text-secondary, #999);
    font-size: 0.6rem;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.6rem;
    padding-top: 0.55rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__time {
    color: var(--text-secondary, #999);
    font-size: 0.6rem;
    white-space: nowrap;
  }

  &__stats {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  &__stat {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    color: var(--text-secondary, #999);
    font-size: 0.65rem;
  }

  &__delete {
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
}

/* 写笔记弹层 */
.composer {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  max-height: 88vh;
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

  &__title-input {
    width: 100%;
    padding: 0.45rem 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 0.5rem;
    outline: none;
    background: #fafbfc;
    color: var(--text, #333);
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.5;
    font-family: inherit;

    &::placeholder {
      color: #b6bcc6;
      font-weight: 400;
    }
  }

  &__input {
    width: 100%;
    min-height: 6rem;
    margin-top: 0.5rem;
    padding: 0.45rem 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 0.5rem;
    outline: none;
    resize: none;
    background: #fafbfc;
    color: var(--text, #333);
    font-size: 0.76rem;
    line-height: 1.6;
    font-family: inherit;

    &::placeholder {
      color: #b6bcc6;
    }
  }

  &__field {
    margin-top: 0.55rem;
  }

  &__tag-input {
    width: 100%;
    height: 1.8rem;
    padding: 0 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 0.5rem;
    outline: none;
    background: #fafbfc;
    color: var(--text, #333);
    font-size: 0.72rem;
    font-family: inherit;

    &::placeholder {
      color: #b6bcc6;
    }
  }

  &__tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: 0.35rem;
  }

  &__tag {
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    background: rgba(49, 144, 232, 0.1);
    color: #2f7cf6;
    font-size: 0.58rem;
    line-height: 1.6;
  }

  &__cover-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.6rem;
  }

  &__label {
    flex: none;
    color: var(--text-secondary, #999);
    font-size: 0.62rem;
  }

  &__cover-add {
    width: 3rem;
    height: 3rem;
    padding: 0;
    border: 1px dashed #d8dde5;
    border-radius: 0.45rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fafbfc;
    color: #8b93a1;
    font-size: 0.9rem;

    &:disabled {
      opacity: 0.6;
    }
  }

  &__cover {
    position: relative;
    width: 3rem;
    height: 3rem;
    border-radius: 0.45rem;
    overflow: hidden;
    background: var(--body-bg, #f0f0f0);

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__cover-del {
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
      border-color: rgba(47, 124, 246, 0.45);
      background: rgba(47, 124, 246, 0.08);
      color: #2f7cf6;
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

  &__hint {
    flex: 1;
    min-width: 0;
    color: var(--text-secondary, #999);
    font-size: 0.56rem;
    line-height: 1.4;
  }

  &__send {
    flex: none;
    height: 1.8rem;
    padding: 0 1rem;
    border: none;
    border-radius: 0.9rem;
    background: linear-gradient(135deg, #4c9ef0, #2f7cf6);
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

:global(#root-body.dark) .note-card {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);

  .note-card__media {
    background: rgba(255, 255, 255, 0.06);
  }

  .note-card__footer {
    border-color: rgba(255, 255, 255, 0.08);
  }
}

:global(#root-body.dark) .composer {
  &__close {
    background: rgba(255, 255, 255, 0.08);
  }

  &__title-input,
  &__input,
  &__tag-input,
  &__cover-add {
    border-color: rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);
    color: #e6e8ec;
  }

  &__permission {
    border-color: rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.06);
    color: #b6bcc6;

    &.is-active {
      border-color: rgba(47, 124, 246, 0.5);
      background: rgba(47, 124, 246, 0.16);
      color: #7cb3ff;
    }
  }

  &__bar {
    border-color: rgba(255, 255, 255, 0.08);
  }
}
</style>
