<template>
  <div class="coupon-center">
    <!-- 领券墙有两个入口（限时福利、我的钱包-优惠券），写死 goBackUrl="/welfare" 会让钱包进来的用户返回时落到福利页，
         这里同样交给 HeaderTop 按 history 回退 -->
    <HeaderTop head-title="领券中心" goBack="true" variant="light"/>

    <!-- 顶部说明：券墙是"所有人可领"的平台券，和会员套餐的促销价不是一回事 -->
    <section class="hero">
      <span class="hero__glow"/>
      <div class="hero__main">
        <p class="hero__kicker">平台券 · 人人可领</p>
        <h1 class="hero__title">领券中心</h1>
        <p class="hero__desc">新人券 / 通用券 / 品类券 / 活动券，领了直接进券包</p>
      </div>
      <div class="hero__count">
        <strong>{{ claimableCount }}</strong>
        <span>张可领</span>
      </div>
    </section>

    <!-- 类别筛选：后端按 couponKind 区分，这里只做前端分组，避免每次切换都重新请求 -->
    <div class="kind-tabs">
      <button
          v-for="tab in kindTabs"
          :key="tab.value"
          type="button"
          class="kind-tab"
          :class="{'is-active': activeKind === tab.value}"
          @click="activeKind = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-if="loading" class="state">
      <van-loading size="18">正在加载可领券…</van-loading>
    </div>

    <div v-else-if="!filteredCoupons.length" class="state">
      <p class="state__emoji">🎫</p>
      <p class="state__text">{{ coupons.length ? '该类别暂时没有可领券' : '暂时没有可领的券，过几天再来看看' }}</p>
    </div>

    <ul v-else class="coupon-list">
      <li v-for="coupon in filteredCoupons" :key="coupon.id" class="coupon" :class="{'is-done': coupon.claimed}">
        <!-- 左：面额，是用户扫一眼最先看的信息，字号要压过名称 -->
        <div class="coupon__face">
          <p class="coupon__amount">
            <span class="coupon__symbol">￥</span>{{ faceText(coupon) }}
          </p>
          <p class="coupon__threshold">{{ thresholdText(coupon) }}</p>
        </div>

        <!-- 右：名称 + 类别 + 规则 + 领取按钮 -->
        <div class="coupon__main">
          <div class="coupon__head">
            <p class="coupon__name">{{ coupon.name }}</p>
            <span class="coupon__kind" :class="`is-${(coupon.couponKind || 'GENERAL').toLowerCase()}`">
              {{ kindText(coupon.couponKind) }}
            </span>
          </div>
          <p class="coupon__rule">{{ validText(coupon) }}</p>
          <p class="coupon__rule">{{ scopeText(coupon) }}</p>

          <div class="coupon__foot">
            <span class="coupon__stock">{{ stockText(coupon) }}</span>
            <button
                type="button"
                class="coupon__btn"
                :class="{'is-done': buttonState(coupon) !== 'claim'}"
                :disabled="buttonState(coupon) !== 'claim' || claiming === coupon.id"
                @click="onClaim(coupon)"
            >
              {{ buttonLabel(coupon) }}
            </button>
          </div>
        </div>
      </li>
    </ul>

    <p class="coupon-note">
      券领取后自动进入「我的钱包 - 优惠券」，有效期与使用门槛以券面显示为准；同一券种每人限领张数由运营配置。
    </p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useClaimableCoupons, useClaimCoupon, type ClaimableCoupon} from "@/api/order/coupon_api.ts";

const loading = ref(false);
const claiming = ref<string | null>(null);
const coupons = ref<ClaimableCoupon[]>([]);
const activeKind = ref('ALL');

/**
 * 类别 tab。顺序按运营常用度排：全部 → 新人 → 通用 → 品类 → 活动，
 * 和后端 CouponKindEnums 的 code 一一对应，新增类别时这里同步加一项即可。
 */
const kindTabs = [
  {label: '全部', value: 'ALL'},
  {label: '新人券', value: 'NEWCOMER'},
  {label: '通用券', value: 'GENERAL'},
  {label: '品类券', value: 'CATEGORY'},
  {label: '活动券', value: 'ACTIVITY'},
];

const filteredCoupons = computed(() => {
  if (activeKind.value === 'ALL') return coupons.value;
  return coupons.value.filter((item) => (item.couponKind || 'GENERAL') === activeKind.value);
});

/** 可领张数只统计还没领过的，已领完/已领过不算"能领" */
const claimableCount = computed(
    () => coupons.value.filter((item) => !item.claimed && item.remainCount !== 0 && !item.notStarted).length,
);

