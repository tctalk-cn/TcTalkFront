<template>
  <div class="my-works">
    <HeaderTop go-back="true" head-title="我的作品" go-back-fallback="/creative/center/myVideo"/>

    <van-tabs v-model:active="activeType" class="type-tabs" shrink>
      <van-tab title="视频" name="video"/>
      <van-tab title="声音" name="audio"/>
    </van-tabs>

    <div class="my-works__body">
      <MediaTabList
          :media-type="activeType === 'video' ? 0 : 1"
          :empty-text="activeType === 'video' ? '还没有视频作品，去发布第一条吧' : '还没有声音作品，去发布第一条吧'"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import {ref} from "vue";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import MediaTabList from "@/views/creation/components/MediaTabList.vue";

const activeType = ref<'video' | 'audio'>('video');
</script>

<style lang="scss" scoped>
.my-works {
  min-height: 100vh;
  background: var(--body-bg, #f7f8fa);

  .type-tabs {
    :deep(.van-tabs__nav) {
      background: #fff;
    }
  }

  &__body {
    padding: 0 0.5rem;
  }
}
</style>