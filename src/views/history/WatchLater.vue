<template>
  <div class="watch-later">
    <HeaderTop go-back="true" head-title="稍后再看" go-back-url="/member">
      <template #actions>
        <van-icon v-if="records.length" name="delete-o" @click="clearAll"/>
      </template>
    </HeaderTop>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          :finished-text="records.length ? '没有更多了' : ''"
          :immediate-check="false"
          @load="loadMore"
      >
        <div v-if="records.length" class="watch-later__list">
          <SwipeCell v-for="item in records" :key="item.id" class="watch-later__cell">
            <div class="watch-later__item" @click="goPlay(item)">
              <div class="watch-later__cover">
                <van-image :src="item.mediaCoverUrl" fit="cover"/>
                <span class="watch-later__play"><van-icon name="play" size="9"/></span>
              </div>
              <div class="watch-later__main">
                <p class="watch-later__title">{{ item.mediaTitle || '未命名作品' }}</p>
                <p class="watch-later__meta">{{ timeText(item) }} 加入 · 点击继续收听</p>
              </div>
              <van-icon name="arrow" class="watch-later__arrow"/>
            </div>
            <template #right>
              <button type="button" class="watch-later__remove" @click="removeOne(item)">移除</button>
            </template>
          </SwipeCell>
        </div>

        <van-empty v-else-if="!loading" description="稍后再看还是空的，去听听吧">
          <van-button round type="primary" size="small" @click="goHome">去首页逛逛</van-button>
        </van-empty>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {SwipeCell, showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useRemoveWatchLater, useWatchLaterList, type WatchLaterItem} from '@/api/member/watch_later_api.ts'
import {formatDate} from '@/utils/date.ts'

const PAGE_SIZE = 20

const router = useRouter()
const records = ref<WatchLaterItem[]>([])
// 游标为列表记录 id，首次拉最新一页
const cursor = ref('0')
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const timeText = (item: WatchLaterItem) => {
  const raw = item.createTime
  const date = raw ? new Date(raw) : null
  if (!date || isNaN(date.getTime())) return ''
  const now = new Date()
  return date.toDateString() === now.toDateString()
      ? formatDate(date, 'hh:mm')
      : formatDate(date, 'MM-dd')
}

const loadMore = async () => {
  if (finished.value) {
    loading.value = false
    return
  }
  try {
    const {data} = await useWatchLaterList(cursor.value, PAGE_SIZE)
    const list = data?.list ?? []
    records.value = cursor.value === '0' ? list : records.value.concat(list)
    if (list.length < PAGE_SIZE) {
      finished.value = true
    } else {
      cursor.value = String(list[list.length - 1]?.id ?? '0')
    }
  } catch (e) {
    finished.value = true
    showToast('稍后再看加载失败，请稍后重试')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const reload = () => {
  records.value = []
  cursor.value = '0'
  finished.value = false
  loading.value = true
  loadMore()
}

const onRefresh = () => {
  refreshing.value = true
  finished.value = false
  cursor.value = '0'
  loadMore()
}

const removeLocal = (mediaIds: string[]) => {
  records.value = records.value.filter(item => !mediaIds.includes(String(item.mediaId)))
}

const removeOne = async (item: WatchLaterItem) => {
  try {
    await useRemoveWatchLater([item.mediaId])
    removeLocal([String(item.mediaId)])
    showToast('已移除')
  } catch (e) {
    showToast('移除失败，请稍后重试')
  }
}

const clearAll = async () => {
  try {
    await showConfirmDialog({
      title: '清空稍后再看',
      message: '确定清空当前已加载的稍后再看吗？该操作不可恢复。',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  const ids = records.value.map(item => String(item.mediaId))
  try {
    await useRemoveWatchLater(ids)
    records.value = []
    showToast('已清空')
  } catch (e) {
    showToast('清空失败，请稍后重试')
  }
}

const goPlay = (item: WatchLaterItem) => {
  router.push({
    path: '/sound/soundDetail',
    query: {
      mediaId: String(item.mediaId),
      albumId: String(item.albumId ?? ''),
    },
  })
}

const goHome = () => router.push('/home/recommend')

onMounted(reload)
</script>

<style lang="scss" scoped>
.watch-later {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f5f5);

  &__list {
    padding: 0.2rem 0.5rem 0.6rem;
  }

  &__cell {
    margin-bottom: 0.35rem;
    border-radius: 0.6rem;
    overflow: hidden;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.5rem 0.6rem;
    background: var(--module-bg, #fff);
    cursor: pointer;

    &:active {
      opacity: 0.85;
    }
  }

  &__cover {
    position: relative;
    flex: none;
    width: 2.9rem;
    height: 2.9rem;
    border-radius: 0.45rem;
    overflow: hidden;
    background: #e7e7e7;

    :deep(.van-image),
    :deep(img) {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__play {
    position: absolute;
    right: 0.15rem;
    bottom: 0.15rem;
    width: 0.95rem;
    height: 0.95rem;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    color: var(--text, #222);
    font-size: 0.76rem;
    font-weight: 600;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    margin: 0.18rem 0 0;
    color: var(--text-secondary, #999);
    font-size: 0.56rem;
  }

  &__arrow {
    flex: none;
    color: #c8c9cc;
    font-size: 0.8rem;
  }

  &__remove {
    height: 100%;
    width: 3.2rem;
    border: 0;
    background: #ee5b3f;
    color: #fff;
    font-size: 0.68rem;
  }
}
</style>
