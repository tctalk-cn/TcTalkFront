<template>
  <div v-if="ads.length" class="ad-slot" :class="`ad-slot--${layout}`">
    <div
        v-for="ad in ads"
        :key="ad.id"
        class="ad-card"
        :class="{
          'ad-card--media': !!imageOf(ad) && !broken[ad.id],
          'ad-card--plain': !imageOf(ad) || broken[ad.id],
        }"
        @click="handleClick(ad)"
    >
      <div v-if="imageOf(ad) && !broken[ad.id]" class="ad-card__cover" :style="coverStyle(ad)">
        <img
            class="ad-card__img"
            :src="imageOf(ad)"
            :alt="ad.name"
            @error="broken[ad.id] = true"
        />
        <span class="ad-card__badge">{{ badgeOf(ad) }}</span>
      </div>

      <div class="ad-card__body">
        <div class="ad-card__head">
          <span v-if="!imageOf(ad) || broken[ad.id]" class="ad-card__badge ad-card__badge--inline">
            {{ badgeOf(ad) }}
          </span>
          <h3 class="ad-card__title">{{ ad.name }}</h3>
        </div>
        <p v-if="ad.contentExt" class="ad-card__desc">{{ ad.contentExt }}</p>
        <div class="ad-card__foot">
          <span class="ad-card__cta">
            了解更多
            <van-icon name="arrow" size="9"/>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref, watch} from "vue";
import {useRouter} from "vue-router";
import {fetchAdsBySlot, reportAdClick, type AdItem} from "@/api/ad/ad_api.ts";

/**
 * 通用广告位组件
 *
 * 用法：
 *   <AdSlot slot-code="home_recommend_banner" layout="banner"/>
 *   <AdSlot slot-code="home_recommend_feed" layout="feed" :limit="2"/>
 *
 * layout: banner 横幅 / card 卡片 / feed 信息流 / text 文字
 */
const props = withDefaults(defineProps<{
  slotCode: string;
  layout?: "banner" | "card" | "feed" | "text";
  limit?: number;
}>(), {
  layout: "banner",
  limit: 1,
});

const router = useRouter();
const ads = ref<AdItem[]>([]);
const broken = reactive<Record<string, boolean>>({});

const imageOf = (ad: AdItem) => {
  const content = (ad.content || "").trim();
  return /^https?:\/\//i.test(content) ? content : "";
};

const styleOf = (ad: AdItem): Record<string, string> => {
  try {
    return JSON.parse(ad.style || "{}") || {};
  } catch {
    return {};
  }
};

/** 封面比例：优先用素材宽高，异常值回落到默认比例 */
const coverStyle = (ad: AdItem) => {
  const ratio = ad.width && ad.height ? ad.width / ad.height : 0;
  if (props.layout === "banner") {
    return {aspectRatio: ratio >= 1.2 && ratio <= 6 ? `${ad.width} / ${ad.height}` : "5 / 2"};
  }
  return {aspectRatio: ratio >= 0.8 && ratio <= 2.2 ? `${ad.width} / ${ad.height}` : "16 / 9"};
};

const badgeOf = (ad: AdItem) => styleOf(ad).badge || "广告";

const load = async () => {
  ads.value = await fetchAdsBySlot(props.slotCode, props.limit);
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
</script>

<style lang="scss" scoped>
.ad-slot {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: 100%;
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
    position: absolute;
    top: 0.4rem;
    right: 0.45rem;
    padding: 0 0.34rem;
    border-radius: 0.24rem;
    font-size: 0.56rem;
    line-height: 1rem;
    letter-spacing: 0.02rem;
    color: #fff;
    background: rgba(17, 24, 39, 0.4);
    backdrop-filter: blur(2px);

    &--inline {
      position: static;
      flex-shrink: 0;
      margin-right: 0.35rem;
      color: #b45309;
      background: #fff7ed;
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
    color: #ea580c;
    background: linear-gradient(90deg, #fff2e8, #ffe8d6);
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
</style>