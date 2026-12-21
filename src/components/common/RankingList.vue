<template>
  <div class="ranking-list-container">
    <Title :title="title" :show-more="showMore"
           :show-award="showAward"
           :show-balloon="showBalloon"
           :show-fire="showFire"
           :show-music="showMusic"
           :show-hot="showHot"
           :show-good="showGood"
           :show-new="showNew"
           @more-click="openBoard"
    />
    <div v-for="(item,index) in rankingDataList"
         :key="item.id"
         :title="item.name">
      <router-link class="ranking-album-info"
                   :to='{path: "/album/albumDetail", query: {albumId: item.id,albumCreatorMemberId:item.creatorMemberId}}'>
        <div class="ranking-sort" :class="{ 'ranking-sort--top': index < 3 }">
          {{ index + 1 }}
        </div>
        <div class="ranking-cover-image-container">
          <van-image :src="item.coverUrl" :alt="item.name"/>
        </div>
        <div class="ranking-album-info-wrapper">
          <div>
            <p>{{ item.name }}</p>
          </div>
          <div>
            <p class="ranking-category">{{ item.categoryLevel1Name || item.creatorNickname || '有声节目' }}</p>
          </div>
          <div class="ranking-actions">
            <van-tag plain color="#f6f5f2" text-color="#7d766c" round class="ranking-actions__tag">
              {{ index < 3 ? '神仙作品' : '好评如潮' }}
            </van-tag>
            <!-- 播放量单独成组：图标和数字要贴在一起，但整组要跟前面的标签拉开距离 -->
            <span class="ranking-plays">
              <span class="icon-play"/>
              <span class="play-count">{{ formatCount(item.viewsCount) }}</span>
            </span>
          </div>
        </div>
      </router-link>
    </div>
  </div>
</template>
<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {Album} from "@/models/album.ts";
import {useRouter} from "vue-router";
import {formatCount} from "@/utils/number.ts";

const props = defineProps<{
  title: string,
  rankingDataList?: Album[],
  showPlay?: boolean,
  showArrow?: boolean,
  showMore?: boolean,
  showAward?: boolean,
  showBalloon?: boolean,
  showMusic?: boolean,
  showHot?: boolean,
  showFire?: boolean,
  showGood?: boolean,
  showNew?: boolean,
  /** 榜单标识（recommend/children/music/popular/latest/mostPositive/hottestFree），「更多」按它跳到完整榜单页 */
  boardType?: string,
}>()

const router = useRouter();

/** 点击「更多」：进入该榜单的完整列表页；未配置 boardType 时保持无跳转，避免跳到错误榜单 */
const openBoard = () => {
  if (!props.boardType) return;
  router.push({path: `/ranking/${props.boardType}`});
};
</script>

<style lang="scss" scoped>
.ranking-list-container {
  width: 100%; /* 父容器自适应宽度 */
  height: 21rem;
  padding: 0 0.5rem; /* 添加适当的内边距 */
  background: #FFFFFF;
  border-radius: 0.8rem;
  box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 0, 0.1);
  overflow-y: auto; /* 允许垂直滚动 */
  scrollbar-width: thin; /* 对 Firefox 设置窄滚动条 */
  scrollbar-color: rgba(0, 0, 0, 0.2) transparent; /* 滚动条颜色 */

  .ranking-album-info {
    display: flex; /* 主容器使用 Flex 布局 */
    align-items: center; /* 子元素垂直居中 */
    padding: 0.2rem 0.4rem;
    flex-wrap: nowrap; /* 防止子元素换行 */

    .ranking-sort {
      flex-shrink: 0; /* 不允许压缩 */
      width: 1.6rem;
      line-height: 1.6rem;
      text-align: center;
      color: #999999;
      font-size: 1rem;

      &--top {
        width: 1.4rem;
        height: 1.4rem;
        margin: 0 auto;
        border-radius: 50%;
        background: #f2f1ee;
        color: #6f6b64;
        font-size: 0.9rem;
        line-height: 1.4rem;
      }
    }

    .ranking-cover-image-container {
      flex-shrink: 0; /* 不允许压缩 */
      width: 5rem;
      height: 5rem;
      border-radius: 0.8rem;
      overflow: hidden;
      background-color: #e7e7e7;
      background-image: url("@/assets/images/tv.png");
      background-size: 5rem 5rem;
      background-position: center;
      background-repeat: no-repeat;
      margin-left: 0.4rem; /* 增加间距 */

      img {
        filter: saturate(1) contrast(1);
      }
    }

    .ranking-album-info-wrapper {
      flex: 1; /* 占据剩余空间 */
      display: flex;
      flex-direction: column; /* 内容垂直排列 */
      justify-content: center; /* 垂直居中 */
      overflow: hidden; /* 防止内容超出 */
      padding: 0 0.5rem;


      p {
        height: 1.15rem;
        line-height: 1.15rem;
        overflow: hidden;
        font-size: 0.9rem;
        font-weight: 400;
        color: #212121;
        display: flex;
        align-items: center;
        justify-content: space-between;
        word-break: break-all;
        width: 100%;
        margin: 0;
      }


      .ranking-category {
        height: 1.25rem;
        line-height: 1.25rem;
        font-size: 0.8rem;
        color: #999999;
        vertical-align: middle;
      }

      /* 第三行：标签 + 播放量，横向用 flex + gap 排布，避免标签边缘贴住播放图标 */
      .ranking-actions {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-top: 0.18rem;
        color: #999999;
        min-width: 0;

        &__tag {
          flex: none;
          padding: 0.1rem 0.3rem;
          font-size: 0.62rem;
          line-height: 1.1;
        }
      }

      .ranking-plays {
        display: inline-flex;
        align-items: center;
        gap: 0.2rem;
        flex: none;
        color: #8a8a8a;
      }

      .ranking-tags {
        font-size: 0.75rem;
        font-weight: bold;
        margin-right: 0.2rem;
      }

      .icon-play {
        flex: none;
        width: 0.8rem;
        height: 0.7rem;
        background-size: 100% 100%;
        background-position: left center;
        background-repeat: no-repeat;
        background-image: url("@/assets/images/ico-play.png");

        // 全局 iconfont.css 中的 .icon-play::before 会注入一个 content 字形，
        // 该字形在正文字体里是缺失字形（灰色方块），叠加在背景图标右侧形成“阴影”，此处清除
        &::before {
          content: none;
          display: none;
        }
      }

      .play-count {
        font-size: 0.68rem;
        line-height: 1;
        color: #8a8a8a;
        white-space: nowrap;
      }
    }
  }

}
.ranking-list-container::-webkit-scrollbar {
  width: 0.1rem; /* 滚动条宽度 */
}

.ranking-list-container::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2); /* 滚动条滑块颜色 */
  border-radius: 0.1rem; /* 滚动条滑块圆角 */
}

.ranking-list-container::-webkit-scrollbar-track {
  background: transparent; /* 滚动条轨道背景 */
}

</style>
