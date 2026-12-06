<template>
  <div class="dynamic-page">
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
        <van-empty v-else-if="!loading" description="还没有发布过动态"/>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {showConfirmDialog, showImagePreview, showToast} from 'vant'
import {useRouter} from 'vue-router'
import {Comment, Like, Play, Share} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {useDeleteDynamic, useListDynamics} from '@/api/creation/center_tabs_api.ts'
import type {MemberDynamic} from '@/models/member_dynamic.ts'

const router = useRouter()

const PAGE_SIZE = 6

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
  router.push({
    path: '/sound/soundDetail',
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
      confirmButtonColor: '#d23931',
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
</script>

<style lang="scss" scoped>
.dynamic-page {
  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.5rem 0 1rem;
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
    background: linear-gradient(135deg, #4aa3f5, #1f6fd0);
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
    color: #d23931;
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
</style>
