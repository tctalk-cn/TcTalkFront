<template>
  <div class="vip-detail-container" :class="`theme-${categoryTheme}`">
    <div v-if="loading" class="plan-loading">
      <van-loading size="20px">加载中…</van-loading>
    </div>

    <template v-else-if="memberPlans.length">
      <!-- 已开通提示：权益可叠加，只拦"同一方案重复购买" -->
      <section v-if="ownedCount" class="owned-tip">
        <div class="owned-tip__main">
          <p class="owned-tip__title">
            <van-icon name="passed" size="13"/>
            {{ ownedTipTitle }}
          </p>
          <p class="owned-tip__desc">{{ ownedTipDesc }}</p>
        </div>
        <button type="button" class="owned-tip__link" @click="goMyVip">
          我的会员
          <van-icon name="arrow" size="10"/>
        </button>
      </section>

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
              <!-- 已开通的方案直接标注，避免用户对着同一档再买一次 -->
              <span v-if="isPlanOwned(plan)" class="card-owned">已开通</span>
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

      <!-- 结算：券后应付。券由服务端判定可用性，这里只做展示与选择 -->
      <section v-if="orderCoupons.length" class="settle-card">
        <div class="settle-row">
          <span class="settle-label">方案价格</span>
          <span class="settle-value">￥{{ selectedPriceText }}</span>
        </div>
        <div class="settle-row settle-row--coupon" @click="openCouponPicker">
          <span class="settle-label">优惠券</span>
          <span class="settle-value" :class="{ 'settle-value--coupon': !!selectedCoupon }">
            {{ selectedCoupon ? `-￥${money(selectedCoupon.discountAmount)}` : `${usableCouponCount} 张可用` }}
            <van-icon name="arrow" size="11"/>
          </span>
        </div>
        <div class="settle-row settle-row--total">
          <span class="settle-label">应付</span>
          <span class="settle-total">￥{{ payableText }}</span>
        </div>
      </section>

      <!-- 底部协议 + 开通 -->
      <div class="vip-footer">
        <!-- 当前方案已开通时连协议勾选一起锁死：按钮本来就不可点，留着能勾的框会让人以为还能再买一次 -->
        <label class="agreement" :class="{ 'agreement--disabled': !!selectedOwned }">
          <input type="checkbox" v-model="checkedAgreement" :disabled="!!selectedOwned"/>
          <span>我已阅读并同意《会员服务协议》</span>
        </label>
        <van-button
            type="primary"
            block
            round
            :disabled="!checkedAgreement || !!selectedOwned"
            @click="onSubscribe"
        >
          {{ subscribeText }}
        </van-button>
      </div>

      <!-- 会员权益对比表 -->
      <MemberBenefitsCompare
          :memberPlans="memberPlans"
          :activeIndex="activeIndex"
      />
    </template>

    <van-empty v-else description="该分类暂无可开通的会员方案"/>

    <!-- 选券弹层：不可用的券也展示（带原因），避免用户以为券丢了 -->
    <van-popup v-model:show="couponPopupVisible" position="bottom" round>
      <div class="coupon-popup">
        <div class="coupon-popup__head">
          <span class="coupon-popup__title">选择优惠券</span>
          <van-icon name="cross" size="16" @click="couponPopupVisible = false"/>
        </div>
        <div class="coupon-popup__body">
          <label class="coupon-item" :class="{ 'coupon-item--active': !selectedCouponCode }">
            <input v-model="selectedCouponCode" type="radio" value=""/>
            <div class="coupon-item__main">
              <p class="coupon-item__name">不使用优惠券</p>
            </div>
          </label>
          <label
              v-for="coupon in orderCoupons"
              :key="coupon.couponCode"
              class="coupon-item"
              :class="{
                'coupon-item--active': selectedCouponCode === coupon.couponCode,
                'coupon-item--disabled': !coupon.usable,
              }"
          >
            <input
                v-model="selectedCouponCode"
                type="radio"
                :value="coupon.couponCode"
                :disabled="!coupon.usable"
            />
            <div class="coupon-item__main">
              <p class="coupon-item__name">{{ coupon.couponName }}</p>
              <p class="coupon-item__desc">
                {{ coupon.usable ? couponThresholdText(coupon) : (coupon.unusableReason || coupon.statusDesc || '当前不可用') }}
              </p>
            </div>
            <span class="coupon-item__amount">-￥{{ money(coupon.discountAmount) }}</span>
          </label>
        </div>
      </div>
    </van-popup>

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
import {format as formatDate} from 'date-fns';
import MemberBenefitsCompare from "@/views/member/plans/MemberBenefitsCompare.vue";
import HelpCenter from "@/views/member/plans/HelpCenter.vue";
import {useOrderStore} from "@/stores/order_store.ts";
import {isOk} from "@/utils/result.ts";
import {useMemberVipList} from "@/api/member/member_api.ts";
import type {MemberVipCurrent} from "@/models/member_vip.ts";
import {useAvailableCoupons, type AvailableCoupon} from "@/api/order/coupon_api.ts";
import {Pages} from "@/router/pages.ts";

