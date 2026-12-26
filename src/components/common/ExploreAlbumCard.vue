<template>
  <!-- 整卡可点：封面、标题、标签区域都走同一个详情链接，避免只有封面能点 -->
  <router-link class="explore-card" :to="detailLink" @click="reportClick">
    <div class="explore-card__cover">
      <van-image :src="album.coverUrl" :alt="album.albumTitle" fit="cover" class="explore-card__img"/>
      <!-- 地区角标：同城召回时才传，用来区分「本地」和「同省补齐」的内容 -->
      <span v-if="regionLabel" class="explore-card__region">
        <van-icon name="location" size="0.5rem"/>{{ regionLabel }}
      </span>
      <button class="explore-card__play" @click.prevent.stop="play" :aria-label="`播放 ${album.albumTitle}`">
        <van-icon name="play" size="0.7rem"/>
      </button>
      <span v-if="album.paid" class="explore-card__vip">VIP</span>
    </div>
    <div class="explore-card__body">
      <!-- 标题固定两行：单行会被截得太短（“普…”），两行能容纳大部分有声专辑名 -->
      <div class="explore-card__title">{{ album.albumTitle }}</div>
      <!-- 作者昵称：仅宽屏族父级通过 showAuthor 开启，其余族不渲染该行 -->
      <div class="explore-card__author" v-if="showAuthor && album.creatorNickname">{{ album.creatorNickname }}</div>
      <div class="explore-card__sub" v-if="worksText || percentText || finishedText">
        <span v-if="worksText" class="explore-card__works">{{ worksText }}</span>
        <span v-if="percentText" class="explore-card__rate">好评 {{ percentText }}</span>
        <span v-if="finishedText" class="explore-card__finished">{{ finishedText }}</span>
      </div>
      <div class="explore-card__meta">
        <span class="explore-card__tag">{{ album.categoryLevel1Name || '有声节目' }}</span>
        <span class="explore-card__views">
          <IconPark :icon="Play" theme="filled" :size="10"/>
          {{ useNumberFormat(Number(album.viewsCount) || 0) }}
        </span>
      </div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
import {computed} from "vue";
import {Play} from "@icon-park/vue-next";
import IconPark from "@/components/common/IconPark.vue";
import {useNumberFormat} from "@/utils/number.ts";
import {AlbumForRecallResp} from "@/models/album.ts";
import {trackClick} from "@/utils/behavior_tracking.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";

const props = defineProps<{
  album: AlbumForRecallResp,
  /** 曝光/点击埋点的坑位序号，从 1 开始 */
  position?: number,
  scene?: string,
  /** 封面左上角的地区标签（如「杭州」）；不传就不显示，普通召回位保持干净 */
  regionLabel?: string,
  /** 是否展示作者昵称行：仅宽屏族（历史/教育/财经/科技）开启，其余族保持干净 */
  showAuthor?: boolean,
}>();

const player = useAudioPlayerStore();

/** 集数文案：后端未透出或为 0 时不展示 */
const worksText = computed(() => (props.album.worksCount ? `共 ${props.album.worksCount} 集` : ""));
/** 好评率文案：后端口径 0~100，兼容历史 0~1 小数；无数据不展示 */
const percentText = computed(() => {
  const raw = Number(props.album.recommendPercent ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return "";
  const pct = raw > 0 && raw <= 1 ? raw * 100 : raw;
  return `${Math.round(pct)}%`;
});
/** 完结角标：仅明确完结时展示；连载中/无数据不标 */
const finishedText = computed(() => (props.album.finished === true ? "完结" : ""));

const detailLink = computed(() => ({
  path: "/album/albumDetail",
  query: {albumId: props.album.albumId, albumCreatorMemberId: props.album.creatorMemberId},
}));

/** 点击埋点：失败不阻断跳转，埋点异常不应该让用户点了没反应 */
const reportClick = () => {
  try {
    trackClick({
      event: "MEMBER_CLICK_EVENT",
      albumId: String(props.album.albumId),
      creatorMemberId: props.album.creatorMemberId,
      scene: props.scene || "home_explore",
      position: props.position || 1,
    });
  } catch (e) {
    console.warn("explore card track failed", e);
  }
};

/** 封面右下角播放入口：只想试听时不必进详情页 */
const play = () => {
  reportClick();
  void player.playAlbum({
    albumId: String(props.album.albumId),
    creatorMemberId: props.album.creatorMemberId,
    title: props.album.albumTitle,
    cover: props.album.coverUrl,
    creator: props.album.categoryLevel1Name,
  });
};
</script>

<style lang="scss" scoped>
.explore-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0.4rem;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 0.06rem 0.4rem rgba(23, 28, 38, 0.06);
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: #fafbfc;
  }

  /* 文字列：纵向排列，横版时与封面左右分栏 */
  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  /* 作者昵称：仅宽屏族开启，单行省略，弱化处理 */
  &__author {
    margin-top: 0.12rem;
    font-size: 0.58rem;
    line-height: 1.3;
    color: #8b857d;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 0.5rem;
    overflow: hidden;
    background: #eef1f6 url("@/assets/images/tv.png") no-repeat center / 2rem 2rem;

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }

    .explore-card__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__play {
    position: absolute;
    right: 0.16rem;
    bottom: 0.16rem;
    width: 1.05rem;
    height: 1.05rem;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgba(79, 79, 74, 0.82);
    color: #fff;
    backdrop-filter: blur(2px);
  }

  &__vip {
    position: absolute;
    left: 0.16rem;
    top: 0.16rem;
    padding: 0.04rem 0.2rem;
    border-radius: 0.24rem;
    background: rgba(255, 255, 255, 0.9);
    color: #c08a3e;
    font-size: 0.52rem;
    line-height: 1.4;
    font-weight: 600;
  }

  // 地区角标放封面左下角：右上角是播放键、左上角可能被 VIP 标占用
  &__region {
    position: absolute;
    left: 0.16rem;
    bottom: 0.16rem;
    display: inline-flex;
    align-items: center;
    gap: 0.03rem;
    max-width: calc(100% - 1.5rem);
    padding: 0.03rem 0.18rem;
    border-radius: 0.24rem;
    background: rgba(17, 24, 39, 0.56);
    color: #fff;
    font-size: 0.52rem;
    line-height: 1.5;
    backdrop-filter: blur(2px);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__title {
    margin-top: 0.34rem;
    /* 固定两行，避免不同长度标题把卡片撑得一高一低 */
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
    min-height: 1.9rem;
    font-size: 0.72rem;
    line-height: 1.32;
    font-weight: 600;
    color: #1f2b3d;
    word-break: break-all;
  }

  /* 集数 / 好评率行：标题下、播放数上一行，缺数据不占行 */
  &__sub {
    margin-top: 0.16rem;
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.56rem;
    color: #8b857d;
  }

  &__rate {
    color: #ee5b3f;
  }

  &__finished {
    color: #2e8b57;
  }

  &__meta {
    margin-top: 0.24rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.2rem;
    overflow: hidden;
    font-size: 0.56rem;
    color: #8b857d;
  }

  &__tag {
    flex: 0 1 auto;
    min-width: 0;
    padding: 0.06rem 0.26rem;
    border-radius: 0.26rem;
    background: #f6f5f2;
    color: #7d766c;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__views {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    white-space: nowrap;
    color: #8a8a84;
  }
}
</style>
