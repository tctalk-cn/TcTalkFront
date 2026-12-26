<template>
  <div class="welfare">
    <!-- 多入口页（我的 / 专辑详情的「限时福利」/ 首页活动位都能进）：
         返回走 history.back() 回真实来源，只有深链直开（没有上一页）才回「我的」，
         不要写死 go-back-url，否则从专辑页点进来一返回就被甩到「我的」 -->
    <HeaderTop head-title="限时福利" goBack="true" go-back-fallback="/member" variant="light"/>

    <!-- 顶部总览：今日倒计时 + 我的积分，一眼看出"还剩多久、我手上多少分" -->
    <section class="hero">
      <span class="hero__glow"/>
      <div class="hero__main">
        <p class="hero__kicker">每日 24:00 重置</p>
        <h1 class="hero__title">限时福利</h1>
        <p class="hero__desc">签到领积分 · 会员特惠 · 限时免费听</p>
        <div class="hero__timer">
          <span class="hero__timer-label">距今日结束</span>
          <span class="hero__timer-cell">{{ countdown.h }}</span>
          <span class="hero__timer-colon">:</span>
          <span class="hero__timer-cell">{{ countdown.m }}</span>
          <span class="hero__timer-colon">:</span>
          <span class="hero__timer-cell">{{ countdown.s }}</span>
        </div>
      </div>
      <button type="button" class="hero__points" @click="router.push('/points')">
        <span class="hero__points-num">{{ points }}</span>
        <span class="hero__points-label">我的积分</span>
      </button>
    </section>

    <!-- 每日签到：全页唯一"真能领到东西"的动作，直接打后端 +10 积分 -->
    <section class="sign-card" :class="{'is-done': signedToday}">
      <div class="sign-card__left">
        <span class="sign-card__icon">
          <van-icon :name="signedToday ? 'passed' : 'gift-o'" size="18"/>
        </span>
        <div class="sign-card__text">
          <p class="sign-card__title">每日签到</p>
          <p class="sign-card__sub">
            {{ signedToday ? '今天已签到，明天再来领' : `签到立得 ${signReward} 积分，攒着换好礼` }}
          </p>
        </div>
      </div>
      <button
          type="button"
          class="sign-card__btn"
          :disabled="signedToday || signing"
          @click="onSignIn"
      >
        {{ signedToday ? '已签到' : signing ? '签到中…' : `+${signReward} 积分` }}
      </button>
    </section>

    <!-- 领券中心：平台券墙入口。券的实际领取在券墙页完成，这里只做入口，避免两处逻辑 -->
    <section class="coupon-entry" @click="router.push('/welfare/coupons')">
      <span class="coupon-entry__icon"><van-icon name="coupon-o" size="17"/></span>
      <div class="coupon-entry__main">
        <p class="coupon-entry__title">领券中心</p>
        <p class="coupon-entry__desc">新人券 · 通用券 · 品类券，领了直接进券包</p>
      </div>
      <span class="coupon-entry__btn">去领券</span>
    </section>

    <!-- 新人见面礼：注册窗口内一次性领取（积分 + 会员天数），可领状态全部由服务端判定 -->
    <section v-if="newcomerVisible" class="newcomer">
      <div class="newcomer__head">
        <span class="newcomer__badge">新人专享</span>
        <span v-if="registerDays" class="newcomer__days">注册第 {{ registerDays }} 天</span>
      </div>
      <div
          v-for="gift in newcomerGifts"
          :key="gift.giftId"
          class="newcomer__gift"
          :class="{'is-claimed': gift.claimed}"
      >
        <span class="newcomer__emoji">{{ gift.emoji || '🎁' }}</span>
        <div class="newcomer__main">
          <p class="newcomer__name">{{ gift.name }}</p>
          <p class="newcomer__desc">{{ gift.description }}</p>
        </div>
        <button
            type="button"
            class="newcomer__btn"
            :class="{'is-done': gift.claimed || !gift.canClaim}"
            :disabled="gift.claimed || !gift.canClaim || claiming === gift.giftId"
            @click="onClaim(gift)"
        >
          {{ gift.claimed ? '已领取' : claiming === gift.giftId ? '领取中…' : gift.canClaim ? '立即领取' : '暂不可领' }}
        </button>
      </div>
    </section>

    <!-- 会员限时特惠：套餐里的促销价 + 促销结束时间都来自后端，不是前端编的文案 -->
    <section v-if="planDeals.length" class="block">
      <div class="block__head">
        <h2 class="block__title">会员限时特惠</h2>
        <button type="button" class="block__more" @click="router.push('/benefit')">
          全部权益<van-icon name="arrow" size="10"/>
        </button>
      </div>
      <div class="deal-scroll">
        <button
            v-for="deal in planDeals"
            :key="deal.key"
            type="button"
            class="deal"
            @click="goPlan(deal)"
        >
          <div class="deal__top">
            <span class="deal__badge">{{ deal.label }}</span>
            <span v-if="deal.leftText" class="deal__left">{{ deal.leftText }}</span>
          </div>
          <p class="deal__name">{{ deal.planName }}</p>
          <p class="deal__price">
            <span class="deal__symbol">￥</span>{{ deal.price }}
            <span v-if="deal.originPrice" class="deal__origin">￥{{ deal.originPrice }}</span>
          </p>
          <p class="deal__desc">{{ deal.desc || '开通即享对应等级权益' }}</p>
        </button>
      </div>
    </section>

    <!-- 限时免费听：取推荐里的"最热免费"专辑，读者点开就能听，不需要额外权限 -->
    <section class="block">
      <div class="block__head">
        <h2 class="block__title">限时免费听</h2>
        <span class="block__hint">免费专辑 · 随时可听</span>
      </div>
      <div v-if="freeAlbumsLoading" class="block__loading">
        <van-loading size="18">加载中…</van-loading>
      </div>
      <div v-else-if="freeAlbums.length" class="album-grid">
        <button
            v-for="album in freeAlbums"
            :key="album.id"
            type="button"
            class="album"
            @click="goAlbum(album.id)"
        >
          <span class="album__cover">
            <img :src="album.coverUrl" :alt="album.name" loading="lazy"/>
            <em class="album__tag">{{ albumTag }}</em>
          </span>
          <span class="album__name">{{ album.name }}</span>
        </button>
      </div>
      <p v-else class="block__empty">暂时没有可听的免费专辑，稍后再来看看</p>
    </section>

    <!-- 积分兑好礼：商品清单目前是前端常量（后端还没有积分商品接口），兑换动作在积分商城页完成 -->
    <section class="block">
      <div class="block__head">
        <h2 class="block__title">积分兑好礼</h2>
        <button type="button" class="block__more" @click="router.push('/shop')">
          去积分商城<van-icon name="arrow" size="10"/>
        </button>
      </div>
      <div v-if="goodsLoading" class="block__loading">
        <van-loading size="18">加载中…</van-loading>
      </div>
      <div v-else-if="goodsList.length" class="goods-grid">
        <button
            v-for="goods in goodsList"
            :key="goods.id"
            type="button"
            class="goods"
            @click="router.push('/shop')"
        >
          <span class="goods__cover" :style="{background: pointsGoodsCover(goods.coverTheme)}">
            <em class="goods__emoji">{{ goods.emoji || "🎁" }}</em>
            <em v-if="goods.tag" class="goods__tag">{{ goods.tag }}</em>
          </span>
          <span class="goods__name">{{ goods.name }}</span>
          <span class="goods__points">{{ goods.points }} 积分</span>
          <span class="goods__stock">剩 {{ goods.stock }} 件</span>
        </button>
      </div>
      <p v-else class="block__empty">积分好礼正在补货，稍后再来看看</p>
    </section>

    <!-- 其它福利入口：都是站内已有页面，这里只做聚合，不重复造页面 -->
    <section class="block">
      <div class="block__head">
        <h2 class="block__title">更多福利</h2>
      </div>
      <div class="link-list">
        <button v-for="link in moreLinks" :key="link.text" type="button" class="link-item" @click="link.go()">
          <span class="link-item__icon"><van-icon :name="link.icon" size="15"/></span>
          <span class="link-item__main">
            <span class="link-item__text">{{ link.text }}</span>
            <span class="link-item__desc">{{ link.desc }}</span>
          </span>
          <van-icon name="arrow" size="11" class="link-item__arrow"/>
        </button>
      </div>
    </section>

    <p class="welfare-note">签到积分实时到账，可用于积分商城兑换；会员特惠以套餐页展示的最终价格与有效期为准。</p>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {Pages} from "@/router/pages.ts";
