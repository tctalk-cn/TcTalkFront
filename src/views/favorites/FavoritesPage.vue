<template>
  <div class="favorites-page">
    <HeaderTop go-back="true" head-title="我的收藏" go-back-fallback="/member">
      <template #actions>
        <van-icon name="search" @click="goSearch"/>
      </template>
    </HeaderTop>

    <p class="favorites-page__tip">收藏的视频与声音都会出现在这里，下拉可刷新</p>

    <div class="favorites-page__body">
      <FavoritesList/>
    </div>
  </div>
</template>

<script setup lang="ts">
import {useRouter} from 'vue-router'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import FavoritesList from '@/views/creation/favorites/FavoritesList.vue'

const router = useRouter()

const goSearch = () => {
  router.push('/search')
}
</script>

<style lang="scss" scoped>
.favorites-page {
  min-height: 100vh;
  background: var(--body-bg, #f5f5f5);

  &__tip {
    margin: 0;
    padding: 0.5rem 0.6rem 0;
    color: var(--text-secondary, #999);
    font-size: 0.58rem;
    line-height: 1.5;
  }

  &__body {
    padding: 0 0.5rem;
  }
}
</style>