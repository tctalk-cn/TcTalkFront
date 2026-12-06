<template>
  <article class="media-card">
    <div class="media-card__cover" :class="{'media-card__cover--video': isVideo}">
      <van-image :src="coverUrl" :alt="title" fit="cover"/>
      <span class="media-card__badge">{{ isVideo ? '视频' : '声音' }}</span>
      <span v-if="durationText" class="media-card__duration">{{ durationText }}</span>
    </div>

    <div class="media-card__content">
      <h3 class="media-card__title">{{ title || '未命名作品' }}</h3>
      <p v-if="description" class="media-card__desc">{{ description }}</p>

      <div class="media-card__meta">
        <span v-if="albumName" class="media-card__meta-item">
          <IconPark :icon="Book" theme="filled" :size="11"/>
          {{ albumName }}
        </span>
        <span class="media-card__meta-item">{{ formatTime(createTime) }}</span>
      </div>

      <div class="media-card__stats">
        <span class="media-card__stat">
          <IconPark :icon="Play" theme="filled" :size="11"/>
          {{ useNumberFormat(playCount || 0) }}
        </span>
        <span class="media-card__stat">
          <IconPark :icon="Comment" theme="filled" :size="11"/>
          {{ commentCount || 0 }}
        </span>
        <span class="media-card__stat">
          <IconPark :icon="Like" theme="filled" :size="11"/>
          {{ useNumberFormat(praisedCount || 0) }}
        </span>
      </div>

      <div class="media-card__actions">
        <button type="button" class="media-card__action media-card__action--primary" @click="emit('play')">播放</button>
        <button type="button" class="media-card__action" @click="emit('share')">分享</button>
        <button type="button" class="media-card__action media-card__action--danger" @click="emit('delete')">删除</button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {Book, Comment, Like, Play} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'

const props = defineProps<{
  id: number | string
  title?: string
  description?: string
  coverUrl?: string
  /** 媒体类型，0-视频；1-音频 */
  mediaType?: number
  durationInMs?: number
  playCount?: number
  commentCount?: number
  praisedCount?: number
  albumName?: string
  createTime?: string
}>()

const emit = defineEmits<{
  (e: 'play'): void
  (e: 'share'): void
  (e: 'delete'): void
}>()

const isVideo = computed(() => props.mediaType === 0)

const durationText = computed(() => {
  const ms = props.durationInMs
  if (!ms || ms <= 0) return ''
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
})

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
</script>

<style lang="scss" scoped>
.media-card {
  display: flex;
  gap: 0.7rem;
  padding: 0.75rem;
  background: var(--module-bg, #fff);
  border: 1px solid rgba(0, 0, 0, 0.04);
  border-radius: 0.75rem;
  box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);

  &__cover {
    position: relative;
    flex: 0 0 4.6rem;
    width: 4.6rem;
    height: 4.6rem;
    border-radius: 0.5rem;
    overflow: hidden;
    background: var(--body-bg, #f0f0f0) url('@/assets/images/tv.png') no-repeat center / 2rem;

    &--video {
      flex-basis: 6.4rem;
      width: 6.4rem;
      height: 4.6rem;
    }

    :deep(.van-image),
    :deep(img) {
      display: block;
      width: 100%;
      height: 100%;
    }

    :deep(img) {
      object-fit: cover;
    }
  }

  &__badge {
    position: absolute;
    top: 0.25rem;
    left: 0.25rem;
    padding: 0.05rem 0.3rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 0.55rem;
    line-height: 1.4;
  }

  &__duration {
    position: absolute;
    right: 0.25rem;
    bottom: 0.25rem;
    padding: 0.05rem 0.3rem;
    border-radius: 0.2rem;
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    font-size: 0.55rem;
    line-height: 1.4;
  }

  &__content {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__title {
    margin: 0;
    color: var(--text, #333);
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    overflow: hidden;
    word-break: break-all;
  }

  &__desc {
    margin: 0.25rem 0 0;
    color: var(--text-secondary, #888);
    font-size: 0.7rem;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.35rem;
    color: var(--text-secondary, #999);
    font-size: 0.62rem;
  }

  &__meta-item {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.4rem;
  }

  &__stat {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.1rem 0.35rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.035);
    color: var(--text-secondary, #999);
    font-size: 0.62rem;
    line-height: 1.4;
  }

  &__actions {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.6rem;
    padding-top: 0.6rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__action {
    flex: 1;
    min-width: 0;
    height: 1.75rem;
    padding: 0 0.35rem;
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 999px;
    background: transparent;
    color: var(--text-secondary, #666);
    font-size: 0.72rem;
    line-height: 1;
    white-space: nowrap;
    transition: transform 0.15s ease, opacity 0.15s ease;

    &:active {
      transform: scale(0.97);
      opacity: 0.75;
    }

    &--primary {
      border-color: $blue;
      background: $blue;
      color: #fff;
    }

    &--danger {
      color: #d23931;
    }
  }
}

:global(#root-body.dark) .media-card {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);

  .media-card__stat {
    background: rgba(255, 255, 255, 0.06);
  }

  .media-card__actions {
    border-color: rgba(255, 255, 255, 0.08);
  }

  .media-card__action {
    border-color: rgba(255, 255, 255, 0.18);
  }
}
</style>
