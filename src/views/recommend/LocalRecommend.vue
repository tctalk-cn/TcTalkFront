<template>
  <!-- 没有任何同城内容就直接不渲染，避免出现一个空标题占位 -->
  <section v-if="albumList.length" class="local-section">
    <div class="local-header">
      <div class="local-header__main">
        <span class="local-header__title">{{ title }}</span>
        <span class="local-header__badge">{{ badgeText }}</span>
      </div>
      <button
          v-if="albumList.length > VISIBLE_COUNT"
          type="button"
          class="local-header__more"
          @click="expanded = !expanded"
      >
        {{ expanded ? '收起' : '更多' }}
        <van-icon :name="expanded ? 'arrow-up' : 'arrow'" size="0.68rem"/>
      </button>
    </div>

    <!-- 默认横向滑动（一屏 3 张），「更多」展开成网格 -->
    <div class="local-scroller" :class="{ 'is-expanded': expanded }">
      <ExploreAlbumCard
          v-for="(album, index) in albumList"
          :key="album.albumId"
          :album="album"
          :position="index + 1"
          :region-label="album.regionName || city"
          scene="home_local"
          class="local-item"
      />
    </div>

    <!-- 一句话说明这批内容的口径与排序，避免用户误解"同省"也是本城；顺带给一个就近的切换入口 -->
    <p class="local-footer">
      <span class="local-footer__text">{{ footerText }}</span>
      <button class="local-footer__switch" type="button" @click="location.openPanel()">
        切换城市
        <van-icon name="arrow" size="0.52rem"/>
      </button>
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ExploreAlbumCard from '@/components/common/ExploreAlbumCard.vue'
import type { AlbumForRecallResp } from '@/models/album.ts'
import { useLocationStore } from '@/stores/location_store.ts'

/**
 * 首页「同城热门」。
 *
 * 内容口径由后端决定（见 talk-creation-center AlbumCityOpenController）：同城 = 本地创作者的作品。
 * 后端在城市内容不足时会用同省补齐，并在 localSource 里说明；这里把口径翻译成徽标，
 * 不能让用户以为「同省推荐」也是本城内容。
 */
const props = defineProps<{
  albums?: AlbumForRecallResp[]
  /** 城市短名，如「杭州」 */
  city?: string
  /** 后端召回口径：city / city+province / province / empty */
  source?: string
}>()

/** 一屏展示 3 张，超过就折叠「更多」 */
const VISIBLE_COUNT = 3
const expanded = ref(false)
/**
 * 兜底成空数组：同城召回接口失败/降级时上层可能传 undefined（或旧缓存没有 local 字段），
 * 直接对 props 取 length 会让整个首页 render 抛错白屏。
 */
const albumList = computed<AlbumForRecallResp[]>(() => props.albums ?? [])
/** 底部「切换城市」直接唤起顶部同一个城市弹层 */
const location = useLocationStore()

const title = computed(() => `${props.city || '本地'}热门`)
const badgeText = computed(() => {
  switch (props.source) {
    case 'province':
      return '同省推荐'
    case 'city+province':
      return '本地+同省'
    case 'city':
      return '本地创作者'
    default:
      return '本地内容'
  }
})

/** 底部说明：只描述事实（条数 + 排序口径），不编造"附近 3 公里"这类信息 */
const footerText = computed(() => {
  const count = albumList.value.length
  const city = props.city || '本地'
  const scope = props.source === 'province'
      ? `${city}暂无本地内容，先看看同省创作者`
      : props.source === 'city+province'
          ? `${city}本地内容不足，已补充同省节目`
          : `${city}本地创作者`
  return `${scope} · 共 ${count} 档 · 按订阅热度排序`
})
</script>

<style scoped lang="scss">
.local-section {
  padding: 0.5rem 0.45rem 0.5rem;
  background: #fff;
  border-radius: 0.8rem;
}

.local-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.05rem 0.4rem;
}

.local-header__main {
  display: flex;
  align-items: center;
  gap: 0.28rem;
  min-width: 0;
}

.local-header__title {
  font-size: 1rem;
  font-weight: 700;
  color: #212121;
  line-height: 1.3;
}

.local-header__badge {
  flex: none;
  padding: 0 0.28rem;
  border-radius: 0.24rem;
  background: rgba(238, 91, 63, 0.1);
  color: #ee5b3f;
  font-size: 0.6rem;
  font-weight: 600;
  line-height: 1.55;
}

.local-header__more {
  display: inline-flex;
  align-items: center;
  gap: 0.08rem;
  padding: 0.12rem 0.45rem;
  border: 0;
  border-radius: 999px;
  background: #f6f7f9;
  color: #8d97a6;
  font-size: 0.64rem;
  line-height: 1.4;
  cursor: pointer;

  &:active {
    background: #eef1f6;
  }
}

.local-scroller {
  display: flex;
  gap: 0.4rem;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-x: contain;
  padding-bottom: 0.1rem;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &.is-expanded {
    flex-wrap: wrap;
    overflow-x: visible;
  }
}

.local-item {
  flex: 0 0 calc((100% - 0.8rem) / 3);
  scroll-snap-align: start;
}

.local-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.3rem;
  margin: 0.32rem 0 0;
  padding: 0 0.05rem;
  font-size: 0.6rem;
  color: #a8aeb9;
  line-height: 1.5;
}

.local-footer__text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.local-footer__switch {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.04rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: #ee5b3f;
  font-size: 0.6rem;
  line-height: 1.5;
  cursor: pointer;
}
</style>
