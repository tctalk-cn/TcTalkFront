<template>
  <van-popup
      :show="show"
      teleport="body"
      position="bottom"
      round
      :style="{maxHeight: '85%'}"
      @update:show="(visible: boolean) => emit('update:show', visible)"
  >
    <div class="note-composer">
      <header class="note-composer__head">
        <span class="note-composer__title">边听边记</span>
        <span v-if="timeLabel" class="note-composer__time">
          <van-icon name="clock-o"/>{{ timeLabel }}
        </span>
        <button type="button" class="note-composer__close" @click="emit('update:show', false)">
          <van-icon name="cross" size="14"/>
        </button>
      </header>

      <!-- 关联作品：让这条笔记之后能跳回对应的作品与时间点 -->
      <div v-if="mediaTitle" class="note-composer__source">
        <van-icon :name="mediaType === 1 ? 'music-o' : 'video-o'"/>
        <span class="note-composer__source-title">《{{ mediaTitle }}》</span>
        <span v-if="timeLabel" class="note-composer__source-time">{{ timeLabel }} 处</span>
      </div>

      <!-- 本音频历史笔记：点开回填续改，避免重复写同一条 -->
      <div v-if="historyNotes.length" class="note-composer__history">
        <div class="note-composer__history-head">
          <span class="note-composer__history-label">本音频的历史笔记</span>
          <button type="button" class="note-composer__history-new" @click="resetDraft">写新笔记</button>
        </div>
        <button
            v-for="item in historyNotes"
            :key="item.id"
            type="button"
            class="note-composer__history-item"
            :class="{'is-active': editingId === item.id}"
            @click="applyNote(item)"
        >
          <span class="note-composer__history-top">
            <span class="note-composer__history-title">{{ item.title }}</span>
            <span v-if="editingId === item.id" class="note-composer__history-badge">编辑中</span>
            <span v-if="item.noteTimeInMs > 0" class="note-composer__history-time">
              {{ durationText(item.noteTimeInMs) }}
            </span>
          </span>
          <span v-if="item.content" class="note-composer__history-content">{{ item.content }}</span>
        </button>
      </div>

      <!-- 续改态提示：明确当前表单在编辑哪条历史笔记，保存会覆盖原内容 -->
      <div v-if="editingId != null" class="note-composer__editing-tip">
        <van-icon name="edit" class="note-composer__editing-tip-icon"/>
        <span>正在编辑历史笔记，保存后覆盖原内容</span>
      </div>

      <input
          v-model="title"
          class="note-composer__title-input"
          :class="{'is-editing': editingId != null}"
          type="text"
          :maxlength="MAX_TITLE_LENGTH"
          placeholder="给这条笔记起个标题（必填）"
      />

      <textarea
          v-model="content"
          class="note-composer__input"
          :class="{'is-editing': editingId != null}"
          :maxlength="MAX_CONTENT_LENGTH"
          placeholder="记录这一段的听感、金句、想接着展开的点…"
      ></textarea>

      <div class="note-composer__permissions">
        <span class="note-composer__label">谁可以看</span>
        <div class="note-composer__permissions-options">
          <button
              v-for="item in permissionOptions"
              :key="item.value"
              type="button"
              class="note-composer__permission"
              :class="{'is-active': permissions === item.value}"
              @click="permissions = item.value"
          >{{ item.label }}</button>
        </div>
      </div>

      <div class="note-composer__bar">
        <span class="note-composer__hint">保存后可在「创作中心-笔记」里继续编辑</span>
        <button
            type="button"
            class="note-composer__send"
            :disabled="submitting || !title.trim()"
            @click="submit"
        >{{ submitting ? '保存中' : editingId != null ? '更新笔记' : '保存笔记' }}</button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {showToast} from 'vant'
import {useAddNote, useListNotesByMedia, useUpdateNote} from '@/api/creation/center_tabs_api.ts'
import type {MemberNote} from '@/models/member_note.ts'

const props = defineProps<{
  /** 弹层显隐，配合 v-model:show 使用 */
  show: boolean;
  /** 关联作品ID，不传则保存为一条不挂作品的笔记 */
  mediaId?: number | string;
  /** 关联作品标题，用于标题默认值与来源展示 */
  mediaTitle?: string;
  /** 关联专辑ID */
  albumId?: number | string;
  /** 作品类型：0-视频；1-音频 */
  mediaType?: number;
  /** 记录时作品的播放位置（毫秒），即「边听边记」钉住的时间点 */
  noteTimeInMs?: number;
}>()