import {useMemberPointsSummary, usePointsSignIn} from "@/api/member/asset_api.ts";
import {useListEnabledPlanCategory, useListEnabledPlans} from "@/api/member/member_plan_api.ts";
import {useHottestFreeReviewsRecommendAlbums, usePersonalRecommendAlbums} from "@/api/recommend/recommend_api.ts";
import {useListPointsGoods, type PointsGoodsItem} from "@/api/member/points_goods_api.ts";
import {
  useClaimNewcomerGift,
  useNewcomerOverview,
  type NewcomerGiftItem,
} from "@/api/member/newcomer_api.ts";
import {pointsGoodsCover} from "@/constants/points_mall.ts";
import type {Album} from "@/models/album.ts";

const router = useRouter();

/* ---------------- 积分 & 签到 ---------------- */
const points = ref(0);
const signedToday = ref(false);
const signReward = ref(10);
const signing = ref(false);

const loadPoints = async () => {
  try {
    const {data} = await useMemberPointsSummary();
    points.value = Number(data?.points ?? 0);
    signedToday.value = !!data?.signedToday;
    // 奖励数值以后端为准（后端改了每日奖励，前端不用跟着发版）
    if (data?.signReward) signReward.value = Number(data.signReward);
  } catch (e) {
    // 未登录/接口异常时不阻塞页面，签到按钮会因为拿不到状态而报错提示
  }
};

