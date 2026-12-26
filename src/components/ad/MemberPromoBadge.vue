<template>
  <div
      v-if="ad"
      class="member-promo"
      :style="themeStyle"
      @click="handleClick"
  >
    <span class="member-promo__crown">👑</span>
    <span class="member-promo__text">
      <span class="member-promo__title">{{ ad.name }}</span>
      <span v-if="ad.contentExt" class="member-promo__desc">{{ ad.contentExt }}</span>
    </span>
    <van-icon name="arrow" size="0.6rem" class="member-promo__arrow"/>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {fetchAdsBySlot, reportAdClick, type AdItem} from "@/api/ad/ad_api.ts";
import {useVipStatus} from "@/composables/useVipStatus.ts";

/**
 * 首页分区标题右侧的会员活动角标。
 *
 * 数据来自专用广告位 `home_member_promo`：后端按会员定向（1=会员看续费/特惠，2=非会员看开通引导）
 * 过滤，素材、跳转链接、角标文案都在运营后台配置；无有效投放时整块隐藏，不占标题行位置。
 */
const props = withDefaults(defineProps<{
  slotCode?: string;
}>(), {
  slotCode: "home_member_promo",
});

const router = useRouter();
const {ensure, isVip} = useVipStatus();
const ad = ref<AdItem | undefined>(undefined);

/** 金色会员主题，与站内会员页保持一致 */
const themeStyle = computed(() => ({"--promo-theme": "#c99a2e"}));

const load = async () => {
  await ensure();
  const memberType = isVip.value ? 1 : 2;
  const list = await fetchAdsBySlot(props.slotCode, 1, memberType);
  ad.value = Array.isArray(list) && list.length ? list[0] : undefined;
};

const handleClick = () => {
  if (!ad.value) return;
  reportAdClick(ad.value.id, props.slotCode);
  const url = ad.value.clickUrl || "";
  if (!url) return;
  if (url.startsWith("/")) {
    router.push(url);
    return;
  }
  window.open(url, ad.value.targetWindow || "_blank", "noopener,noreferrer");
};

onMounted(load);
</script>

<style lang="scss" scoped>
.member-promo {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  max-width: 60%;
  padding: 0.26rem 0.55rem;
  border-radius: 999px;
  background: linear-gradient(120deg, #f7e7c4, #f3d99a);
  color: #7a5a12;
  font-size: 0.66rem;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }

  &__crown {
    flex: none;
    font-size: 0.72rem;
  }

  &__text {
    display: inline-flex;
    align-items: baseline;
    gap: 0.25rem;
    min-width: 0;
  }

  &__title {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__desc {
    color: rgba(122, 90, 18, 0.72);
    font-size: 0.58rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__arrow {
    flex: none;
    color: rgba(122, 90, 18, 0.72);
  }
}
</style>
