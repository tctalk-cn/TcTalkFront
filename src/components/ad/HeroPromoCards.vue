<template>
  <div v-if="ads.length" class="hero-cards">
    <article
        v-for="ad in ads.slice(0, limit)"
        :key="ad.id"
        class="hero-card"
        @click="handleClick(ad)"
    >
      <div class="hero-card__cover">
        <img
            v-if="imageOf(ad) && !broken[ad.id]"
            class="hero-card__img"
            :src="imageOf(ad)"
            :alt="ad.name"
            loading="lazy"
            @error="broken[ad.id] = true"
        />
        <span v-if="!imageOf(ad) || broken[ad.id]" class="hero-card__fallback" :style="fallbackStyle(ad)"/>
        <span class="hero-card__mask"/>
        <div class="hero-card__body">
          <span v-if="badgeOf(ad)" class="hero-card__badge">{{ badgeOf(ad) }}</span>
          <h3 class="hero-card__title">{{ ad.name }}</h3>
          <p v-if="ad.contentExt" class="hero-card__desc">{{ ad.contentExt }}</p>
          <span class="hero-card__cta">{{ ctaOf(ad) }}</span>
        </div>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {fetchAdsBySlot, reportAdClick, type AdItem} from "@/api/ad/ad_api.ts";
import {useVipStatus} from "@/composables/useVipStatus.ts";

/**
 * 首页首屏素材卡运营位（横向可滚动）。
 *
 * 素材图 / 标题 / 副文案 / 跳转 / 主题色全部由广告后台 `home_hero_cards` 位配置，
 * 前端横滑展示：卡片固定宽度、左右滑动，默认拉 9 条；无有效投放时整块隐藏，不占首屏。
 * 会员定向：1=会员 / 2=非会员 / 0=不限，与后台 target_member 对应。
 */
const props = withDefaults(defineProps<{
  slotCode?: string;
  limit?: number;
}>(), {
  slotCode: "home_hero_cards",
  limit: 9,
});

const router = useRouter();
const {ensure, isVip} = useVipStatus();
const ads = ref<AdItem[]>([]);
const broken = reactive<Record<string, boolean>>({});

const THEME_COLORS: Record<string, string> = {
  blue: "#ee5b3f",
  orange: "#f97316",
  red: "#e53935",
  green: "#16a34a",
  gold: "#c99a2e",
  purple: "#7c3aed",
};

const imageOf = (ad: AdItem) => {
  const content = (ad.content || "").trim();
  return /^https?:\/\//i.test(content) ? content : "";
};

const styleOf = (ad: AdItem): Record<string, any> => {
  try {
    return JSON.parse(ad.style || "{}") || {};
  } catch {
    return {};
  }
};

const badgeOf = (ad: AdItem) => styleOf(ad).badge || "";

const ctaOf = (ad: AdItem) => styleOf(ad).cta || "立即查看";

/** 无素材图时用后台配的 bg 渐变兜底，避免露出空白卡 */
const fallbackStyle = (ad: AdItem) => {
  const bg = styleOf(ad).bg;
  const theme = styleOf(ad).theme || "blue";
  return {background: typeof bg === "string" && bg ? bg : `linear-gradient(135deg, #ff7a45, ${THEME_COLORS[theme] || THEME_COLORS.blue})`};
};

const handleClick = (ad: AdItem) => {
  reportAdClick(ad.id, props.slotCode);
  const url = ad.clickUrl || "";
  if (!url) return;
  if (url.startsWith("/")) {
    router.push(url);
    return;
  }
  window.open(url, ad.targetWindow || "_blank", "noopener,noreferrer");
};

const load = async () => {
  await ensure();
  const memberType = isVip.value ? 1 : 2;
  const list = await fetchAdsBySlot(props.slotCode, props.limit, memberType);
  ads.value = Array.isArray(list) ? list.slice(0, props.limit) : [];
};

onMounted(load);
</script>

<style lang="scss" scoped>
.hero-cards {
  display: flex;
  gap: 0.5rem;
  padding: 0.1rem 0.25rem 0.4rem;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
}

.hero-card {
  flex: none;
  width: 31.5%;
  min-width: 0;
  scroll-snap-align: start;
  cursor: pointer;

  &:active .hero-card__cover {
    transform: scale(0.97);
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    overflow: hidden;
    border-radius: 0.6rem;
    box-shadow: 0 0.08rem 0.32rem rgba(23, 28, 38, 0.16);
    transition: transform 0.18s ease;
  }

  &__img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__fallback {
    position: absolute;
    inset: 0;
  }

  // 底部压深遮罩：白字压在素材图上也读得清，顶部保持素材原色
  &__mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(8, 12, 20, 0) 38%, rgba(8, 12, 20, 0.62) 100%);
  }

  &__body {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
    padding: 0.4rem 0.42rem 0.38rem;
    color: #fff;
  }

  &__badge {
    align-self: flex-start;
    padding: 0.02rem 0.28rem;
    border-radius: 0.5rem;
    background: rgba(255, 255, 255, 0.22);
    font-size: 0.5rem;
    line-height: 1.5;
  }

  &__title {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.25;
    text-shadow: 0 0.04rem 0.16rem rgba(0, 0, 0, 0.3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__desc {
    margin: 0;
    font-size: 0.54rem;
    line-height: 1.3;
    color: rgba(255, 255, 255, 0.86);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__cta {
    align-self: flex-start;
    margin-top: 0.16rem;
    padding: 0.08rem 0.42rem;
    border-radius: 999px;
    background: #fff;
    color: #ee5b3f;
    font-size: 0.54rem;
    font-weight: 600;
    line-height: 1.4;
  }
}
</style>