const onSignIn = async () => {
  if (signing.value || signedToday.value) return;
  signing.value = true;
  try {
    const {data} = await usePointsSignIn();
    points.value = Number(data?.points ?? points.value + signReward.value);
    signedToday.value = true;
    showToast(`签到成功 +${signReward.value} 积分`);
  } catch (e: any) {
    // 后端对重复签到抛的是业务失败（"今天已经签到过了"），原样提示比笼统的"操作失败"有用
    showToast(e?.message || "签到失败，请稍后重试");
  } finally {
    signing.value = false;
  }
};

/* ---------------- 新人见面礼 ---------------- */
const newcomerGifts = ref<NewcomerGiftItem[]>([]);
const registerDays = ref<number | null>(null);
const claiming = ref<string | number | null>(null);

/**
 * 区块是否展示：只有"能领"或"已领"时才出现。
 * 老用户看到"仅注册后 7 天内可领"的灰按钮只会觉得被骗，不如整块隐藏。
 */
const newcomerVisible = computed(() =>
    newcomerGifts.value.some((gift) => gift.canClaim || gift.claimed),
);

const loadNewcomer = async () => {
  try {
    const {data} = await useNewcomerOverview();
    newcomerGifts.value = (data?.gifts ?? []).filter((gift) => gift.canClaim || gift.claimed);
    registerDays.value = data?.registerDays == null ? null : Number(data.registerDays);
    // 总览里带的是最新积分，顺手同步，避免首屏两次请求后数字不一致
    if (data?.points) points.value = Number(data.points.points ?? points.value);
  } catch (e) {
    newcomerGifts.value = [];
  }
};