const route = useRoute();
const router = useRouter();
const {listEnabledPlans} = useProfileStore();
const {createVipOrder} = useOrderStore();

const swiperInstance = ref<any>(null);
const activeIndex = ref(0);
const loading = ref(false);
const memberPlans = ref<any[]>([]);
const checkedAgreement = ref(false);
// 当前账号全部生效中的会员订阅（VIP / SVIP / 儿童…）
const currentVips = ref<MemberVipCurrent[]>([]);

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

/** 分类码 → 展示名。后端分类表拿不到时用这张兜底表，保证提示文案不出现英文编码 */
const CATEGORY_NAME: Record<string, string> = {
  VIP: 'VIP 会员',
  SVIP: '超级会员',
  PLATINUM: '白金会员',
  KIDS: '儿童会员',
  COURSE: '课程会员',
  FAMILY: '家庭会员',
};

const categoryNameOf = (item?: MemberVipCurrent | null) => {
  const code = String(item?.categoryCode || '').toUpperCase();
  if (code && CATEGORY_NAME[code]) return CATEGORY_NAME[code];
  return item?.planName || '会员';
};

const toDate = (value?: string | number | null) => {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value as any);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * 已开通方案：planId → 订阅。
 * 判重必须落到「方案」这一层：不同类型会员可以叠加，但同一个方案重复买就是白付一次钱。
 */
const ownedPlanMap = computed<Record<string, MemberVipCurrent>>(() => {
  const map: Record<string, MemberVipCurrent> = {};
  currentVips.value.forEach((item) => {
    if (item?.planId !== null && item?.planId !== undefined) {
      map[String(item.planId)] = item;
    }
  });
  return map;
});

const ownedCount = computed(() => currentVips.value.length);

/** 已开通身份的展示名列表，去重后拼一行 */
const ownedSummary = computed(() => Array.from(new Set(currentVips.value.map((item) => categoryNameOf(item)))));

const endDateText = (item?: MemberVipCurrent | null) => {
  const d = toDate(item?.endTime);
  return d ? formatDate(d, 'yyyy-MM-dd') : '';
};

/** 当前选中的方案是否已经开通（决定按钮状态） */
const selectedOwned = computed<MemberVipCurrent | null>(() => {
  const planId = selectedPlan.value?.memberPlan?.id;
  return planId ? ownedPlanMap.value[String(planId)] || null : null;
});

/** 卡片角标：该方案已开通 */
const isPlanOwned = (plan: any) => {
  const planId = plan?.memberPlan?.id;
  return !!planId && !!ownedPlanMap.value[String(planId)];
};

const ownedTipTitle = computed(() => `已开通 ${ownedCount.value} 项会员权益`);

