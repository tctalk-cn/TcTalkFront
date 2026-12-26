<template>
  <div
      v-if="ads.length"
      class="ad-slot"
      :class="[`ad-slot--${layout}`, activeAd ? effectClass(activeAd) : '']"
      @mouseenter="paused = true"
      @mouseleave="paused = false"
  >
    <div
        class="ad-slot__viewport"
        :class="`ad-slot__viewport--${dots.length > 1 ? 'multi' : 'single'}`"
        :style="viewportStyle"
    >
      <Transition :name="transitionName">
        <!-- 横幅条：素材铺满 + 文案压在渐变遮罩上，高度锁死一条，不占首屏 -->
        <div
            v-if="activeAd && isStrip"
            :key="`strip-${activeAd.id}`"
            class="ad-strip"
            :style="stripStyle(activeAd)"
            @click="handleClick(activeAd)"
        >
          <img
              v-if="imageOf(activeAd) && !broken[activeAd.id]"
              class="ad-strip__img"
              :src="imageOf(activeAd)"
              :alt="activeAd.name"
              @error="broken[activeAd.id] = true"
          />
          <span class="ad-strip__mask"/>
          <div class="ad-strip__text">
            <div class="ad-strip__row">
              <span class="ad-strip__badge">{{ badgeOf(activeAd) }}</span>
              <span class="ad-strip__title">{{ activeAd.name }}</span>
            </div>
            <p v-if="activeAd.contentExt" class="ad-strip__desc">{{ activeAd.contentExt }}</p>
          </div>
          <span class="ad-strip__cta">
            查看
            <van-icon name="arrow" size="9"/>
          </span>
        </div>

        <div
            v-else-if="activeAd"
            :key="activeAd.id"
            class="ad-card"
            :class="{
              'ad-card--media': !!imageOf(activeAd) && !broken[activeAd.id],
              'ad-card--plain': !imageOf(activeAd) || broken[activeAd.id],
              'ad-card--left': slotLayout === 'left',
              'ad-card--textonly': slotLayout === 'text',
              [`ad-anim--${animationOf(activeAd)}`]: true,
            }"
            :style="themeStyle(activeAd)"
            @click="handleClick(activeAd)"
        >
          <div
              v-if="imageOf(activeAd) && !broken[activeAd.id]"
              class="ad-card__cover"
              :style="coverStyle()"
          >
            <img
                class="ad-card__img"
                :src="imageOf(activeAd)"
                :alt="activeAd.name"
                @error="broken[activeAd.id] = true"
            />
          </div>

          <div class="ad-card__body">
            <div class="ad-card__head">
              <span class="ad-card__badge" :class="`ad-card__badge--${badgeStyleOf(activeAd)}`">
                {{ badgeOf(activeAd) }}
              </span>
              <h3 class="ad-card__title">{{ activeAd.name }}</h3>
            </div>
            <p v-if="activeAd.contentExt" class="ad-card__desc">{{ activeAd.contentExt }}</p>
            <div class="ad-card__foot">
              <span class="ad-card__cta">
                了解更多
                <van-icon name="arrow" size="9"/>
              </span>
            </div>
          </div>
        </div>
      </Transition>

      <!-- 同广告位多条广告：轮播指示点 -->
      <div v-if="dots.length > 1" class="ad-slot__dots">
        <button
            v-for="(dot, index) in dots"
            :key="dot.id"
            type="button"
            class="ad-slot__dot"
            :class="{ 'ad-slot__dot--active': index === activeIndex }"
            :aria-label="`第 ${index + 1} 条广告`"
            @click.stop="select(index)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, reactive, ref, watch} from "vue";
import {useRouter} from "vue-router";
import {fetchAdsBySlot, reportAdClick, type AdItem} from "@/api/ad/ad_api.ts";
import {useVipStatus} from "@/composables/useVipStatus.ts";