const onClaim = async (gift: NewcomerGiftItem) => {
  if (claiming.value || !gift.canClaim) return;
  claiming.value = gift.giftId;
  try {
    const res = await useClaimNewcomerGift(gift.giftId);
    if (String(res.code) !== "200") {
      // "已经领过 / 超出新人窗口"都是服务端更准的判定，原样提示
      showToast(res.message || "领取失败，请稍后重试");
      await loadNewcomer();
      return;
    }
    const data = res.data;
    if (data?.points) points.value = Number(data.points.points ?? points.value);
    // 领到会员天数时必须说到哪天，否则用户只看到"领取成功"却不知道权益在哪
    const grant = data?.vipGrant;
    const grantText = grant?.endTime ? ` + ${grant.days} 天${grant.categoryCode || "会员"}（至 ${String(grant.endTime).slice(0, 10)}）` : "";
    showToast(`领取成功：${data?.giftPoints || 0} 积分${grantText}`);
    await Promise.all([loadNewcomer(), loadPoints()]);
  } catch (e: any) {
    showToast(e?.message || "领取失败，请稍后重试");
  } finally {
    claiming.value = null;
  }
};

/* ---------------- 今日倒计时 ---------------- */
const pad = (n: number) => String(n).padStart(2, "0");
const countdown = reactive({h: "00", m: "00", s: "00"});

const tickCountdown = () => {
  const now = new Date();
  // 以自然日 24:00 为终点：福利按天刷新，跨天即重置
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const rest = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  countdown.h = pad(Math.floor(rest / 3600));
  countdown.m = pad(Math.floor((rest % 3600) / 60));
  countdown.s = pad(rest % 60);
};
let timer: number | undefined;

/* ---------------- 会员限时特惠 ---------------- */
interface PlanDeal {
  key: string;
  categoryId: number | string;
  categoryCode: string;
  planName: string;
  price: string;
  originPrice: string;
  label: string;
  desc: string;
  leftText: string;
  /** 1 = 促销仍在有效期内，用于把"还能抢"的套餐排前面 */
  activePromo: number;
}

const planDeals = ref<PlanDeal[]>([]);

/** 促销剩余时间文案：不足 1 天精确到小时，避免"还剩 0 天"这种看不出紧迫感的表述；
 *  已过促销截止时间返回空串——库里不少套餐促销期早就过了，但页面展示的仍是促销价，
 *  这时硬写"仅剩 X"属于骗人，所以干脆不显示倒计时文案，标签也退化为中性的"会员特惠" */
const leftTextOf = (endTime?: string) => {
  if (!endTime) return "";
  const end = new Date(String(endTime).replace(" ", "T"));
  if (isNaN(end.getTime())) return "";
  const ms = end.getTime() - Date.now();
  if (ms <= 0) return "";
  const hours = Math.floor(ms / 3600000);
  if (hours >= 24) return `剩 ${Math.floor(hours / 24)} 天`;
  if (hours >= 1) return `剩 ${hours} 小时`;
  return `剩 ${Math.max(1, Math.floor(ms / 60000))} 分钟`;
};