const ownedTipDesc = computed(() => {
  if (selectedOwned.value) {
    const end = endDateText(selectedOwned.value);
    return `当前方案${end ? `已开通至 ${end}` : '已开通'}，同一方案不能重复购买，可直接选其他方案叠加权益`;
  }
  return `${ownedSummary.value.join(' · ')}｜权益可叠加，同一方案不能重复购买`;
});

const subscribeText = computed(() => (selectedOwned.value ? '当前方案已开通' : '立即开通'));

/* ------------------------------------------------------------------ 选券 */

// 当前方案可用的券（含不可用券 + 原因，服务端按会员订单类型与方案价判定）
const orderCoupons = ref<AvailableCoupon[]>([]);
// 选中的券码，空串=不用券
const selectedCouponCode = ref('');
const couponPopupVisible = ref(false);

const usableCoupons = computed(() => orderCoupons.value.filter((item) => item?.usable));

const usableCouponCount = computed(() => usableCoupons.value.length);

// 只有"存在且可用"的券才算选中：方案切换后原本选中的券可能已经够不到门槛
const selectedCoupon = computed<AvailableCoupon | null>(
    () => usableCoupons.value.find((item) => item.couponCode === selectedCouponCode.value) || null,
);

const money = (value?: string | number | null) => {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num.toFixed(Number.isInteger(num) ? 0 : 2) : '0';
};

const selectedPriceText = computed(() => money(selectedPlan.value?.memberPlan?.promotionPrice));

// 应付 = 方案促销价 - 券面额（下限 0）。最终以下单接口返回的金额为准，这里只是让用户提前看到
const payableText = computed(() => {
  const price = Number(selectedPlan.value?.memberPlan?.promotionPrice ?? 0);
  const cut = Number(selectedCoupon.value?.discountAmount ?? 0);
  return money(Math.max(price - cut, 0));
});

const couponThresholdText = (coupon: AvailableCoupon) => {
  const min = Number(coupon.minAmount ?? 0);
  return min > 0 ? `满 ￥${money(min)} 可用` : '无门槛';
};

/**
 * 拉取当前方案的可用券。
 * orderType 固定 VIP：会员订单的券范围校验口径与实物不同，交给服务端判定，
 * 前端只用"是否可用 + 不可用原因"渲染，不自己算门槛。
 */
const loadCoupons = async () => {
  const price = selectedPlan.value?.memberPlan?.promotionPrice;
  if (!price) {
    orderCoupons.value = [];
    selectedCouponCode.value = '';
    return;
  }
  try {
    const {data} = await useAvailableCoupons('VIP', price);
    orderCoupons.value = Array.isArray(data) ? data : [];
  } catch (e) {
    console.info(e);
    orderCoupons.value = [];
  }
  // 默认挑面额最大的一张：新人券自动发放后，用户进来就能看到会员价已经减了
  const best = orderCoupons.value
      .filter((item) => item?.usable)
      .sort((a, b) => Number(b.discountAmount ?? 0) - Number(a.discountAmount ?? 0))[0];
  const stillUsable = orderCoupons.value.some(
      (item) => item.couponCode === selectedCouponCode.value && item.usable,
  );
  selectedCouponCode.value = stillUsable ? selectedCouponCode.value : (best?.couponCode || '');
};

const openCouponPicker = () => {
  if (!usableCouponCount.value) {
    showToast('当前方案暂无可用优惠券');
    return;
  }
  couponPopupVisible.value = true;
};

const goMyVip = () => {
  router.push({name: Pages.member});
};