/**
 * 通用广告位组件
 *
 * 用法：
 *   <AdSlot slot-code="home_recommend_banner" layout="banner"/>
 *   <AdSlot slot-code="home_recommend_feed" layout="feed" :limit="3"/>
 *
 * layout: banner 横幅 / card 卡片 / feed 信息流 / text 文字 / strip 横幅条
 *        （strip 给「原图就是 750×120 这类超宽横幅」的广告位用：素材铺满、文案压在遮罩上、
 *         整体只有一条固定高度，避免大图卡片把首屏挤满）
 *
 * 同一个广告位挂了多条广告时会自动轮播（默认 4s 一条，hover 暂停），
 * 轮播 / 入场动效 / 主题色 / 角标样式全部读广告的 style JSON，与管理端「投放效果」一一对应。
 */
const props = withDefaults(defineProps<{
  slotCode: string;
  layout?: "banner" | "card" | "feed" | "text" | "strip";
  limit?: number;
  /** 关掉轮播就退回纵向平铺列表 */
  carousel?: boolean;
  /** 轮播间隔，毫秒 */
  interval?: number;
}>(), {
  layout: "banner",
  limit: 3,
  carousel: true,
  interval: 4000,
});

const router = useRouter();
// 会员定向：1=会员 / 2=非会员 / 0=不限；未登录或接口异常按非会员处理，后端 0=不限的广告照常命中
const {ensure, isVip} = useVipStatus();
const ads = ref<AdItem[]>([]);
const broken = reactive<Record<string, boolean>>({});
const activeIndex = ref(0);
const paused = ref(false);
let timer: ReturnType<typeof setInterval> | null = null;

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

const activeAd = computed<AdItem | undefined>(() => ads.value[activeIndex.value]);

/** 轮播时一次只展示一条；关掉轮播或只有一条时也走同一套文案 */
const dots = computed(() =>
    props.carousel && ads.value.length > 1 ? ads.value : ads.value.slice(0, 1),
);

const transitionName = computed(() => {
  const mode = activeAd.value ? styleOf(activeAd.value).carousel : "slide";
  const allowed = ["slide", "fade", "zoom", "flip"];
  return `ad-${allowed.includes(mode) ? mode : "slide"}`;
});

const animationOf = (ad: AdItem) => {
  const anim = styleOf(ad).animation || "fade";
  return ["fade", "slide-up", "zoom", "flip", "bounce"].includes(anim) ? anim : "fade";
};

const elementLayout = (ad: AdItem) => {
  const value = styleOf(ad).layout;
  return ["left", "top", "text"].includes(value) ? value : "top";
};

/**
 * 整个广告位统一用一套版式（取首条广告的 layout）。
 * 关键：多条广告若各自 layout 不同（left/top/text），卡片结构不同→高度不同→轮播跳动。
 * 统一后所有 slide 结构一致。
 */
const slotLayout = computed(() => (ads.value.length ? elementLayout(ads.value[0]) : "top"));

/** 是否处于多条轮播（需要固定高度锁死跳动） */
const isMulti = computed(() => props.carousel && ads.value.length > 1);

/** 横幅条版式：素材当背景、文案压遮罩，不参与封面/正文的卡片布局 */
const isStrip = computed(() => props.layout === "strip");

/** 轮播时给视口固定高度：不同素材/有无图片都占同一块，彻底不跳 */
const viewportStyle = computed(() => {
  if (!isMulti.value) return {};
  const map: Record<string, string> = {
    banner: "10.5rem",
    feed: "8.5rem",
    card: "8.5rem",
    strip: "3.2rem",
    text: "3.4rem",
  };
  return {height: map[props.layout] || "8.5rem"};
});

/** 横幅条底图：没有素材时用广告自己的 bg 风格，避免出现空白条 */
const stripStyle = (ad: AdItem) => {
  const bg = styleOf(ad).bg;
  return typeof bg === "string" && bg ? {background: bg} : {};
};