const loadPlanDeals = async () => {
  try {
    const {data: categories} = await useListEnabledPlanCategory();
    const list = Array.isArray(categories) ? categories.slice(0, 3) : [];
    // 每个会员类型各取一次套餐：分类接口不带套餐，只能按 categoryCode 再查
    const groups = await Promise.all(
        list.map(async (category) => {
          try {
            const {data: plans} = await useListEnabledPlans(category.categoryCode);
            return (plans ?? [])
                .map((item: any) => ({item, plan: item?.memberPlan}))
                .filter(({plan}: any) => plan && Number(plan.promotionPrice) > 0)
                .map(({plan}: any) => {
                  const leftText = leftTextOf(plan.promotionEndTime);
                  return {
                    key: `${category.id}-${plan.id}`,
                    categoryId: category.id,
                    categoryCode: category.categoryCode,
                    planName: plan.planName || category.categoryName,
                    price: String(plan.promotionPrice),
                    originPrice: plan.originalPrice ? String(plan.originalPrice) : "",
                    // 促销期还在走 → 用运营配的促销标签；已过期 → 中性标签，别挂着"双11"忽悠人
                    label: leftText ? plan.promotionLabel || "限时特惠" : "会员特惠",
                    desc: plan.priceHintDesc || plan.promotionLabelDesc || "",
                    leftText,
                    // 促销仍有效期的排前面，"还没过期"才是用户真正想抢的
                    activePromo: leftText ? 1 : 0,
                  };
                });
          } catch (e) {
            return [];
          }
        }),
    );
    const flat = groups.flat();
    // 原价高于促销价才是真优惠，没有原价的套餐不上"特惠"位，免得误导
    planDeals.value = flat
        .filter((deal) => !deal.originPrice || Number(deal.originPrice) > Number(deal.price))
        .sort((a, b) => b.activePromo - a.activePromo)
        .slice(0, 4);
  } catch (e) {
    planDeals.value = [];
  }
};

const goPlan = (deal: PlanDeal) => {
  router.push({
    name: Pages.planCategory,
    params: {id: deal.categoryId as any},
    query: {categoryCode: deal.categoryCode},
  });
};

/* ---------------- 限时免费听 ---------------- */
const freeAlbums = ref<Album[]>([]);
const freeAlbumsLoading = ref(true);
const albumTag = ref("免费");

const loadFreeAlbums = async () => {
  freeAlbumsLoading.value = true;
  try {
    const {data} = await useHottestFreeReviewsRecommendAlbums(1, 6);
    freeAlbums.value = (data?.list ?? []).slice(0, 6);
    albumTag.value = "免费";
  } catch (e) {
    freeAlbums.value = [];
  }
  // 免费榜单为空时退到个性化推荐：这一栏空着比"换个推荐位"更难看，也不至于让用户以为页面坏了
  if (!freeAlbums.value.length) {
    try {
      const {data} = await usePersonalRecommendAlbums(1, 6);
      freeAlbums.value = (data?.list ?? []).slice(0, 6);
      albumTag.value = "精选";
    } catch (e) {
      freeAlbums.value = [];
    }
  }
  freeAlbumsLoading.value = false;
};

const goAlbum = (albumId: string) => {
  router.push({path: "/album/albumDetail", query: {albumId}});
};

/* ---------------- 积分好礼 ---------------- */
const goodsList = ref<PointsGoodsItem[]>([]);
const goodsLoading = ref(true);

const loadGoods = async () => {
  goodsLoading.value = true;
  try {
    const {data} = await useListPointsGoods();
    const all = Array.isArray(data) ? data : [];
    // 优先挑运营打了角标（热门/限时/限量）的商品占福利位，不够再用其余补到 4 个
    const tagged = all.filter((g) => !!g.tag);
    const rest = all.filter((g) => !g.tag);
    goodsList.value = [...tagged, ...rest].slice(0, 4);
  } catch (e) {
    goodsList.value = [];
  } finally {
    goodsLoading.value = false;
  }
};

/* ---------------- 更多福利 ---------------- */
const scrollToNewcomer = () => {
  const el = document.querySelector(".newcomer");
  if (el) {
    el.scrollIntoView({behavior: "smooth", block: "center"});
  } else {
    // 区块在非新人时整块隐藏，这里给一句解释，比点了没反应强
    showToast("新人礼包限注册后 7 天内领取");
  }
};

