<template>
  <div class="notes-page">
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
              <span class="note-card__time">{{ formatTime(item.createTime) }}</span>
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
        <van-empty v-else-if="!loading" description="还没有写过笔记"/>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRouter} from 'vue-router'
import {Comment, Like, Play} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {useDeleteNote, useListNotes} from '@/api/creation/center_tabs_api.ts'
import type {MemberNote} from '@/models/member_note.ts'

const router = useRouter()

const PAGE_SIZE = 6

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
  router.push({
    path: '/sound/soundDetail',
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
      title: '删除笔记',
      message: `确定删除「${item.title}」吗？删除后不可恢复。`,
      confirmButtonColor: '#d23931',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    await useDeleteNote(item.id)
    showToast('已删除')
    list.value = list.value.filter((row) => row.id !== item.id)
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}
</script>

<style lang="scss" scoped>
.notes-page {
  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.5rem 0 1rem;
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
    color: #d23931;
    font-size: 0.62rem;
    line-height: 1;

    &:active {
      opacity: 0.7;
    }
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
</style>