const loadCoupons = async () => {
  loading.value = true;
  try {
    const res = await useClaimableCoupons();
    if (String(res.code) !== '200') {
      showToast(res.message || '可领券加载失败，请稍后重试');
      coupons.value = [];
      return;
    }
    coupons.value = (res.data || []).filter((item) => !!item.id);
  } catch (e: any) {
    // 保留原始错误日志：券墙是运营活动页，出问题时需要能直接从控制台看到是网络、网关还是服务端
    console.error('[coupon-center] claimable load failed', e?.config?.url, e?.status, e?.message, JSON.stringify(e));
    showToast(e?.message || '网络异常，请稍后重试');
    coupons.value = [];
  } finally {
    loading.value = false;
  }
};

/**
 * 领券。
 * 结果以后端为准：成功即本地置为已领（避免再发一次列表请求），失败原样提示后端文案，
 * 并把该券刷成已领（典型场景：多端已领过，后端返回"每人限领 N 张"）。
 */
const onClaim = async (coupon: ClaimableCoupon) => {
  if (buttonState(coupon) !== 'claim' || claiming.value) return;
  claiming.value = coupon.id;
  try {
    const res = await useClaimCoupon(coupon.id);
    if (String(res.code) !== '200') {
      const msg = res.message || '领取失败，请稍后重试';
      showToast(msg);
      if (msg.includes('已领取') || msg.includes('已领完')) {
        coupon.claimed = msg.includes('已领取');
        if (msg.includes('已领完')) coupon.remainCount = 0;
      }
      return;
    }
    coupon.claimed = true;
    coupon.myCount = (coupon.myCount || 0) + 1;
    if (typeof coupon.remainCount === 'number' && coupon.remainCount > 0) {
      coupon.remainCount -= 1;
    }
    showToast(`领取成功，${res.data?.couponName || coupon.name} 已放入券包`);
  } catch (e: any) {
    showToast(e?.message || '领取失败，请稍后重试');
  } finally {
    claiming.value = null;
  }
};

const faceText = (coupon: ClaimableCoupon) => Number(coupon.discountAmount || 0).toFixed(0);

const thresholdText = (coupon: ClaimableCoupon) => {
  const min = Number(coupon.minAmount || 0);
  return min > 0 ? `满 ${min.toFixed(0)} 元可用` : '无门槛';
};

const kindText = (kind?: string) => {
  const map: Record<string, string> = {
    NEWCOMER: '新人券',
    GENERAL: '通用券',
    CATEGORY: '品类券',
    ACTIVITY: '活动券',
  };
  return map[kind || 'GENERAL'] || '通用券';
};

/** 有效期文案：领取后 N 天更常见，固定日期则显示到期日 */
const validText = (coupon: ClaimableCoupon) => {
  if (coupon.validType === 2 && coupon.validDays) return `领取后 ${coupon.validDays} 天内有效`;
  if (coupon.validEnd) return `有效期至 ${String(coupon.validEnd).slice(0, 10)}`;
  return '长期有效';
};

const scopeText = (coupon: ClaimableCoupon) => {
  if (!coupon.scopeType) return '全场可用';
  if (coupon.scopeType === 1) return `限指定类型${coupon.scopeValue ? '：' + coupon.scopeValue : ''}`;
  return `限指定商品${coupon.scopeValue ? '：' + coupon.scopeValue : ''}`;
};

const stockText = (coupon: ClaimableCoupon) => {
  if (typeof coupon.remainCount !== 'number' || coupon.remainCount < 0) return '不限量';
  return `仅剩 ${coupon.remainCount} 张`;
};

/** 按钮状态：claim 可领 / claimed 已领 / empty 已抢完 / notStart 未开始 */
const buttonState = (coupon: ClaimableCoupon) => {
  if (coupon.claimed) return 'claimed';
  if (coupon.notStarted) return 'notStart';
  if (coupon.remainCount === 0) return 'empty';
  return 'claim';
};

const buttonLabel = (coupon: ClaimableCoupon) => {
  if (claiming.value === coupon.id) return '领取中…';
  const state = buttonState(coupon);
  if (state === 'claimed') return '已领取';
  if (state === 'empty') return '已抢完';
  if (state === 'notStart') return '未开始';
  return '立即领取';
};

onMounted(() => {
  loadCoupons();
});
</script>

<style lang="scss" scoped>
.coupon-center {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: $page-bg;
}

