<template>
  <div class="hot-page">
    <!-- 频道说明 -->
    <div class="hot-page__hero">
      <div class="hot-page__hero-title">热点</div>
      <div class="hot-page__hero-sub">全站正在热播的内容</div>
    </div>

    <!-- 突然爆火：复用推荐页组件，自行拉取 recall 数据 -->
    <SuddenPopularRecommend/>

    <!-- 最热免费榜 -->
    <section class="hot-page__section">
      <Title title="最热免费" :show-fire="true"/>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="loadMore"
      >
        <div v-if="freeAlbums.length" class="hot-page__list">
          <AlbumCard
              v-for="(album, index) in freeAlbums"
              :key="album.albumId"
              :album="album"
              :position="index + 1"
              :show-views-count="true"
              :show-subscription-count="true"
          />
        </div>
        <van-empty v-else-if="!loading" description="暂时没有热门内容"/>
      </van-list>
    </section>

    <van-back-top/>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import Title from '@/components/common/Title.vue'
import AlbumCard from '@/components/common/AlbumCard.vue'
import SuddenPopularRecommend from '@/views/recommend/SuddenPopularRecommend.vue'
import {useHottestFreeReviewsRecommendAlbums} from '@/api/recommend/recommend_api.ts'
import {demoAlbums, withDemo} from '@/mocks/home_mock.ts'

const PAGE_SIZE = 9

const freeAlbums = ref<any[]>([])
const loading = ref(false)
const finished = ref(false)
const pageNum = ref(1)

/**
 * 搜索侧返回的是 Album（id/name/remark），AlbumCard 需要召回侧结构
 * （albumId/albumTitle/albumDesc），这里统一转换。
 */
const toCardShape = (raw: any) => ({
  ...raw,
  albumId: raw.albumId ?? raw.id,
  albumTitle: raw.albumTitle ?? raw.name,
  albumDesc: raw.albumDesc ?? raw.remark,
  categoryLevel1Name: raw.categoryLevel1Name ?? (raw.tagsName ? String(raw.tagsName).split(' ')[0] : ''),
})

const loadMore = async () => {
  try {
    const list = await withDemo(
        async () => {
          const {data} = await useHottestFreeReviewsRecommendAlbums(pageNum.value, PAGE_SIZE)
          return data?.list ?? []
        },
        () => (pageNum.value === 1 ? demoAlbums(PAGE_SIZE, 'hot') : []),
    )
    freeAlbums.value = freeAlbums.value.concat(list.map(toCardShape))
    // 不足一页即到底；演示数据只有第一页
    if (list.length < PAGE_SIZE) {
      finished.value = true
    } else {
      pageNum.value += 1
    }
  } catch (e) {
    finished.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadMore()
})
</script>

<style lang="scss" scoped>
.hot-page {
  padding: 0 0.5rem 1rem;

  > * {
    margin-bottom: 0.6rem;
  }

  &__hero {
    padding: 0.7rem 0.8rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #ff7a45 0%, #f5222d 100%);
    color: #fff;
  }

  &__hero-title {
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.3;
  }

  &__hero-sub {
    margin-top: 0.15rem;
    font-size: 0.68rem;
    opacity: 0.9;
  }

  &__section {
    padding: 0.4rem;
    background: #fff;
    border-radius: 0.8rem;
  }

  /* AlbumCard 是横向行卡片，放三列网格会被压成一列竖字，这里改成单列 */
  &__list {
    display: flex;
    flex-direction: column;

    .album-card {
      box-shadow: none;
      border-radius: 0;
      margin-bottom: 0;
      padding-left: 0.2rem;
      padding-right: 0.2rem;
    }

    .album-card + .album-card {
      border-top: 1px solid #f4f6f9;
    }
  }
}
</style>