const emit = defineEmits<{
  (e: 'update:show', visible: boolean): void;
  (e: 'saved', id: number): void;
}>()

/** 标题上限：与笔记表 title varchar(200) 对齐，UI 收窄到 60 */
const MAX_TITLE_LENGTH = 60
/** 正文上限：后端 20000，UI 先卡 5000 */
const MAX_CONTENT_LENGTH = 5000

const title = ref('')
const content = ref('')
const permissions = ref(0)
const submitting = ref(false)

/** 本音频下我之前记的历史笔记，用于点开回填续改 */
const historyNotes = ref<MemberNote[]>([])
/** 当前正在编辑的历史笔记ID；null 表示写新笔记 */
const editingId = ref<number | string | null>(null)
/** 回填历史笔记时记录其原播放位置（毫秒），更新时沿用 */
const editingNoteTimeInMs = ref(0)

const permissionOptions = [
  {label: '公开', value: 0},
  {label: '仅自己可见', value: 1},
]

/** 播放位置格式化成 mm:ss，同时用于展示与标题默认值 */
const timeLabel = computed(() => {
  const ms = props.noteTimeInMs ?? 0
  if (!ms || ms <= 0) return ''
  return durationText(ms)
})

/** 毫秒格式化成 mm:ss，历史笔记列表与回填共用 */
const durationText = (ms?: number) => {
  if (!ms || ms <= 0) return ''
  const totalSec = Math.floor(ms / 1000)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${pad(Math.floor(totalSec / 60))}:${pad(totalSec % 60)}`
}

/** 清空当前草稿，回到「写新笔记」状态 */
const resetDraft = () => {
  const base = props.mediaTitle ? `《${props.mediaTitle}》` : ''
  title.value = timeLabel.value ? `${base}${timeLabel.value} 处的想法` : base
  content.value = ''
  permissions.value = 0
  editingId.value = null
  editingNoteTimeInMs.value = 0
}

/** 拉取本音频下我之前记的笔记，失败时静默清空，不打断写作 */
const loadHistory = async () => {
  if (!props.mediaId) {
    historyNotes.value = []
    return
  }
  try {
    const res = await useListNotesByMedia(props.mediaId, props.albumId)
    historyNotes.value = res?.data ?? []
  } catch (e) {
    historyNotes.value = []
  }
}

/** 把某条历史笔记回填到表单，进入续改状态 */
const applyNote = (note: MemberNote) => {
  editingId.value = note.id
  title.value = note.title
  content.value = note.content ?? ''
  permissions.value = note.permissions === 1 ? 1 : 0
  editingNoteTimeInMs.value = note.noteTimeInMs ?? 0
}

/**
 * 打开时重置草稿并拉历史：标题默认按「《作品》mm:ss 处的想法」生成，
 * 用户可以直接改，也避免每次进来残留上一次没保存的内容。
 */
watch(
    () => props.show,
    (visible) => {
      if (!visible) return
      resetDraft()
      loadHistory()
    },
    {immediate: true}
)

const submit = async () => {
  const noteTitle = title.value.trim()
  if (!noteTitle) {
    showToast('给笔记起个标题吧')
    return
  }
  submitting.value = true
  try {
    let savedId: number | string | null = editingId.value
    if (editingId.value != null) {
      // 续改历史笔记：走更新，归属与状态由后端校验
      await useUpdateNote({
        id: editingId.value,
        title: noteTitle,
        content: content.value.trim(),
        permissions: permissions.value,
        mediaId: props.mediaId ? Number(props.mediaId) : undefined,
        albumId: props.albumId ? Number(props.albumId) : undefined,
        mediaTitle: props.mediaTitle,
        mediaType: props.mediaType,
        noteTimeInMs: editingNoteTimeInMs.value > 0 ? editingNoteTimeInMs.value : 0,
      })
    } else {
      const res = await useAddNote({
        title: noteTitle,
        content: content.value.trim(),
        permissions: permissions.value,
        mediaId: props.mediaId ? Number(props.mediaId) : undefined,
        albumId: props.albumId ? Number(props.albumId) : undefined,
        mediaTitle: props.mediaTitle,
        mediaType: props.mediaType,
        noteTimeInMs: props.noteTimeInMs && props.noteTimeInMs > 0 ? Math.floor(props.noteTimeInMs) : 0,
      })
      savedId = res?.data ?? null
    }
    showToast('笔记已保存')
    emit('saved', Number(savedId ?? 0))
    emit('update:show', false)
  } catch (e) {
    showToast('保存失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<style lang="scss" scoped>
.note-composer {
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
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }

  &__title {
    color: var(--text, #333);
    font-size: 0.86rem;
    font-weight: 700;
  }

  &__time {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0 0.35rem;
    border-radius: 999px;
    background: rgba(47, 124, 246, 0.1);
    color: #2f7cf6;
    font-size: 0.58rem;
    line-height: 1.6;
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

  &__source {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: 0.55rem;
    padding: 0.35rem 0.5rem;
    border-radius: 0.4rem;
    background: rgba(0, 0, 0, 0.035);
    color: var(--text-secondary, #888);
    font-size: 0.62rem;
    line-height: 1.5;
  }

  &__source-title {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__source-time {
    flex: none;
    color: #2f7cf6;
  }

  &__history {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin-bottom: 0.55rem;
  }

  &__history-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__history-label {
    color: var(--text-secondary, #999);
    font-size: 0.6rem;
  }

  &__history-new {
    border: none;
    padding: 0;
    background: transparent;
    color: #2f7cf6;
    font-size: 0.58rem;
  }

  &__history-item {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.45rem 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 0.5rem;
    background: #fafbfc;
    text-align: left;

    // 续改态：蓝色实边框 + 浅蓝底 + 轻阴影，与普通历史条目拉开层级
    &.is-active {
      border-color: #2f7cf6;
      background: rgba(47, 124, 246, 0.1);
      box-shadow: 0 2px 8px rgba(47, 124, 246, 0.18);
    }
  }

  &__history-badge {
    flex: none;
    padding: 0.02rem 0.35rem;
    border-radius: 999px;
    background: #2f7cf6;
    color: #fff;
    font-size: 0.54rem;
    line-height: 1.5;
  }

  &__history-top {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__history-title {
    flex: 1;
    min-width: 0;
    color: var(--text, #333);
    font-size: 0.72rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__history-time {
    flex: none;
    color: var(--text-secondary, #999);
    font-size: 0.58rem;
  }

  &__history-content {
    color: var(--text-secondary, #888);
    font-size: 0.62rem;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  // 续改态提示条：说明下方表单在覆盖哪条历史笔记
  &__editing-tip {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-bottom: 0.45rem;
    padding: 0.35rem 0.55rem;
    border-radius: 0.5rem;
    background: rgba(47, 124, 246, 0.1);
    color: #2f7cf6;
    font-size: 0.62rem;
    line-height: 1.4;

    &-icon {
      flex: none;
      font-size: 0.66rem;
    }
  }

  &__title-input {
    width: 100%;
    padding: 0.45rem 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 0.5rem;
    outline: none;
    background: #fafbfc;
    color: var(--text, #333);
    font-size: 0.76rem;
    font-weight: 600;
    line-height: 1.5;
    font-family: inherit;

    // 续改态：输入框边框随主色，提示正在编辑已有笔记
    &.is-editing {
      border-color: #2f7cf6;
      background: #f7faff;
    }

    &::placeholder {
      color: #b6bcc6;
      font-weight: 400;
    }
  }

  &__input {
    width: 100%;
    min-height: 5.5rem;
    margin-top: 0.5rem;
    padding: 0.45rem 0.55rem;
    border: 1px solid #eceef2;
    border-radius: 0.5rem;
    outline: none;
    resize: none;
    background: #fafbfc;
    color: var(--text, #333);
    font-size: 0.74rem;
    line-height: 1.6;
    font-family: inherit;

    &.is-editing {
      border-color: #2f7cf6;
      background: #f7faff;
    }

    &::placeholder {
      color: #b6bcc6;
    }
  }

  &__permissions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.7rem;
  }

  &__label {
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
}

:global(#root-body.dark) .note-composer {
  &__close {
    background: rgba(255, 255, 255, 0.08);
  }

  &__title-input,
  &__input {
    border-color: rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);
    color: #e6e8ec;
  }

  &__title-input.is-editing,
  &__input.is-editing {
    border-color: rgba(76, 158, 240, 0.6);
    background: rgba(47, 124, 246, 0.12);
  }

  &__source {
    background: rgba(255, 255, 255, 0.06);
  }

  &__editing-tip {
    background: rgba(47, 124, 246, 0.18);
    color: #7cb3ff;
  }

  &__history-item {
    border-color: rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.05);

    &.is-active {
      border-color: rgba(76, 158, 240, 0.6);
      background: rgba(47, 124, 246, 0.16);
    }
  }

  &__history-title {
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
