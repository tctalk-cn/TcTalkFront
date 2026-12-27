<template>
  <div ref="root" class="album-card">
    <div class="album-card__header">
      <router-link class="album-card__cover"
                   :to="{ path: '/album/albumDetail', query: { albumId: album.albumId,albumCreatorMemberId:album.creatorMemberId, promoId: album.promoId } }"
                   @click="navigateToDetail">
        <van-image
            :src="album.coverUrl"
            :alt="album.albumTitle"
            style="width: 100%; height: 100%; object-fit: cover; display: block;"/>
        <button class="album-card__play" @click.prevent.stop="play" :aria-label="`播放 ${album.albumTitle}`">
          <van-icon name="play" size="0.8rem"/>
        </button>
      </router-link>
      <div class="album-card__info">
        <div class="album-card__title">{{ album.albumTitle }}</div>
        <div class="album-card__desc" v-if="album.albumDesc">{{ album.albumDesc }}</div>
        <div class="album-card__stats">
          <!-- 付费推广标识：作者买了曝光的位置，法规要求可识别，不能和「VIP/分类」混在一起 -->
          <p v-if="album.promoted" class="album-card__promo">推广</p>
          <!-- VIP 图标 -->
          <p v-if="album.paid" class="album-card__vip">
            <IconPark :icon="Vip" theme="filled" :size="12" fill="#c08a3e"/>
            <span>VIP</span>
          </p>
          <!-- 分类标签 -->
          <p v-if="album.categoryLevel1Name" class="album-card__tag">
            {{ album.categoryLevel1Name }}
          </p>
          <p v-if="showViewsCount" @click.stop="navigateToDetail">
            <IconPark :icon="Play" theme="filled" :size="11"/>
            <span>{{ useNumberFormat(Number(album.viewsCount) || 0) }}</span>
          </p>
          <p v-if="showSubscriptionCount">
            <IconPark :icon="Rss" theme="filled" :size="11"/>
            <span>{{ useNumberFormat(Number(album.subscriptionCount) || 0) }}</span>
          </p>
          <p v-if="worksText" class="album-card__ep">{{ worksText }}</p>
          <p v-if="percentText" class="album-card__rate">好评 {{ percentText }}</p>
          <p v-if="finishedText" class="album-card__finished">{{ finishedText }}</p>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { Play, Rss, Vip} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {useRouter} from 'vue-router'
import {computed, defineProps, getCurrentInstance, onBeforeUnmount, onMounted, ref} from "vue";
import {AlbumForRecallResp} from "@/models/album.ts";
import {observeExposure, trackClick} from "@/utils/behavior_tracking.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";

const router = useRouter()
const player = useAudioPlayerStore()

const props = defineProps<{
  album: AlbumForRecallResp,
  showViewsCount: Boolean,
  showSubscriptionCount: Boolean,
  scene?: string,
  position?: number,
  keyword?: string,
}>();
const root = ref<HTMLElement | null>(null);
let stopExposure: (() => void) | null = null;

const emit = defineEmits<{ (e: 'play', album: AlbumForRecallResp): void }>();

