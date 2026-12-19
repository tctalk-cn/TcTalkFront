<template>
  <Title title="主播的其他专辑" :show-more="true"/>
  <van-grid :column-num="3" :border="false" :gutter="8" class="similar-grid">
    <van-grid-item v-for="(item) in streamerOtherAlbums" :key="item.id">
      <router-link class="similar-album-info"
                   :to='{path: "/album/albumDetail",
                     query: {albumId: item.id,albumCreatorMemberId:item.creatorMemberId}}'>
        <div class="similar-cover-image-container">
          <van-image :src="item.coverUrl" :alt="item.name"/>
        </div>
        <div class="similar-album-info-wrapper">
          <div class="similar-album-title">
            <van-text-ellipsis rows="2" :content="formatAlbumTitle(item)"/>
          </div>
        </div>
      </router-link>
    </van-grid-item>
  </van-grid>
  <Title title="收听本专辑的人也在听"/>
  <van-list
      v-model:loading="loading"
      :finished="finished"
      finished-text="没有更多了"
      @load="loadRecommendAlbumData('load')"
  >
    <van-grid :column-num="3" :border="false" :gutter="8" class="similar-grid">
      <van-grid-item v-for="(item) in similarRecommendAlbums" :key="item.albumId">
        <router-link class="similar-album-info"
                     :to='{path: "/album/albumDetail",
                     query: {albumId: item.albumId,albumCreatorMemberId:item.creatorMemberId}}'>
          <div class="similar-cover-image-container">
            <van-image :src="item.coverUrl" :alt="item.albumTitle"/>
          </div>
          <div class="similar-album-info-wrapper">
            <div class="similar-album-title">
              <van-text-ellipsis rows="2" :content="formatAlbumTitle2(item)"/>
            </div>
          </div>
        </router-link>
      </van-grid-item>
    </van-grid>
  </van-list>
</template>
<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {useAlbumStore} from "@/stores/album_store.js";
import {onMounted, ref} from "vue";
import {useRoute} from "vue-router";
import {Album, AlbumForRecallResp} from "@/models/album.js";

const {listStreamerOtherAlbums, similarRecommend} = useAlbumStore();
const similarRecommendAlbums = ref([] as AlbumForRecallResp[]);

const route = useRoute();
const albumId = route.query.albumId as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;
const streamerOtherAlbums = ref([] as Album[]);
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  pageNum: 0,
  pageSize: 6,
};
onMounted(async () => {
  streamerOtherAlbums.value = await listStreamerOtherAlbums(albumCreatorMemberId, albumId);
});


// 定义动态拼接函数
const formatAlbumTitle = (album: Album) => {
  const prefix = album.paid ? '' : '【免费】';
  return `${prefix} ${album.name ?? ''}`;
};


// 定义动态拼接函数
const formatAlbumTitle2 = (album: AlbumForRecallResp) => {
  const prefix = album.paid ? '' : '【免费】';
  return `${prefix} ${album.albumTitle ?? ''}`;
};


// 加载专辑数据
const loadRecommendAlbumData = async (type = 'refresh') => {
  if (type === 'refresh') {
    // 重置分页和状态
    searchParam.pageNum = 1;
    finished.value = false; // 确保可以重新加载更多数据
  } else {
    searchParam.pageNum++; // 加载下一页
  }

  // 开始加载数据
  loading.value = true;
  try {
    const albums = await similarRecommend(albumCreatorMemberId, albumId, searchParam.pageNum, searchParam.pageSize);
    if (type === 'refresh') {
      similarRecommendAlbums.value = albums;
    } else {
      similarRecommendAlbums.value = similarRecommendAlbums.value.concat(albums);
    }
    // 判断是否还有更多数据
    if (!albums || albums.length < searchParam.pageSize) {
      finished.value = true; // 数据已全部加载完毕
    }
  } catch (error) {
    console.error("加载数据失败：", error);
    if (type !== 'refresh') {
      searchParam.pageNum--; // 回滚页码，避免跳过页
    }
  } finally {
    // 结束加载
    loading.value = false;
    if (type === 'refresh') {
      refreshing.value = false; // 停止下拉刷新状态
    }
  }
};
</script>
<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px；三列专辑格，封面 1:1 + 两行标题 */
.similar-grid {
  padding: 0 6px 4px;

  :deep(.van-grid-item__content) {
    padding: 6px;
    background: transparent;
  }
}

.similar-album-info {
  display: flex;
  flex-direction: column;
  width: 100%;

  .similar-cover-image-container {
    flex-shrink: 0; /* 不允许压缩 */
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 12px;
    overflow: hidden;
    background-color: #eef1f5;
    background-image: url("@/assets/images/tv.png");
    background-size: 56px 56px;
    background-position: center;
    background-repeat: no-repeat;
    box-shadow: 0 2px 8px rgba(17, 35, 60, 0.08);

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }

    :deep(.van-image__img) {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .similar-album-info-wrapper {
    overflow: hidden; /* 防止内容超出 */

    .similar-album-title {
      margin-top: 6px;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1.45;
      color: #1f2329;
      align-items: center;

      :deep(.van-text-ellipsis) {
        font-size: 12.5px;
        line-height: 1.45;
      }

      :deep(.van-text-ellipsis__action) {
        font-size: 12px;
        color: #ee5b3f;
      }
    }
  }
}
</style>