// 「新人专享」从原来的直播新人页改成站内真实可领的新人见面礼，且只有存在可领/已领礼包时才出现
const moreLinks = computed(() => {
  const links = [
    {
      icon: "coupon-o",
      text: "领券中心",
      desc: "新人券、品类券、活动券自助领取",
      go: () => router.push("/welfare/coupons"),
    },
    {
      icon: "balance-o",
      text: "我的权益",
      desc: "查看已生效的会员权益与到期时间",
      go: () => router.push("/benefit"),
    },
    {
      icon: "shop-collect-o",
      text: "积分商城",
      desc: "会员卡、优惠券、实物好礼",
      go: () => router.push("/shop"),
    },
    {
      icon: "hot-sale-o",
      text: "漫画免费看",
      desc: "漫画库前几话免费试读",
      go: () => router.push("/comic"),
    },
  ];
  if (newcomerGifts.value.length) {
    links.unshift({
      icon: "gift-o",
      text: "新人专享",
      desc: "新人见面礼：积分 + 会员天数",
      go: scrollToNewcomer,
    });
  }
  return links;
});

onMounted(() => {
  tickCountdown();
  timer = window.setInterval(tickCountdown, 1000);
  loadPoints();
  loadNewcomer();
  loadPlanDeals();
  loadFreeAlbums();
  loadGoods();
});

onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer);
});
</script>

<style lang="scss" scoped>
.welfare {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: $page-bg;
}

