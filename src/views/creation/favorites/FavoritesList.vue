<template>
  <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :immediate-check="false"
        @load="loadData('load')"
    >
      <div v-if="list.length" class="favorites-list">
        <article v-for="item in list" :key="item.id" class="fav-card">
          <div class="fav-card__cover" @click="goPlay(item)">
            <van-image :src="item.coverUrl" :alt="item.title" fit="cover"/>
            <span class="fav-card__badge">{{ item.mediaType === 0 ? '视频' : '声音' }}</span>
            <span v-if="durationText(item.durationInMs)" class="fav-card__duration">
              {{ durationText(item.durationInMs) }}
            </span>
          </div>

          <div class="fav-card__content">
            <h3 class="fav-card__title" @click="goPlay(item)">{{ item.title || '未命名作品' }}</h3>

            <div class="fav-card__meta">
              <span class="fav-card__meta-item">
                <IconPark :icon="Voice" theme="filled" :size="11"/>
                {{ item.creatorNickname || '未知主播' }}
              </span>
              <span v-if="item.albumName" class="fav-card__meta-item">
                <IconPark :icon="Book" theme="filled" :size="11"/>
                {{ item.albumName }}
              </span>
            </div>

            <div class="fav-card__stats">
              <span class="fav-card__stat">
                <IconPark :icon="Play" theme="filled" :size="11"/>
                {{ useNumberFormat(item.playCount || 0) }}
              </span>
              <span class="fav-card__stat">
                <IconPark :icon="Comment" theme="filled" :size="11"/>
                {{ item.commentCount || 0 }}
              </span>
              <span class="fav-card__stat">
                <IconPark :icon="Like" theme="filled" :size="11"/>
                {{ useNumberFormat(item.praisedCount || 0) }}
              </span>
            </div>

            <div class="fav-card__footer">
              <span class="fav-card__time">收藏于 {{ formatTime(item.createTime) }}</span>
              <button type="button" class="fav-card__action" @click="onCancel(item)">取消收藏</button>
            </div>
          </div>
        </article>
      </div>
      <van-empty v-else-if="!loading" description="还没有收藏任何作品"/>
    </van-list>
  </van-pull-refresh>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {useRouter} from 'vue-router'
import {Book, Comment, Like, Play, Voice} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {useCancelFavorite, useListFavorites} from '@/api/creation/media_api.ts'
import type {MediaFavorite} from '@/models/media_favorite.ts'

const router = useRouter()

const PAGE_SIZE = 6

const list = ref<MediaFavorite[]>([])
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
    const res = await useListFavorites(cursor.value, PAGE_SIZE)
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

const goPlay = (item: MediaFavorite) => {
  // 与作品详情跳转口径一致：mediaType=0 视频走视频详情，其余（1-音频）走音频详情
  const path = Number(item.mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail'
  router.push({
    path,
    query: {
      albumId: String(item.albumId ?? ''),
      mediaId: String(item.mediaId),
      creatorMemberId: String(item.creatorMemberId ?? ''),
    },
  })
}

const onCancel = async (item: MediaFavorite) => {
  try {
    await showConfirmDialog({
      title: '取消收藏',
      message: `确定取消收藏「${item.title || '该作品'}」吗？`,
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return // 用户取消
  }
  try {
    await useCancelFavorite(item.mediaId)
    showToast('已取消收藏')
    list.value = list.value.filter((row) => row.id !== item.id)
  } catch (e) {
    showToast('操作失败，请稍后重试')
  }
}
</script>

<style lang="scss" scoped>
.favorites-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.5rem 0 1rem;
}

.fav-card {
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
    cursor: pointer;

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
    font-size: 0.85rem;
    font-weight: 600;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    word-break: break-all;
    cursor: pointer;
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

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.55rem;
    padding-top: 0.55rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__time {
    color: var(--text-secondary, #999);
    font-size: 0.6rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__action {
    flex: none;
    height: 1.6rem;
    padding: 0 0.7rem;
    border: 1px solid rgba(210, 57, 49, 0.35);
    border-radius: 999px;
    background: transparent;
    color: #ee5b3f;
    font-size: 0.65rem;
    line-height: 1;

    &:active {
      opacity: 0.7;
    }
  }
}

:global(#root-body.dark) .fav-card {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);

  .fav-card__stat {
    background: rgba(255, 255, 255, 0.06);
  }

  .fav-card__footer {
    border-color: rgba(255, 255, 255, 0.08);
  }
}
</style>