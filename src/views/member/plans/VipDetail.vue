<template>
  <div class="vip-detail-container" :class="`theme-${categoryTheme}`">
    <div v-if="loading" class="plan-loading">
      <van-loading size="20px">加载中…</van-loading>
    </div>

    <template v-else-if="memberPlans.length">
      <!-- 方案卡片：手机端左右滑动 -->
      <swiper
          class="plan-swiper"
          :slides-per-view="1.15"
          :space-between="12"
          :centered-slides="true"
          :loop="false"
          :speed="360"
          @swiper="onSwiper"
          @slideChange="onSlideChange"
      >
        <swiper-slide
            v-for="(plan, index) in memberPlans"
            :key="plan.memberPlan?.id || index"
            class="plan-item"
        >
          <div
              class="card"
              :class="{ 'card-active': index === activeIndex }"
              @click="onCardClick(index)"
          >
            <div class="card-meta">
              <span v-if="shouldShowType(plan.memberPlan)" class="plan-type">{{ plan.memberPlan.planType }}</span>
              <span v-if="index === activeIndex" class="card-flag">已选</span>
            </div>

            <div class="plan-name">{{ plan.memberPlan.planName }}</div>

            <div class="price-row">
              <span class="price-symbol">￥</span>
              <span class="price-num">{{ plan.memberPlan.promotionPrice }}</span>
              <span v-if="plan.memberPlan.originalPrice" class="original-price">￥{{ plan.memberPlan.originalPrice }}</span>
            </div>

            <div v-if="shouldShowRenew(plan.memberPlan)" class="price-meta">
              续费价 ￥{{ plan.memberPlan.renewPrice }}
            </div>

            <div v-if="plan.memberPlan.promotionLabelDesc" class="promotion-label">
              {{ plan.memberPlan.promotionLabelDesc }}
            </div>

            <div v-if="plan.memberPlan.planDescription" class="plan-desc">
              {{ plan.memberPlan.planDescription }}
            </div>
          </div>
        </swiper-slide>
      </swiper>

      <!-- 底部协议 + 开通 -->
      <div class="vip-footer">
        <label class="agreement">
          <input type="checkbox" v-model="checkedAgreement"/>
          <span>我已阅读并同意《会员服务协议》</span>
        </label>
        <van-button
            type="primary"
            block
            round
            :disabled="!checkedAgreement"
            @click="onSubscribe"
        >
          立即开通
        </van-button>
      </div>

      <!-- 会员权益对比表 -->
      <MemberBenefitsCompare
          :memberPlans="memberPlans"
          :activeIndex="activeIndex"
      />
    </template>

    <van-empty v-else description="该分类暂无可开通的会员方案"/>

    <HelpCenter/>
  </div>
</template>

<script setup lang="ts">
import {ref, onMounted, computed, watch} from 'vue';
import {useProfileStore} from '@/stores/member_store.js';
import {useRoute, useRouter} from 'vue-router';
import {Swiper, SwiperSlide} from 'swiper/vue';
import 'swiper/css';
import {showToast, Toast} from 'vant';
import MemberBenefitsCompare from "@/views/member/plans/MemberBenefitsCompare.vue";
import HelpCenter from "@/views/member/plans/HelpCenter.vue";
import {useOrderStore} from "@/stores/order_store.ts";

const route = useRoute();
const router = useRouter();
const {listEnabledPlans} = useProfileStore();
const {createVipOrder} = useOrderStore();

const swiperInstance = ref<any>(null);
const activeIndex = ref(0);
const loading = ref(false);
const memberPlans = ref<any[]>([]);
const checkedAgreement = ref(false);

const categoryCode = computed(() => (route.query.categoryCode as string) || '');

// 按分类码切换卡片配色
const categoryTheme = computed(() => {
  const code = categoryCode.value.toUpperCase();
  if (code.includes('SVIP')) {
    return 'gold';
  }
  if (code.includes('PLATINUM')) {
    return 'platinum';
  }
  return 'blue';
});

const selectedPlan = computed(() => memberPlans.value[activeIndex.value]);

const loadPlans = async () => {
  if (!categoryCode.value) {
    memberPlans.value = [];
    return;
  }
  loading.value = true;
  try {
    const plans = await listEnabledPlans(categoryCode.value);
    memberPlans.value = plans || [];
    activeIndex.value = 0;
    swiperInstance.value?.slideTo(0, 0);
  } catch (err) {
    console.info(err);
    memberPlans.value = [];
    showToast('会员方案加载失败');
  } finally {
    loading.value = false;
  }
};

