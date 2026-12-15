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

      <input
          v-model="title"
          class="note-composer__title-input"
          type="text"
          :maxlength="MAX_TITLE_LENGTH"
          placeholder="给这条笔记起个标题（必填）"
      />

      <textarea
          v-model="content"
          class="note-composer__input"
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
        >{{ submitting ? '保存中' : '保存笔记' }}</button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {showToast} from 'vant'
import {useAddNote} from '@/api/creation/center_tabs_api.ts'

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

const permissionOptions = [
  {label: '公开', value: 0},
  {label: '仅自己可见', value: 1},
]

/** 播放位置格式化成 mm:ss，同时用于展示与标题默认值 */
const timeLabel = computed(() => {
  const ms = props.noteTimeInMs ?? 0
  if (!ms || ms <= 0) return ''
  const totalSec = Math.floor(ms / 1000)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${pad(Math.floor(totalSec / 60))}:${pad(totalSec % 60)}`
})

/**
 * 打开时重置草稿：标题默认按「《作品》mm:ss 处的想法」生成，
 * 用户可以直接改，也避免每次进来残留上一次没保存的内容。
 */
watch(
    () => props.show,
    (visible) => {
      if (!visible) return
      const base = props.mediaTitle ? `《${props.mediaTitle}》` : ''
      title.value = timeLabel.value ? `${base}${timeLabel.value} 处的想法` : base
      content.value = ''
      permissions.value = 0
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
    showToast('笔记已保存')
    emit('saved', Number(res?.data ?? 0))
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

  &__source {
    background: rgba(255, 255, 255, 0.06);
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
