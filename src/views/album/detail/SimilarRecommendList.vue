<template>
  <div class="similar-page">
    <!-- ① 主播的其他专辑：无数据时整块隐藏，避免留下只有标题的空区块 -->
    <section v-if="streamerOtherAlbums.length" class="similar-section">
      <header class="section-head">
        <div class="section-head__main">
          <span class="section-head__accent"/>
          <h3 class="section-head__title">主播的其他专辑</h3>
        </div>
        <!-- 「更多」跳主播主页看全部作品，原 Title 组件的 moreClick 在本页没有监听，点了没反应 -->
        <router-link class="section-head__more"
                     :to="{name: Pages.streamerDetail, query: {memberId: albumCreatorMemberId}}">
          更多
          <van-icon name="arrow" size="11"/>
        </router-link>
      </header>
      <div class="album-grid">
        <router-link v-for="item in streamerOtherAlbums" :key="item.id" class="album-card"
                     :to="{name: Pages.albumVideoList,
                     query: {albumId: item.id, albumCreatorMemberId: item.creatorMemberId}}">
          <div class="album-card__cover">
            <van-image :src="item.coverUrl" :alt="item.name"/>
            <span class="album-card__badge" :class="item.paid ? 'is-paid' : 'is-free'">
              {{ item.paid ? '付费' : '免费' }}
            </span>
          </div>
          <p class="album-card__title">
            <van-text-ellipsis rows="2" :content="item.name ?? ''"/>
          </p>
        </router-link>
      </div>
    </section>

    <!-- ② 相似推荐：van-list 只负责触底分页，网格用同一套样式保证两块对齐 -->
    <section class="similar-section">
      <header class="section-head">
        <div class="section-head__main">
          <span class="section-head__accent"/>
          <h3 class="section-head__title">收听本专辑的人也在听</h3>
        </div>
      </header>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          :finished-text="similarRecommendAlbums.length ? '已经到底啦' : ''"
          @load="loadRecommendAlbumData('load')"
      >
        <div class="album-grid">
          <router-link v-for="item in similarRecommendAlbums" :key="item.albumId" class="album-card"
                       :to="{name: Pages.albumVideoList,
                       query: {albumId: item.albumId, albumCreatorMemberId: item.creatorMemberId}}">
            <div class="album-card__cover">
              <van-image :src="item.coverUrl" :alt="item.albumTitle"/>
              <span class="album-card__badge" :class="item.paid ? 'is-paid' : 'is-free'">
                {{ item.paid ? '付费' : '免费' }}
              </span>
            </div>
            <p class="album-card__title">
              <van-text-ellipsis rows="2" :content="item.albumTitle ?? ''"/>
            </p>
          </router-link>
        </div>
      </van-list>
      <!-- 首屏就无推荐时给个明确空态，别让页面只剩一个标题 -->
      <van-empty v-if="finished && !similarRecommendAlbums.length"
                 image-size="64" description="暂时没有相似专辑"/>
    </section>
  </div>
</template>
<script setup lang="ts">
import {useAlbumStore} from "@/stores/album_store.js";
import {onMounted, ref} from "vue";
import {useRoute} from "vue-router";
import {Album, AlbumForRecallResp} from "@/models/album.js";
import {Pages} from "@/router/pages";

const {listStreamerOtherAlbums, similarRecommend} = useAlbumStore();
const similarRecommendAlbums = ref([] as AlbumForRecallResp[]);

const route = useRoute();
// 父组件 <RouterView :key="albumId"/> 会在换专辑时重建本组件，所以这里取常量即可
const albumId = route.query.albumId as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;
const streamerOtherAlbums = ref([] as Album[]);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  pageNum: 0,
  pageSize: 6,
};
onMounted(async () => {
  streamerOtherAlbums.value = await listStreamerOtherAlbums(albumCreatorMemberId, albumId);
});

// 加载专辑数据：type=load 为触底翻页，pageNum 从 0 起，首次自增到 1
const loadRecommendAlbumData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.pageNum = 1;
    finished.value = false;
  } else {
    searchParam.pageNum++;
  }

  loading.value = true;
  try {
    const albums = await similarRecommend(albumCreatorMemberId, albumId, searchParam.pageNum, searchParam.pageSize);
    if (type === 'refresh') {
      similarRecommendAlbums.value = albums;
    } else {
      similarRecommendAlbums.value = similarRecommendAlbums.value.concat(albums);
    }
    if (!albums || albums.length < searchParam.pageSize) {
      finished.value = true;
    }
  } catch (error) {
    console.error("加载数据失败：", error);
    if (type !== 'refresh') {
      searchParam.pageNum--; // 回滚页码，避免跳过页
    }
  } finally {
    loading.value = false;
  }
};
</script>
<style lang="scss" scoped>
/* 与专辑详情页头部同一套设计语言：品牌橙点缀 + 白卡 + 浅灰分区带，统一用 px */
.similar-page {
  background: $surface;
  padding-bottom: 12px;
}

.similar-section {
  padding: 16px 14px 6px;

  // 两块之间用与页面底色一致的浅灰带分隔，比原来挤在一起更清楚
  & + & {
    border-top: 8px solid $page-bg;
  }
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;

  &__main {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  &__accent {
    flex: none;
    width: 3px;
    height: 14px;
    margin-right: 8px;
    border-radius: 2px;
    background: $brand-gradient;
  }

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.3;
    color: $ink-900;
  }

  &__more {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: 8px;
    font-size: 12px;
    color: $ink-400;
    text-decoration: none;
  }
}

// 自己用 grid 排版：van-grid-item 自带的 content padding 会让卡片间距和内边距不受控
.album-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px 10px;
}

.album-card {
  display: block;
  min-width: 0;
  color: inherit;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;

  &:active .album-card__cover {
    transform: scale(0.97);
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 12px;
    overflow: hidden;
    background: $surface-sunken url("@/assets/images/tv.png") center / 48px 48px no-repeat;
    box-shadow: 0 3px 10px rgba(31, 35, 41, 0.08);
    transition: transform 0.15s ease;

    :deep(.van-image),
    :deep(.van-image__img) {
      display: block;
      width: 100%;
      height: 100%;
    }

    :deep(.van-image__img) {
      object-fit: cover;
    }
  }

  // 免费/付费做成封面角标，不再把【免费】拼进标题文字里造成换行参差
  &__badge {
    position: absolute;
    top: 6px;
    left: 6px;
    padding: 2px 6px;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 600;
    line-height: 1.4;
    color: #fff;

    &.is-free {
      background: rgba(238, 91, 63, 0.9);
    }

    &.is-paid {
      background: rgba(31, 35, 41, 0.62);
    }
  }

  &__title {
    margin: 7px 1px 0;
    min-height: 36px; // 固定两行高度，标题一行/两行时卡片底部都对齐
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.45;
    color: $ink-900;

    :deep(.van-text-ellipsis) {
      font-size: 12.5px;
      line-height: 1.45;
    }
  }
}

:deep(.van-list__finished-text) {
  padding: 14px 0 4px;
  font-size: 11px;
  color: $ink-400;
}
</style>