/* ---------- 顶部总览 ---------- */
.hero {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin: 0.3rem 0.5rem 0;
  padding: 0.8rem;
  border-radius: 0.7rem;
  overflow: hidden;
  color: #fff;
  background: $brand-hero;
  box-shadow: 0 0.18rem 0.5rem rgba(160, 60, 30, 0.18);

  &__glow {
    position: absolute;
    top: -2.4rem;
    right: -1.6rem;
    width: 5.6rem;
    height: 5.6rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.24) 0%, transparent 70%);
  }

  &__main {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  &__kicker {
    margin: 0;
    font-size: 0.5rem;
    letter-spacing: 0.04rem;
    opacity: 0.85;
  }

  &__title {
    margin: 0.1rem 0 0;
    font-size: 1.02rem;
    font-weight: 800;
    letter-spacing: 0.02rem;
  }

  &__desc {
    margin: 0.15rem 0 0;
    font-size: 0.56rem;
    opacity: 0.9;
  }

  &__timer {
    display: flex;
    align-items: center;
    gap: 0.12rem;
    margin-top: 0.45rem;
  }

  &__timer-label {
    margin-right: 0.1rem;
    font-size: 0.52rem;
    opacity: 0.85;
  }

  &__timer-cell {
    min-width: 0.8rem;
    padding: 0.06rem 0.1rem;
    border-radius: 0.14rem;
    background: rgba(0, 0, 0, 0.22);
    font-size: 0.58rem;
    font-weight: 700;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  &__timer-colon {
    font-size: 0.56rem;
    font-weight: 700;
    opacity: 0.8;
  }

  &__points {
    position: relative;
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.05rem;
    padding: 0.3rem 0.45rem;
    border: 1px solid rgba(255, 255, 255, 0.55);
    border-radius: 0.5rem;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;

    &:active {
      background: rgba(255, 255, 255, 0.26);
    }
  }

  &__points-num {
    font-size: 0.86rem;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  &__points-label {
    font-size: 0.5rem;
    opacity: 0.9;
  }
}

/* ---------- 签到卡 ---------- */
.sign-card {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.4rem 0.5rem 0;
  padding: 0.55rem 0.6rem;
  border-radius: 0.6rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &.is-done {
    background: $surface-sunken;
    box-shadow: none;
  }

  &__left {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.45rem;
    background: $brand-50;
    color: $brand-600;
  }

  &__text {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.66rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__sub {
    margin: 0.08rem 0 0;
    font-size: 0.52rem;
    color: $ink-400;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__btn {
    flex: none;
    height: 1.35rem;
    padding: 0 0.5rem;
    border: none;
    border-radius: 999px;
    background: $brand-gradient;
    color: #fff;
    font-size: 0.56rem;
    font-weight: 600;
    box-shadow: 0 3px 10px rgba(238, 91, 63, 0.24);

    &:disabled {
      background: #dcdfe6;
      color: #fff;
      box-shadow: none;
    }
  }
}

/* ---------- 领券中心入口 ---------- */
/* 浅紫底 + 券图标：和上面的签到卡（暖色）、下面的新人礼（描边）区分开，一眼能找到 */
.coupon-entry {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.4rem 0.5rem 0;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  background: linear-gradient(120deg, #f2f0ff 0%, #fdf1ff 100%);
  box-shadow: 0 0.1rem 0.3rem rgba(107, 90, 220, 0.08);
  cursor: pointer;

  &__icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 0.34rem;
    color: #fff;
    background: linear-gradient(135deg, #6b7cff 0%, #b16bff 100%);
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    color: #2a2f3a;
    font-size: 0.58rem;
    font-weight: 700;
  }

  &__desc {
    margin: 0.08rem 0 0;
    overflow: hidden;
    color: #8a8f9c;
    font-size: 0.46rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__btn {
    flex: none;
    padding: 0.14rem 0.4rem;
    border-radius: 1rem;
    color: #5b4bff;
    background: #e9e5ff;
    font-size: 0.5rem;
    font-weight: 600;
  }
}

/* ---------- 新人见面礼 ---------- */
/* 品牌色描边而不是大色块：它和签到卡同屏，两块都铺满色会打架 */
.newcomer {
  margin: 0.4rem 0.5rem 0;
  padding: 0.55rem 0.6rem 0.6rem;
  border-radius: 0.6rem;
  background: $surface;
  border: 1px solid rgba(238, 91, 63, 0.28);

  &__head {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-bottom: 0.4rem;
  }

  &__badge {
    padding: 0.04rem 0.26rem;
    border-radius: 0.2rem;
    background: $brand-500;
    color: #fff;
    font-size: 0.52rem;
    font-weight: 700;
  }

  &__days {
    color: $ink-500;
    font-size: 0.54rem;
  }

  &__gift {
    display: flex;
    align-items: center;
    gap: 0.4rem;

    & + & {
      margin-top: 0.4rem;
      padding-top: 0.4rem;
      border-top: 1px dashed $line;
    }

    &.is-claimed {
      opacity: 0.66;
    }
  }

  &__emoji {
    flex: 0 0 auto;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.35rem;
    background: rgba(238, 91, 63, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.85rem;
  }

  &__main {
    flex: 1 1 auto;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.68rem;
    font-weight: 600;
    color: $ink-900;
  }

  &__desc {
    margin: 0.1rem 0 0;
    font-size: 0.54rem;
    line-height: 1.45;
    color: $ink-500;
  }

  &__btn {
    flex: 0 0 auto;
    padding: 0.26rem 0.5rem;
    border: none;
    border-radius: 0.5rem;
    background: $brand-500;
    color: #fff;
    font-size: 0.56rem;
    font-weight: 600;

    &.is-done,
    &:disabled {
      background: $surface-sunken;
      color: $ink-400;
    }
  }
}

/* ---------- 通用区块 ---------- */
.block {
  margin: 0.5rem 0.5rem 0;
  padding: 0.55rem 0.6rem 0.6rem;
  border-radius: 0.6rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.4rem;
  }

  &__title {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__more {
    display: inline-flex;
    align-items: center;
    gap: 0.05rem;
    padding: 0;
    border: 0;
    background: transparent;
    font-size: 0.54rem;
    color: $ink-400;
  }

  &__hint {
    font-size: 0.52rem;
    color: $ink-400;
  }

  &__loading,
  &__empty {
    padding: 0.6rem 0;
    text-align: center;
    font-size: 0.54rem;
    color: $ink-400;
  }
}

/* ---------- 会员特惠 ---------- */
.deal-scroll {
  display: flex;
  gap: 0.35rem;
  overflow-x: auto;
  padding-bottom: 0.1rem;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
}

.deal {
  flex: none;
  width: 42%;
  padding: 0.5rem;
  border: 1px solid $brand-50;
  border-radius: 0.5rem;
  background: linear-gradient(180deg, #fff8f5 0%, #ffffff 60%);
  text-align: left;

  &:active {
    opacity: 0.9;
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.2rem;
  }

  &__badge {
    padding: 0.02rem 0.16rem;
    border-radius: 0.16rem;
    background: $brand-gradient;
    color: #fff;
    font-size: 0.46rem;
    font-weight: 600;
  }

  &__left {
    font-size: 0.46rem;
    color: $brand-600;
  }

  &__name {
    margin: 0.24rem 0 0;
    font-size: 0.62rem;
    font-weight: 600;
    color: $ink-900;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__price {
    margin: 0.12rem 0 0;
    font-size: 0.86rem;
    font-weight: 800;
    color: $brand-600;
    line-height: 1;
  }

  &__symbol {
    font-size: 0.54rem;
    margin-right: 0.02rem;
  }

  &__origin {
    margin-left: 0.16rem;
    font-size: 0.5rem;
    font-weight: 400;
    color: $ink-300;
    text-decoration: line-through;
  }

  &__desc {
    margin: 0.14rem 0 0;
    font-size: 0.48rem;
    color: $ink-400;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

/* ---------- 免费专辑 ---------- */
.album-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.35rem;
}

.album {
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;

  &:active {
    opacity: 0.88;
  }

  &__cover {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 0.4rem;
    overflow: hidden;
    background: $surface-sunken;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__tag {
    position: absolute;
    left: 0;
    top: 0;
    padding: 0.03rem 0.16rem;
    border-bottom-right-radius: 0.3rem;
    background: rgba(238, 91, 63, 0.92);
    color: #fff;
    font-size: 0.44rem;
    font-style: normal;
  }

  &__name {
    margin-top: 0.2rem;
    font-size: 0.54rem;
    color: $ink-800;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
}

/* ---------- 积分好礼 ---------- */
.goods-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
}

.goods {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 0.45rem;
  border: 0;
  border-radius: 0.5rem;
  background: $surface-sunken;
  text-align: left;

  &:active {
    opacity: 0.9;
  }

  &__cover {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 1.9rem;
    border-radius: 0.35rem;
    overflow: hidden;
  }

  &__emoji {
    font-size: 1rem;
    font-style: normal;
  }

  &__tag {
    position: absolute;
    left: 0;
    top: 0;
    padding: 0.02rem 0.14rem;
    border-bottom-right-radius: 0.28rem;
    background: rgba(0, 0, 0, 0.42);
    color: #fff;
    font-size: 0.44rem;
    font-style: normal;
  }

  &__stock {
    margin-top: 0.06rem;
    font-size: 0.46rem;
    color: $ink-300;
  }

  &__name {
    margin-top: 0.22rem;
    font-size: 0.56rem;
    font-weight: 600;
    color: $ink-800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }

  &__points {
    margin-top: 0.1rem;
    font-size: 0.52rem;
    font-weight: 700;
    color: $brand-600;
  }
}

/* ---------- 更多福利 ---------- */
.link-list {
  display: flex;
  flex-direction: column;
}

.link-item {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  width: 100%;
  padding: 0.5rem 0;
  border: 0;
  border-top: 1px solid $line;
  background: transparent;
  text-align: left;

  &:first-child {
    border-top: none;
    padding-top: 0.1rem;
  }

  &:active {
    background: $surface-sunken;
  }

  &__icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.3rem;
    height: 1.3rem;
    border-radius: 0.4rem;
    background: $brand-50;
    color: $brand-600;
  }

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__text {
    font-size: 0.62rem;
    font-weight: 600;
    color: $ink-800;
  }

  &__desc {
    margin-top: 0.05rem;
    font-size: 0.5rem;
    color: $ink-400;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__arrow {
    flex: none;
    color: $ink-300;
  }
}

.welfare-note {
  margin: 0.6rem 0.6rem 0;
  font-size: 0.5rem;
  line-height: 1.6;
  color: $ink-400;
}
</style>
