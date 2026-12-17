<template>
  <div class="my-votes">
    <HeaderTop head-title="我的投票" goBack="true"/>

    <van-pull-refresh v-model="refreshing" @refresh="reload">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadMore"
      >
        <div class="vote-list">
          <div
              v-for="item in list"
              :key="item.id"
              class="vote-item"
              @click="goMedia(item)"
          >
            <img class="vote-item__cover" :src="item.coverUrl || nofaceImage" alt=""/>
            <div class="vote-item__body">
              <p class="vote-item__title">{{ item.mediaTitle || `声音#${item.mediaId}` }}</p>
              <p class="vote-item__album">{{ item.albumName || '未归属专辑' }}</p>
              <div class="vote-item__meta">
                <span class="vote-item__option">{{ item.optionLabel || optionLabelOf(item.optionKey) }}</span>
                <span class="vote-item__date">{{ item.voteDate }}</span>
              </div>
            </div>
          </div>
        </div>

        <van-empty v-if="finished && !list.length" image="default" description="还没有投过票，去声音详情页支持喜欢的作者吧"/>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {ref} from 'vue'
import {showToast} from 'vant'
import {useRouter} from 'vue-router'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useMyVotes, type MyVoteRecord} from '@/api/creation/vote_api.ts'
import nofaceImage from '@/assets/images/noface.gif'

const router = useRouter()

const list = ref<MyVoteRecord[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const page = ref(0)
const PAGE_SIZE = 10

// 选项文案兜底：历史流水按当时文案展示，缺失时用当前口径
const optionLabelOf = (key: string) => {
  if (key === 'GREAT') return '主播讲得真好'
  if (key === 'NEXT') return '求更新下一集'
  if (key === 'USEFUL') return '内容干货满满'
  return '已投票'
}

const fetchPage = async (reset = false) => {
  try {
    const next = reset ? 1 : page.value + 1
    const {data} = await useMyVotes(next, PAGE_SIZE)
    const rows = data?.list ?? []
    list.value = reset ? rows : list.value.concat(rows)
    page.value = next
    const total = Number(data?.total ?? 0)
    if (rows.length < PAGE_SIZE || list.value.length >= total) {
      finished.value = true
    }
  } catch (e) {
    finished.value = true
    if (reset) showToast('投票记录加载失败')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadMore = () => {
  if (finished.value) {
    loading.value = false
    return
  }
  fetchPage(false)
}

const reload = () => {
  page.value = 0
  finished.value = false
  loading.value = true
  fetchPage(true)
}

const goMedia = (item: MyVoteRecord) => {
  router.push({
    path: '/sound/audioDetail',
    query: {
      mediaId: String(item.mediaId),
      creatorMemberId: String(item.creatorMemberId),
      albumId: item.albumId ? String(item.albumId) : undefined,
    },
  })
}
</script>

<style scoped lang="scss">
.my-votes {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 1rem;
}

.vote-list {
  padding: 0.35rem 0.8rem 0;
}

.vote-item {
  display: flex;
  gap: 0.65rem;
  padding: 0.7rem;
  margin-bottom: 0.55rem;
  background: #fff;
  border-radius: 0.7rem;

  &__cover {
    width: 3.1rem;
    height: 3.1rem;
    border-radius: 0.55rem;
    object-fit: cover;
    background: #f2f3f5;
    flex-shrink: 0;
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  &__title {
    margin: 0 0 0.2rem;
    font-size: 0.84rem;
    font-weight: 600;
    color: #1f2329;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
  }

  &__album {
    margin: 0;
    font-size: 0.7rem;
    color: #8a8f99;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.35rem;
  }

  &__option {
    padding: 0.1rem 0.4rem;
    border-radius: 0.5rem;
    font-size: 0.66rem;
    color: #c0571a;
    background: #fff2e4;
  }

  &__date {
    font-size: 0.66rem;
    color: #b3b7bd;
  }
}
</style>