/** 集数文案：后端未透出或为 0 时不展示 */
const worksText = computed(() => (props.album.worksCount ? `共 ${props.album.worksCount} 集` : ""));
/** 好评率文案：后端口径 0~100，兼容历史 0~1 小数；无数据不展示 */
const percentText = computed(() => {
  const raw = Number(props.album.recommendPercent ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return "";
  const pct = raw > 0 && raw <= 1 ? raw * 100 : raw;
  return `${Math.round(pct)}%`;
});
/** 完结角标：仅后端明确标记完结时展示；连载中/无数据不标，避免卡片标签过满 */
const finishedText = computed(() => (props.album.finished === true ? "完结" : ""));

onMounted(() => {
  if (root.value) {
    stopExposure = observeExposure(
        root.value,
        String(props.album.albumId),
        // 后端已经按区块标好 scene/position（如 home_city 的第 3 位），优先用它，
        // 否则同一张卡片在不同区块会被统一记成 "home"，商业报表就分不清哪块真的带来付费
        props.scene || props.album.scene || "home",
        props.position || props.album.position || 1,
        props.keyword,
        props.album.creatorMemberId,
        commerceOf(props.album),
    );
  }
});
onBeforeUnmount(() => stopExposure?.());

/** 卡片上的商业维度：推广投放 ID、付费钩子、价格（分）。免费内容这些字段都为空 */
const commerceOf = (album: AlbumForRecallResp) => ({
  promoId: album.promoId,
  // hookType 由后端下发，NONE 表示免费内容——免费内容不参与转化归因，直接不传
  hookType: album.hookType && album.hookType !== "NONE" ? album.hookType : undefined,
  priceCents: album.priceCents,
});

const reportClick = () => trackClick({
  event: "MEMBER_CLICK_EVENT",
  albumId: String(props.album.albumId),
  creatorMemberId: props.album.creatorMemberId,
  scene: props.scene || props.album.scene || "home",
  position: props.position || props.album.position || 1,
  keyword: props.keyword,
  ...commerceOf(props.album),
});

const navigateToDetail = () => {
  reportClick();
  router.push({
    path: '/album/albumDetail',
    // promoId 必须跟着跳转带进详情页：详情页的付费墙曝光要归到这次投放，
    // 否则"投了 1000 次曝光带来多少付费墙 PV"就断在半路
    query: {
      albumId: props.album.albumId,
      albumCreatorMemberId: props.album.creatorMemberId,
      promoId: props.album.promoId,
    }
  })
}
const play = () => {
  reportClick();
  emit('play', props.album);
  // 父组件没有监听 play 时（首页探索位、频道页等），直接交给全局播放器，避免点了没反应
  if (!getCurrentInstance()?.vnode.props?.onPlay) {
    void player.playAlbum({
      albumId: String(props.album.albumId),
      creatorMemberId: props.album.creatorMemberId,
      title: props.album.albumTitle,
      cover: props.album.coverUrl,
    });
  }
}
</script>

<style lang="scss" scoped>

.album-card {
  display: flex;
  flex-direction: column;
  border-radius: 0.8rem;
  box-shadow: 0 0.06rem 0.4rem rgba(23, 28, 38, 0.05);
  padding: 0.55rem 0.65rem;
  margin-bottom: 0.55rem;
  background: $fc;
  overflow: hidden;

  &__header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  &__cover {
    position: relative;
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 0.55rem;
    flex-shrink: 0; /* 防止 flex 布局压缩封面 */
    overflow: hidden;
    background: #eef1f6 url('@/assets/images/tv.png') no-repeat center / 2.6rem 2.6rem;

    transition: transform 0.2s;

    &:hover {
      transform: scale(1.02);
    }
  }

  &__cover img {
    filter: saturate(1) contrast(1);
  }

  &__play {
    position: absolute;
    right: 0.22rem;
    bottom: 0.22rem;
    width: 1.25rem;
    height: 1.25rem;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgba(23, 28, 38, 0.62);
    color: #fff;
    backdrop-filter: blur(2px);
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  &__title {
    font-size: 0.84rem;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    color: #1f2b3d;
  }

  &__desc {
    margin-top: 0.22rem;
    font-size: 0.66rem;
    line-height: 1.45;
    color: #9aa4b2;
    display: -webkit-box;
    -webkit-line-clamp: 2; /* 限制显示2行 */
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 底部标签：一行内排布，超宽直接省略，绝不再换行变高 */
  &__stats {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 0.26rem;
    margin-top: 0.4rem;
    overflow: hidden;
    font-size: 0.6rem;
    color: #8d97a6;

    p {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 0.1rem;
      margin: 0;
      padding: 0.08rem 0.3rem;
      border-radius: 0.26rem;
      background: #f5f6f8;
      color: #8d97a6;
      font-size: 0.6rem;
      line-height: 1.15;
      white-space: nowrap;

      span {
        white-space: nowrap;
      }
    }
  }

  &__vip {
    background: #fdf6e9 !important;
    color: #c08a3e !important;
  }

  // 推广标：用品牌色描边而不是填充，避免抢掉标题/封面的注意力，同时能被一眼识别为商业内容
  &__promo {
    background: #fff1f0 !important;
    color: #d4380d !important;
    border: 1px solid #ffd6cc;
    padding: 0 0.22rem;
    border-radius: 0.22rem;
    font-size: 0.52rem;
    line-height: 1.5;
  }

  &__tag {
    max-width: 4.4rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 集数标签沿用 stats 底色；好评率用暖色，与普通标签区分 */
  &__rate {
    color: #ee5b3f !important;
  }

  /* 完结标：冷色底，区别于暖色好评率 */
  &__finished {
    background: #e8f4ea !important;
    color: #2e8b57 !important;
  }
}
</style>