/** 拉取当前生效订阅；失败不打断购买流程，只是少了互斥提示，下单时后端仍会校验 */
const loadCurrentVips = async () => {
  try {
    const {data} = await useMemberVipList();
    currentVips.value = Array.isArray(data) ? data.filter((item) => item && item.vip !== false) : [];
  } catch (e) {
    currentVips.value = [];
  }
};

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
    // 方案变了，券的可用性也跟着变（门槛按方案价判），必须重新拉一次
    await loadCoupons();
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
  // 重复购买兜底：按钮已置灰，这里再拦一次，防止接口直调造成重复扣费
  if (selectedOwned.value) {
    const end = endDateText(selectedOwned.value);
    showToast(`该方案${end ? `已开通至 ${end}` : '已开通'}，请选择其他方案或到期后续费`);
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
    // 券码透传：服务端会在下单时重新校验归属/门槛/适用范围，选中的券不可用会直接报错提示
    const couponCode = selectedCoupon.value?.couponCode || undefined;
    const res = await createVipOrder({creatorMemberId, planId, couponCode});

    if (!isOk(res)) {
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

// 切到"已开通"的方案时清掉协议勾选：复选框已禁用，留着勾选态会和灰掉的按钮互相打架
watch(selectedOwned, (owned) => {
  if (owned) {
    checkedAgreement.value = false;
  }
});

// 切换档位（月卡/季卡…）后券的门槛判定要重算
watch(activeIndex, () => {
  couponPopupVisible.value = false;
  void loadCoupons();
});

onMounted(() => {
  loadPlans();
  loadCurrentVips();
});
</script>

<style scoped lang="scss">
.vip-detail-container {
  padding: 8px 8px 16px;
  min-height: 100%;
  background: $page-bg;

  /* 统一语言：白卡 + 品牌珊瑚。档位差异只体现在左上角 pill 与选中描边，
     不再用深蓝/深金整卡换肤，避免和「我的 / 会员」页完全是两套视觉 */
  --card-bg: #ffffff;
  --card-bg-active: #fff7f4;
  --card-accent: #ee5b3f;
  --card-accent-light: #ffd9cd;
  --card-price: #ee5b3f;
  --card-title: #1f2329;
  --card-sub: #8b9199;
  --card-line: #eef0f3;
  --card-tag-bg: #fff7f4;
  --card-tag-text: #b93a24;
  --card-shadow: 0 4px 12px rgba(31, 35, 41, 0.06);
  --card-shadow-active: 0 8px 20px rgba(238, 91, 63, 0.14);
  --btn-bg: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
  --btn-color: #ffffff;

  /* 白金：只在 pill 上用中性银灰做区分 */
  &.theme-platinum {
    --card-accent: #8b96a3;
    --card-accent-light: #e8ecf1;
    --card-tag-bg: #f2f4f6;
    --card-tag-text: #4a5058;
  }

  /* SVIP：只在 pill 上用会员金做区分，卡面与价格仍是品牌白卡 */
  &.theme-gold {
    --card-accent: #c9a25e;
    --card-accent-light: #fbe9c9;
    --card-tag-bg: #fbf3e2;
    --card-tag-text: #8a6a25;
  }

  .plan-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 200px;
  }

  /* 已开通提示：权益可叠加，只提示"同一方案不要重复买" */
  .owned-tip {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    padding: 9px 11px;
    border-radius: 10px;
    background: #fff7f4;
    border: 1px solid rgba(238, 91, 63, 0.16);

    &__main {
      flex: 1;
      min-width: 0;
    }

    &__title {
      display: flex;
      align-items: center;
      gap: 4px;
      margin: 0;
      color: #1f2329;
      font-size: 12px;
      font-weight: 600;
    }

    &__desc {
      margin: 3px 0 0;
      color: #8b9199;
      font-size: 11px;
      line-height: 1.45;
    }

    &__link {
      flex: none;
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 4px 8px;
      border: none;
      border-radius: 999px;
      background: #fff;
      color: #b93a24;
      font-size: 11px;
      line-height: 1;

      &:active {
        opacity: 0.75;
      }
    }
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

    /* 斜向高光，压掉纯渐变的塑料感（白卡上改成极淡的品牌色投影） */
    &::before {
      content: '';
      position: absolute;
      top: -45%;
      left: -20%;
      width: 70%;
      height: 190%;
      transform: rotate(18deg);
      background: linear-gradient(90deg, rgba(238, 91, 63, 0.05), rgba(238, 91, 63, 0));
      pointer-events: none;
    }

    &.card-active {
      background: $brand-50;
      border-color: var(--card-accent);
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
        color: #ffffff;
        background: $brand-gradient;
        box-shadow: 0 2px 5px rgba(238, 91, 63, 0.24);
      }

      /* 已开通：低饱和绿，刻意比"已选"弱一档，不抢主按钮的注意力 */
      .card-owned {
        font-size: 10px;
        line-height: 1.4;
        padding: 2px 8px;
        border-radius: 8px;
        white-space: nowrap;
        color: #3f9c3f;
        background: rgba(92, 184, 92, 0.12);
      }

      .card-owned + .card-flag {
        margin-left: auto;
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
      border: 1px solid rgba(238, 91, 63, 0.16);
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
    background: $surface;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

    .agreement {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: $ink-500;
      margin-bottom: 10px;

      input[type="checkbox"] {
        width: 14px;
        height: 14px;
        accent-color: $brand-500;
      }

      /* 方案已开通：协议区整行置灰，鼠标也给出"点不了"的反馈 */
      &--disabled {
        color: $ink-300;
        cursor: not-allowed;

        input[type="checkbox"] {
          accent-color: $ink-300;
          cursor: not-allowed;
        }
      }
    }

    :deep(.van-button) {
      font-size: 14px;
      height: 38px;
      border: none;
      font-weight: 600;
      color: var(--btn-color);
      background: var(--btn-bg);
      box-shadow: 0 4px 12px rgba(238, 91, 63, 0.24);

      &.van-button--disabled {
        /* 未勾选协议时不要用半透明珊瑚，否则看起来像一块"洗掉的颜色" */
        opacity: 1;
        color: $ink-300;
        background: $surface-sunken;
        box-shadow: none;
      }
    }
  }

  /* 结算卡：方案价 / 券 / 应付三行，券行可点开选券 */
  .settle-card {
    margin: 10px 8px 0;
    padding: 12px 14px;
    background: $surface;
    border-radius: 12px;
    box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
  }

  .settle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 0;
    font-size: 13px;
    color: $ink-500;

    & + .settle-row {
      border-top: 1px solid $surface-sunken;
    }

    &--coupon {
      cursor: pointer;
    }

    &--total {
      padding-top: 10px;
    }
  }

  .settle-label {
    color: $ink-500;
  }

  .settle-value {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    color: $ink-700;

    &--coupon {
      color: $brand-500;
      font-weight: 600;
    }
  }

  .settle-total {
    color: $brand-500;
    font-size: 17px;
    font-weight: 700;
  }
}

/* 选券弹层（popup 挂在 body 上，样式不能写在 .vip-detail-container 里） */
.coupon-popup {
  padding: 14px 16px calc(16px + env(safe-area-inset-bottom));
  max-height: 70vh;
  overflow-y: auto;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 10px;
  }

  &__title {
    font-size: 15px;
    font-weight: 600;
    color: $ink-700;
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
}

.coupon-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid $surface-sunken;
  border-radius: 10px;

  input[type="radio"] {
    width: 15px;
    height: 15px;
    accent-color: $brand-500;
    flex: 0 0 auto;
  }

  &__main {
    flex: 1 1 auto;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: $ink-700;
  }

  &__desc {
    margin: 2px 0 0;
    font-size: 11px;
    color: $ink-400;
  }

  &__amount {
    flex: 0 0 auto;
    font-size: 14px;
    font-weight: 700;
    color: $brand-500;
  }

  &--active {
    border-color: $brand-500;
    background: $brand-50;
  }

  /* 不可用券：整行灰掉，原因照常展示，避免用户以为券丢了 */
  &--disabled {
    opacity: 0.55;

    .coupon-item__amount {
      color: $ink-300;
    }
  }
}
</style>