/* ---------- 顶部 ---------- */
.hero {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.3rem 0.5rem 0;
  padding: 0.8rem;
  border-radius: 0.7rem;
  overflow: hidden;
  color: #fff;
  background: linear-gradient(135deg, #6b7cff 0%, #9b6bff 55%, #d16bff 100%);
  box-shadow: 0 0.18rem 0.5rem rgba(90, 70, 190, 0.2);

  &__glow {
    position: absolute;
    top: -2.4rem;
    right: -1.2rem;
    width: 5.4rem;
    height: 5.4rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.28) 0%, transparent 70%);
  }

  &__main {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  &__kicker {
    margin: 0;
    font-size: 0.5rem;
    letter-spacing: 0.03rem;
    opacity: 0.9;
  }

  &__title {
    margin: 0.08rem 0 0;
    font-size: 1rem;
    font-weight: 800;
    letter-spacing: 0.02rem;
  }

  &__desc {
    margin: 0.12rem 0 0;
    font-size: 0.54rem;
    opacity: 0.92;
  }

  &__count {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.24rem 0.42rem;
    border-radius: 0.5rem;
    background: rgba(255, 255, 255, 0.18);

    strong {
      font-size: 0.9rem;
      font-weight: 800;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }

    span {
      font-size: 0.46rem;
      opacity: 0.9;
    }
  }
}

/* ---------- 类别筛选 ---------- */
.kind-tabs {
  display: flex;
  gap: 0.2rem;
  padding: 0.5rem 0.5rem 0.1rem;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
}

.kind-tab {
  flex: none;
  padding: 0.18rem 0.44rem;
  border: 1px solid transparent;
  border-radius: 1rem;
  background: #fff;
  color: #5b6472;
  font-size: 0.54rem;
  line-height: 1.5;
  transition: all 0.16s;

  &.is-active {
    color: #4b5bff;
    border-color: #4b5bff;
    background: #eef0ff;
    font-weight: 600;
  }
}

/* ---------- 状态 ---------- */
.state {
  padding: 2rem 0.5rem;
  text-align: center;
  color: #8a929e;
  font-size: 0.56rem;

  &__emoji {
    margin: 0 0 0.3rem;
    font-size: 1.4rem;
  }

  &__text {
    margin: 0;
  }
}

/* ---------- 券卡 ---------- */
.coupon-list {
  margin: 0;
  padding: 0.3rem 0.5rem 0;
  list-style: none;
}

.coupon {
  display: flex;
  margin-bottom: 0.4rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 0.1rem 0.32rem rgba(31, 44, 71, 0.06);
  overflow: hidden;

  &.is-done {
    .coupon__face {
      background: linear-gradient(160deg, #b8bec9 0%, #9aa2ae 100%);
    }
  }

  &__face {
    flex: 0 0 auto;
    /* 宽度按内容撑开再给个下限：写死宽度时「满 30 元可用」会溢出到右侧白区，视觉上和金额叠在一起 */
    min-width: 2.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.14rem;
    padding: 0.24rem 0.32rem;
    color: #fff;
    background: linear-gradient(160deg, #ff7a59 0%, #ff4d6d 100%);
  }

  &__amount {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 800;
    line-height: 1.5;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  &__symbol {
    font-size: 0.48rem;
    font-weight: 700;
  }

  &__threshold {
    margin: 0;
    font-size: 0.42rem;
    line-height: 1.6;
    white-space: nowrap;
    opacity: 0.94;
  }

  &__main {
    flex: 1;
    min-width: 0;
    padding: 0.42rem 0.5rem 0.4rem;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }

  &__name {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    color: #1f2329;
    font-size: 0.62rem;
    font-weight: 700;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__kind {
    flex: none;
    padding: 0.04rem 0.2rem;
    border-radius: 0.16rem;
    font-size: 0.42rem;
    line-height: 1.5;

    &.is-newcomer {
      color: #1a9a5a;
      background: #e8f8ef;
    }

    &.is-general {
      color: #2b6cf5;
      background: #eaf1ff;
    }

    &.is-category {
      color: #7a4dff;
      background: #f1ecff;
    }

    &.is-activity {
      color: #d97706;
      background: #fff3e0;
    }
  }

  &__rule {
    margin: 0.12rem 0 0;
    color: #8a929e;
    font-size: 0.48rem;
    line-height: 1.5;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    margin-top: 0.26rem;
  }

  &__stock {
    color: #b0b6c0;
    font-size: 0.46rem;
  }

  &__btn {
    flex: none;
    min-width: 1.6rem;
    padding: 0.14rem 0.34rem;
    border: none;
    border-radius: 1rem;
    background: linear-gradient(135deg, #ff7a59 0%, #ff4d6d 100%);
    color: #fff;
    font-size: 0.52rem;
    font-weight: 600;
    line-height: 1.5;

    &:disabled {
      opacity: 0.9;
    }

    &.is-done {
      background: #eef0f3;
      color: #a5abb5;
      font-weight: 500;
    }
  }
}

.coupon-note {
  margin: 0.4rem 0.5rem 0;
  color: #a0a6b0;
  font-size: 0.46rem;
  line-height: 1.6;
}
</style>