const onSwiper = (swiper: any) => {
  swiperInstance.value = swiper;
};

const onSlideChange = (swiper: any) => {
  activeIndex.value = swiper.realIndex ?? swiper.activeIndex ?? 0;
};

const onCardClick = (index: number) => {
  activeIndex.value = index;
  swiperInstance.value?.slideTo(index);
};

// 续费价与现价相同的方案不再重复展示，避免一张卡上出现两个一样的数字
const shouldShowRenew = (plan: any) => {
  const renew = plan?.renewPrice;
  if (renew === null || renew === undefined || renew === '') {
    return false;
  }
  return Number(renew) !== Number(plan?.promotionPrice);
};
const shouldShowType = (plan: any) => {
  const type = plan?.planType;
  return !!type && !String(plan?.planName || '').includes(type);
};

const onSubscribe = async () => {
  if (!checkedAgreement.value) {
    showToast('请先阅读并同意会员服务协议');
    return;
  }
  if (!selectedPlan.value?.memberPlan?.id) {
    Toast.fail("请选择会员方案");
    return;
  }
  try {
    const memberPlan = selectedPlan.value.memberPlan;
    const planId = memberPlan.id;
    // oms SPU 的创建者是“审核通过该方案的管理员”（后端 auditBy），createBy 未必有值；
    // 两者都没有时不传，由后端按 planId 兜底查询
    const creatorMemberId = memberPlan.auditBy || memberPlan.createBy || undefined;
    const res = await createVipOrder({creatorMemberId, planId});

    if (!res?.code || res?.code !== "200") {
      showToast(res?.message || "创建订单失败");
      return;
    }
    await router.push({
      path: "/vipOrder/confirm",
      query: {
        orderId: res.data.id,
        orderNo: res.data.orderNo,
      },
    });
  } catch (err) {
    console.info(err);
    showToast('网络异常，请稍后重试');
  }
};

// 分类切换时（tab 只改 query 不换路由）重新拉取方案
watch(categoryCode, () => {
  checkedAgreement.value = false;
  loadPlans();
});

onMounted(loadPlans);
</script>