const badgeStyleOf = (ad: AdItem) => {
  const value = styleOf(ad).badgeStyle;
  return ["dark", "solid", "outline"].includes(value) ? value : "dark";
};

const badgeOf = (ad: AdItem) => styleOf(ad).badge || "广告";

/** 主题色注入成 CSS 变量，角标 / CTA 按钮跟着变 */
const themeStyle = (ad: AdItem) => {
  const theme = styleOf(ad).theme || "blue";
  const color = THEME_COLORS[theme] || THEME_COLORS.blue;
  return {"--ad-theme": color};
};

const effectClass = (ad: AdItem) =>
    `ad-slot--layout-${slotLayout.value} ad-slot--badge-${badgeStyleOf(ad)}`;

/**
 * 统一封面比例：同一广告位轮播时，所有素材用同一个比例，
 * 保证多条广告切换时卡片高度一致、不再上下跳动（横幅 5:2，其余 16:9）。
 */
const unifiedCoverRatio = computed(() => (props.layout === "banner" ? "5 / 2" : "16 / 9"));

/** 封面样式：轮播固定高度时由 flex 撑满（不设比例），单条时按比例 */
const coverStyle = () => {
  return isMulti.value ? {} : {aspectRatio: unifiedCoverRatio.value};
};

const canRotate = computed(() => props.carousel && ads.value.length > 1);

const select = (index: number) => {
  activeIndex.value = index;
  restartTimer();
};

const startTimer = () => {
  stopTimer();
  if (!canRotate.value) return;
  timer = setInterval(() => {
    if (paused.value) return;
    activeIndex.value = (activeIndex.value + 1) % ads.value.length;
  }, Math.max(1500, props.interval));
};

const stopTimer = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};

const restartTimer = () => {
  if (!canRotate.value) {
    stopTimer();
    return;
  }
  startTimer();
};

const load = async () => {
  await ensure();
  const memberType = isVip.value ? 1 : 2;
  const list = await fetchAdsBySlot(props.slotCode, props.limit, memberType);
  ads.value = Array.isArray(list) ? list : [];
  if (activeIndex.value >= ads.value.length) activeIndex.value = 0;
  restartTimer();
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

watch(() => [props.slotCode, props.limit], load);
onMounted(load);
onBeforeUnmount(stopTimer);
</script>

<style lang="scss" scoped>
.ad-slot {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: 100%;
}

.ad-slot__viewport {
  position: relative;
  display: grid;
  grid-template-areas:
    'card'
    'dots';
  overflow: hidden;

  /* 轮播时进出场卡片叠在同一格，避免切换瞬间页面高度抖动 */
  > .ad-card {
    grid-area: card;
  }
}

/* 多条轮播：视口固定高度（见 viewportStyle），卡片撑满，切换时高度恒定不跳 */
.ad-slot__viewport--multi {
  .ad-card {
    height: 100%;
  }

  /* 上图下文：封面占满正文以外的剩余高度 */
  .ad-card--media:not(.ad-card--left) .ad-card__cover {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
  }

  /* 左图右文：封面按整卡高度铺满 */
  .ad-card--left .ad-card__cover {
    height: 100%;
    min-height: 0;
    max-height: none;
  }

  /* 无图 / 纯文字：正文占满，避免卡片塌陷变矮 */
  .ad-card--plain .ad-card__body {
    flex: 1 1 auto;
  }
}

/* ---------- 横幅条（strip）：素材铺满 + 文案压遮罩，只有一条固定高度 ---------- */
.ad-strip {
  position: relative;
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 3.2rem;
  border-radius: 0.62rem;
  overflow: hidden;
  background: linear-gradient(120deg, #0f766e, #14b8a6);
  box-shadow: 0 0.12rem 0.4rem rgba(17, 24, 39, 0.08);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  &:active {
    transform: scale(0.995);
  }

  &__img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* 左侧压深、右侧透明的遮罩：白字压在图上也读得清，又不把整张素材糊住 */
  &__mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(8, 12, 20, 0.66) 0%, rgba(8, 12, 20, 0.38) 46%, rgba(8, 12, 20, 0.04) 100%);
  }

  &__text {
    position: relative;
    min-width: 0;
    padding: 0.36rem 2.9rem 0.4rem 0.62rem;
    color: #fff;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.28rem;
    min-width: 0;
  }

  &__badge {
    flex: none;
    padding: 0 0.26rem;
    border-radius: 0.2rem;
    background: rgba(255, 255, 255, 0.24);
    font-size: 0.5rem;
    line-height: 0.86rem;
    letter-spacing: 0.02rem;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-shadow: 0 0.02rem 0.1rem rgba(0, 0, 0, 0.3);
  }

  &__desc {
    margin: 0.1rem 0 0;
    font-size: 0.6rem;
    line-height: 1.3;
    color: rgba(255, 255, 255, 0.86);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__cta {
    position: absolute;
    right: 0.5rem;
    bottom: 0.46rem;
    display: inline-flex;
    align-items: center;
    gap: 0.04rem;
    padding: 0 0.36rem;
    height: 1.02rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.92);
    color: #1f2937;
    font-size: 0.56rem;
    font-weight: 600;
    box-shadow: 0 0.04rem 0.2rem rgba(0, 0, 0, 0.18);
  }
}

/* 轮播指示点 */
.ad-slot__dots {
  grid-area: dots;
  display: flex;
  justify-content: center;
  gap: 0.2rem;
  padding-top: 0.32rem;
}

.ad-slot__dot {
  width: 0.22rem;
  height: 0.22rem;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(17, 24, 39, 0.18);
  transition: width 0.2s ease, background 0.2s ease;
  cursor: pointer;

  &--active {
    width: 0.6rem;
    border-radius: 0.12rem;
    background: var(--ad-theme, #ee5b3f);
  }
}

/* 卡片外观与站内专辑卡片保持一致：白底 + 圆角 + 轻投影 */
.ad-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.75rem;
  background: #fff;
  cursor: pointer;
  box-shadow: 0 0.12rem 0.4rem rgba(17, 24, 39, 0.07);
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  &:active {
    transform: scale(0.995);
    box-shadow: 0 0.06rem 0.2rem rgba(17, 24, 39, 0.1);
  }

  &__cover {
    position: relative;
    width: 100%;
    overflow: hidden;
    max-height: 11rem;
    background: linear-gradient(135deg, #eef4fd, #e2ebfa);
  }

  &__img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__badge {
    flex-shrink: 0;
    margin-right: 0.35rem;
    padding: 0 0.34rem;
    border-radius: 0.24rem;
    font-size: 0.56rem;
    line-height: 1rem;
    letter-spacing: 0.02rem;
    color: #fff;
    background: rgba(17, 24, 39, 0.4);

    &--solid {
      color: #fff;
      background: var(--ad-theme, #f97316);
      font-weight: 600;
    }

    &--outline {
      color: var(--ad-theme, #ee5b3f);
      background: transparent;
      border: 0.5px solid var(--ad-theme, #ee5b3f);
    }
  }

  &__body {
    padding: 0.55rem 0.7rem 0.6rem;
  }

  &__head {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  &__title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 0.82rem;
    font-weight: 600;
    line-height: 1.4;
    color: #1f2937;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__desc {
    margin: 0.18rem 0 0;
    font-size: 0.66rem;
    line-height: 1.45;
    color: #8a94a6;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    /* 预留两行高度：单行/双行/无描述时卡片总高一致，轮播不跳 */
    min-height: 1.92rem;
  }

  &__foot {
    display: flex;
    justify-content: flex-end;
    margin-top: 0.4rem;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0.16rem 0.5rem;
    border-radius: 0.6rem;
    font-size: 0.6rem;
    font-weight: 600;
    color: #fff;
    background: var(--ad-theme, #ea580c);
  }
}

/* 左图右文：素材在左、文案在右 */
.ad-card--left {
  flex-direction: row;
  align-items: stretch;

  .ad-card__cover {
    width: 38%;
    flex-shrink: 0;
    max-height: none;
    min-height: 4.6rem;
  }

  .ad-card__body {
    flex: 1;
    min-width: 0;
  }
}

/* 纯文字：没有素材时只留一行文案 */
.ad-card--textonly {
  .ad-card__body {
    padding: 0.45rem 0.7rem;
  }

  .ad-card__foot {
    display: none;
  }
}

/* 纯文字广告：左图右文改为一行的轻量条 */
.ad-card--plain .ad-card__body {
  padding: 0.55rem 0.7rem;
}

.ad-card--plain .ad-card__title {
  font-size: 0.8rem;
}

/* 横幅：封面在上，正文在下，比例 5:2 不抢首屏 */
.ad-slot--banner .ad-card__cover {
  border-radius: 0;
}

/* 文字位：无图、更紧凑的提示条 */
.ad-slot--text .ad-card {
  box-shadow: none;
  background: #f7f9fc;

  .ad-card__body {
    padding: 0.4rem 0.6rem;
  }

  .ad-card__title {
    font-size: 0.74rem;
    font-weight: 500;
  }

  .ad-card__desc {
    margin-top: 0.1rem;
    font-size: 0.6rem;
  }

  .ad-card__foot {
    display: none;
  }
}

/* 信息流：与横向专辑卡片对齐，去掉底部留白 */
.ad-slot--feed,
.ad-slot--card {
  .ad-card__body {
    padding-bottom: 0.5rem;
  }
}

/* ---------- 入场动效 ---------- */
.ad-anim--fade {
  animation: adFade 0.45s ease both;
}

.ad-anim--slide-up {
  animation: adSlideUp 0.45s ease both;
}

.ad-anim--zoom {
  animation: adZoom 0.45s ease both;
}

.ad-anim--flip {
  animation: adFlip 0.55s ease both;
}

.ad-anim--bounce {
  animation: adBounce 0.7s cubic-bezier(0.28, 0.84, 0.42, 1) both;
}

@keyframes adFade {
  from {
    opacity: 0;
  }
}

@keyframes adSlideUp {
  from {
    opacity: 0;
    transform: translateY(0.4rem);
  }
}

@keyframes adZoom {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
}

@keyframes adFlip {
  from {
    opacity: 0;
    transform: perspective(30rem) rotateY(35deg);
  }
}

@keyframes adBounce {
  0% {
    opacity: 0;
    transform: translateY(0.5rem);
  }

  60% {
    opacity: 1;
    transform: translateY(-0.2rem);
  }

  100% {
    transform: translateY(0);
  }
}

/* ---------- 轮播转场 ---------- */
.ad-slide-enter-active,
.ad-slide-leave-active,
.ad-fade-enter-active,
.ad-fade-leave-active,
.ad-zoom-enter-active,
.ad-zoom-leave-active,
.ad-flip-enter-active,
.ad-flip-leave-active {
  transition: opacity 0.36s ease, transform 0.36s ease;
}

.ad-slide-enter-from {
  opacity: 0;
  transform: translateX(14%);
}

.ad-slide-leave-to {
  opacity: 0;
  transform: translateX(-14%);
}

.ad-fade-enter-from,
.ad-fade-leave-to {
  opacity: 0;
}

.ad-zoom-enter-from {
  opacity: 0;
  transform: scale(0.94);
}

.ad-zoom-leave-to {
  opacity: 0;
  transform: scale(1.04);
}

.ad-flip-enter-from {
  opacity: 0;
  transform: perspective(40rem) rotateY(18deg);
}

.ad-flip-leave-to {
  opacity: 0;
  transform: perspective(40rem) rotateY(-18deg);
}
</style>