<style scoped lang="scss">
.vip-detail-container {
  padding: 8px 8px 16px;
  min-height: 100%;

  /* 默认（蓝）主题：深蓝卡面 */
  --card-bg: linear-gradient(152deg, #1a2b47 0%, #2f64a8 58%, #152238 100%);
  --card-accent: #7fb2ff;
  --card-accent-light: #cfe3ff;
  --card-price: #bcdcff;
  --card-title: #ffffff;
  --card-sub: rgba(255, 255, 255, 0.66);
  --card-line: rgba(255, 255, 255, 0.16);
  --card-tag-bg: rgba(255, 255, 255, 0.12);
  --card-tag-text: #dbeaff;
  --card-shadow: 0 0.24rem 0.6rem rgba(15, 32, 62, 0.28);
  --card-shadow-active: 0 0.36rem 0.9rem rgba(15, 32, 62, 0.36);
  --btn-bg: linear-gradient(120deg, #5aa0ff, #2f6fd0);
  --btn-color: #ffffff;

  /* 白金：雾银灰卡面 */
  &.theme-platinum {
    --card-bg: linear-gradient(152deg, #252d38 0%, #4d5c6e 58%, #1f252c 100%);
    --card-accent: #cfdae8;
    --card-accent-light: #eef4fb;
    --card-price: #e8f1fa;
    --card-title: #ffffff;
    --card-sub: rgba(255, 255, 255, 0.64);
    --card-line: rgba(255, 255, 255, 0.16);
    --card-tag-bg: rgba(255, 255, 255, 0.12);
    --card-tag-text: #e6eff8;
    --card-shadow: 0 0.24rem 0.6rem rgba(18, 24, 32, 0.28);
    --card-shadow-active: 0 0.36rem 0.9rem rgba(18, 24, 32, 0.36);
    --btn-bg: linear-gradient(120deg, #dfe8f2, #a8b8c9);
    --btn-color: #232b35;
  }

  /* SVIP：深褐黑金卡面 */
  &.theme-gold {
    --card-bg: linear-gradient(150deg, #221b12 0%, #3b2f1f 56%, #16110b 100%);
    --card-accent: #dcbd84;
    --card-accent-light: #f8e7bf;
    --card-price: #f5d9a0;
    --card-title: #fff8ea;
    --card-sub: rgba(255, 243, 220, 0.62);
    --card-line: rgba(231, 201, 141, 0.3);
    --card-tag-bg: rgba(231, 201, 141, 0.16);
    --card-tag-text: #f6e2b6;
    --card-shadow: 0 0.24rem 0.6rem rgba(38, 26, 10, 0.3);
    --card-shadow-active: 0 0.36rem 0.9rem rgba(38, 26, 10, 0.38);
    --btn-bg: linear-gradient(120deg, #f4dfb4, #c9a25e);
    --btn-color: #33240f;
  }

  .plan-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 200px;
  }

  .plan-swiper {
    padding: 10px 0 4px;
    overflow: visible;
  }

  .plan-item {
    height: auto;
  }

  .card {
    position: relative;
    min-height: 140px;
    padding: 15px 16px 13px;
    border-radius: 14px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 5px;
    overflow: hidden;
    cursor: pointer;
    color: var(--card-title);
    background: var(--card-bg);
    border: 1px solid var(--card-line);
    box-shadow: var(--card-shadow);
    transition: box-shadow 0.25s ease, opacity 0.25s ease;

    /* 斜向高光，压掉纯渐变的塑料感 */
    &::before {
      content: '';
      position: absolute;
      top: -45%;
      left: -20%;
      width: 70%;
      height: 190%;
      transform: rotate(18deg);
      background: linear-gradient(90deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0));
      pointer-events: none;
    }

    &.card-active {
      box-shadow: 0 0 0 1.5px var(--card-accent), var(--card-shadow-active);
    }

    &:not(.card-active) {
      opacity: 0.82;
    }

    .card-meta {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 20px;

      .plan-type {
        font-size: 10px;
        line-height: 1.4;
        padding: 2px 8px;
        border-radius: 8px;
        white-space: nowrap;
        color: var(--card-tag-text);
        background: var(--card-tag-bg);
        border: 1px solid var(--card-line);
      }

      .card-flag {
        margin-left: auto;
        font-size: 10px;
        line-height: 1.4;
        padding: 2px 8px;
        border-radius: 8px;
        color: #2b2013;
        background: linear-gradient(120deg, var(--card-accent-light), var(--card-accent));
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.16);
      }
    }

    .plan-name {
      position: relative;
      z-index: 1;
      font-size: 17px;
      font-weight: 700;
      letter-spacing: 0.2px;
      color: var(--card-title);
    }

    .price-row {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: baseline;
      margin-top: 4px;

      .price-symbol {
        font-size: 15px;
        font-weight: 600;
        color: var(--card-price);
      }

      .price-num {
        font-size: 34px;
        font-weight: 800;
        line-height: 1.05;
        letter-spacing: -0.5px;
        color: var(--card-price);
      }

      .original-price {
        margin-left: 8px;
        font-size: 12px;
        text-decoration: line-through;
        color: var(--card-sub);
      }
    }

    .price-meta {
      position: relative;
      z-index: 1;
      font-size: 12px;
      color: var(--card-sub);
    }

    .promotion-label {
      position: relative;
      z-index: 1;
      align-self: flex-start;
      font-size: 11px;
      line-height: 1.4;
      padding: 3px 9px;
      border-radius: 6px;
      color: var(--card-tag-text);
      background: var(--card-tag-bg);
    }

    .plan-desc {
      position: relative;
      z-index: 1;
      margin-top: auto;
      font-size: 11.5px;
      line-height: 1.5;
      color: var(--card-sub);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }

  .vip-footer {
    margin-top: 14px;
    padding: 12px 14px 14px;
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

    .agreement {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: #666;
      margin-bottom: 10px;

      input[type="checkbox"] {
        width: 14px;
        height: 14px;
        accent-color: $blue;
      }
    }

    :deep(.van-button) {
      font-size: 14px;
      height: 38px;
      border: none;
      font-weight: 600;
      color: var(--btn-color);
      background: var(--btn-bg);
      box-shadow: 0 4px 12px rgba(20, 30, 50, 0.12);

      &.van-button--disabled {
        opacity: 0.55;
        box-shadow: none;
      }
    }
  }
}
</style>
