<template>
  <div class="member-hub">
    <!-- 顶部会员状态 -->
    <section class="hero" :class="vip.vip ? 'hero--vip' : 'hero--guest'">
      <div class="hero__user">
        <img class="hero__avatar" :src="avatarSrc" alt="头像" @error="onAvatarError"/>
        <div class="hero__meta">
          <p class="hero__name">{{ displayName }}</p>
          <p v-if="loadingVip" class="hero__status">加载中…</p>
          <p v-else-if="vip.vip" class="hero__status">
            <span class="hero__tier">{{ tierName }}</span>
            <span v-if="endDateText">有效期至 {{ endDateText }}</span>
            <span>剩余 {{ vip.remainDays }} 天</span>
          </p>
          <p v-else class="hero__status">开通会员，畅听全站付费内容</p>
        </div>
      </div>
      <div v-if="!loadingVip && vip.vip" class="hero__tags">
        <span class="tag" :class="vip.autoRenew ? 'tag--on' : 'tag--off'">
          {{ vip.autoRenew ? '自动续费已开启' : '未开启自动续费' }}
        </span>
      </div>
    </section>

    <!-- VIP 值在哪：会员价值展示 -->
    <section class="block block--value">
      <div class="sec-head">
        <span class="sec-head__title">{{ vip.vip ? '你的 VIP 值在哪' : 'VIP 值在哪' }}</span>
        <span class="sec-head__sub">{{ vip.vip ? `会员期还剩 ${vip.remainDays} 天` : '一次开通，全站畅听' }}</span>
      </div>
      <div class="value-grid">
        <div v-for="item in valuePoints" :key="item.title" class="value-item">
          <span class="value-item__icon">{{ item.icon }}</span>
          <p class="value-item__title">{{ item.title }}</p>
          <p class="value-item__desc">{{ item.desc }}</p>
        </div>
      </div>
    </section>

    <!-- 会员套餐 -->
    <section class="block">
      <div class="sec-head">
        <span class="sec-head__title">会员套餐</span>
        <span v-if="activeCategoryLabel" class="sec-head__sub">{{ activeCategoryLabel }}</span>
      </div>

      <div v-if="categories.length" class="cats">
        <button
            v-for="c in categories"
            :key="c.id"
            class="cat"
            :class="{ active: c.categoryCode === activeCategoryCode }"
            @click="selectCategory(c.categoryCode)"
        >
          <span class="cat__name">{{ c.categoryName }}</span>
          <span v-if="c.bestPlanPromotionLabel" class="cat__label">{{ c.bestPlanPromotionLabel }}</span>
        </button>
      </div>

      <div v-if="loadingPlans" class="state">
        <van-loading size="20px">加载中…</van-loading>
      </div>
      <div v-else-if="plans.length" class="plans">
        <div
            v-for="(p, idx) in plans"
            :key="p.memberPlan?.id || idx"
            class="plan"
            :class="{ active: idx === activeIndex }"
            @click="activeIndex = idx"
        >
          <div class="plan__flag">已选</div>
          <div v-if="showType(p.memberPlan)" class="plan__type">{{ p.memberPlan.planType }}</div>
          <div class="plan__name">{{ p.memberPlan.planName }}</div>
          <div class="plan__price">
            <span class="sym">￥</span>
            <span class="num">{{ p.memberPlan.promotionPrice }}</span>
            <span v-if="p.memberPlan.originalPrice" class="orig">￥{{ p.memberPlan.originalPrice }}</span>
          </div>
          <div v-if="showRenew(p.memberPlan)" class="plan__renew">续费价 ￥{{ p.memberPlan.renewPrice }}</div>
          <div v-if="p.memberPlan.promotionLabelDesc" class="plan__promo">{{ p.memberPlan.promotionLabelDesc }}</div>
          <div v-if="p.memberPlan.priceHintDesc" class="plan__hint">{{ p.memberPlan.priceHintDesc }}</div>
        </div>
      </div>
      <van-empty v-else description="该分类暂无可开通的会员方案"/>
    </section>

    <!-- 当前方案权益 -->
    <section v-if="currentBenefits.length" class="block">
      <div class="block__title">{{ selectedPlanName }}权益</div>
      <div class="benefits">
        <div v-for="b in currentBenefits" :key="b.benefitCode" class="benefit">
          <span class="benefit__dot">✓</span>
          <span class="benefit__name">{{ b.benefitName }}</span>
        </div>
      </div>
    </section>

    <!-- 权益对比 -->
    <section v-if="plans.length > 1" class="block block--flush">
      <MemberBenefitsCompare :memberPlans="plans" :activeIndex="activeIndex"/>
    </section>

    <!-- 会员专享：付费专辑（会员与非会员都展示，非会员点击去详情页试听） filterType=1 即 NovelFilterType.MEMBER -->
    <section class="block">
      <div class="sec-head">
        <span class="sec-head__title">会员专享 · 付费专辑</span>
        <span class="sec-head__sub">{{ vip.vip ? '会员期内全部畅听' : '开通后即可畅听' }}</span>
      </div>
      <div v-if="loadingVipAlbums" class="state">
        <van-loading size="20px">加载中…</van-loading>
      </div>
      <div v-else-if="vipAlbums.length" class="album-row">
        <div v-for="album in vipAlbums" :key="album.id" class="album" @click="goAlbum(album)">
          <div class="album__cover">
            <van-image :src="album.coverUrl" :alt="album.name" fit="cover" class="album__img"/>
            <span class="album__badge">{{ vip.vip ? 'VIP 已解锁' : 'VIP' }}</span>
          </div>
          <p class="album__name">{{ album.name }}</p>
          <p class="album__meta">{{ album.creatorNickname || album.categoryLevel2Name || '' }}</p>
          <p class="album__btn">{{ vip.vip ? '去收听' : '试听 / 解锁' }}</p>
        </div>
      </div>
      <van-empty v-else description="暂无会员专享内容"/>
    </section>

    <!-- 抢先听：最新上架 -->
    <section class="block">
      <div class="sec-head">
        <span class="sec-head__title">全新上架 · 抢先听</span>
        <span class="sec-head__sub">{{ vip.vip ? '会员优先收听' : 'VIP 抢先解锁' }}</span>
      </div>
      <div v-if="loadingLatestAlbums" class="state">
        <van-loading size="20px">加载中…</van-loading>
      </div>
      <div v-else-if="latestAlbums.length" class="album-row">
        <div v-for="album in latestAlbums" :key="album.id" class="album" @click="goAlbum(album)">
          <div class="album__cover">
            <van-image :src="album.coverUrl" :alt="album.name" fit="cover" class="album__img"/>
            <span class="album__badge album__badge--new">{{ newLabel(album) }}</span>
          </div>
          <p class="album__name">{{ album.name }}</p>
          <p class="album__meta">{{ album.creatorNickname || album.categoryLevel2Name || '' }}</p>
          <p class="album__btn">{{ album.paid ? (vip.vip ? '去收听' : '付费 · 会员免费') : '免费收听' }}</p>
        </div>
      </div>
      <van-empty v-else description="暂无新上架内容"/>
    </section>

    <!-- 底部开通栏 -->
    <section class="footer">
      <label class="agreement">
        <input type="checkbox" v-model="checkedAgreement"/>
        <span>我已阅读并同意</span>
        <button class="link" type="button" @click.stop="goProtocol">《会员服务协议》</button>
      </label>
      <van-button
          type="primary"
          block
          round
          :disabled="!checkedAgreement || !selectedPlan"
          :loading="submitting"
          @click="onSubscribe"
      >
        {{ ctaText }}
      </van-button>
    </section>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {storeToRefs} from 'pinia';
import {useRoute, useRouter} from 'vue-router';
import {format} from 'date-fns';
import {showToast} from 'vant';
import {useProfileStore} from '@/stores/member_store.ts';
import {useOrderStore} from '@/stores/order_store.ts';
import {useMemberVipCurrent} from '@/api/member/member_api.ts';
import {
  useGuessYouLikeChildrenRecommendAlbums,
  useLatestHotRecommendAlbums,
} from '@/api/recommend/recommend_api.ts';
import MemberBenefitsCompare from '@/views/member/plans/MemberBenefitsCompare.vue';
import defaultAvatarUrl from '@/assets/images/avatar_default.png';
import {Pages} from '@/router/pages.ts';
import type {MemberPlanCategory} from '@/models/member_plan_category.ts';
import type {MemberPlanRespModel} from '@/models/member_plan.ts';
import type {MemberVipCurrent} from '@/models/member_vip.ts';
import type {Album} from '@/models/album.ts';

const router = useRouter();
const route = useRoute();
const {listEnabledPlanCategory, listEnabledPlans} = useProfileStore();
const {createVipOrder} = useOrderStore();
const {memberInfo} = storeToRefs(useProfileStore());

const categories = ref<MemberPlanCategory[]>([]);
const activeCategoryCode = ref<string>('');
const plans = ref<MemberPlanRespModel[]>([]);
const activeIndex = ref(0);
const loadingPlans = ref(false);
const loadingVip = ref(true);
const checkedAgreement = ref(false);
const submitting = ref(false);
const vipAlbums = ref<Album[]>([]);
const loadingVipAlbums = ref(false);
const latestAlbums = ref<Album[]>([]);
const loadingLatestAlbums = ref(false);

const vip = reactive<MemberVipCurrent>({vip: false, remainDays: 0, autoRenew: false});

// 头像兜底
const avatarFailed = ref(false);
const avatarSrc = computed(() => {
  const url = memberInfo.value?.avatarUrl;
  return avatarFailed.value || !url ? defaultAvatarUrl : url;
});
const onAvatarError = () => {
  avatarFailed.value = true;
};

const displayName = computed(() => memberInfo.value?.nickname || memberInfo.value?.username || '未登录');

// 会员层级名：优先套餐名 → 分类名 → 兜底"会员"
const tierName = computed(() => {
  if (vip.planName) return vip.planName;
  const cat = categories.value.find((c) => c.categoryCode === vip.categoryCode);
  if (cat?.categoryName) return cat.categoryName;
  return '会员';
});

const activeCategoryLabel = computed(() => {
  const cat = categories.value.find((c) => c.categoryCode === activeCategoryCode.value);
  return cat?.categoryName || '';
});

// 会员价值点：全部对应当前系统真实能力，不写无法兑现的承诺
const valuePoints = computed(() => {
  return [
    {
      icon: '🎧',
      title: '付费专辑畅听',
      desc: '全站付费专辑 0 元听，无需单张购买',
    },
    {
      icon: '🚀',
      title: '新专辑抢先听',
      desc: '新上架内容会员优先解锁',
    },
    {
      icon: '💰',
      title: '会员专属价格',
      desc: plans.value.length ? '套餐含专属续费价与优惠' : '专属续费价，越续越省',
    },
    {
      icon: vip.vip ? '⏳' : '🔓',
      title: vip.vip ? '权益生效中' : '一次开通全站生效',
      desc: vip.vip ? `剩余 ${vip.remainDays} 天，到期前可续费` : '开通即生效，无需逐张购买',
    },
  ];
});

// 兼容后端时间可能是 ISO 字符串或时间戳(number)
const toDate = (v?: string | number | null): Date | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(v as any);
  return isNaN(d.getTime()) ? null : d;
};
const endDateText = computed(() => {
  const d = toDate(vip.endTime);
  return d ? format(d, 'yyyy-MM-dd') : '';
});

// 新专辑标记：取 createTime，缺失时给通用文案
const newLabel = (album: Album) => {
  const d = toDate((album as any)?.createTime);
  return d ? `${format(d, 'MM-dd')} 上新` : '新上架';
};

const selectedPlan = computed(() => plans.value[activeIndex.value]);
const selectedPlanName = computed(() => selectedPlan.value?.memberPlan?.planName || '会员');
const currentBenefits = computed(() => selectedPlan.value?.benefits || []);

const ctaText = computed(() => {
  const price = selectedPlan.value?.memberPlan?.promotionPrice;
  const verb = vip.vip ? '立即续费' : '立即开通';
  return price ? `${verb} ￥${price}` : verb;
});

// 与 VipDetail 保持一致：续费价与现价相同时不重复展示
const showRenew = (plan: any) => {
  const renew = plan?.renewPrice;
  if (renew === null || renew === undefined || renew === '') return false;
  return Number(renew) !== Number(plan?.promotionPrice);
};
const showType = (plan: any) => {
  const type = plan?.planType;
  return !!type && !String(plan?.planName || '').includes(type);
};

const loadVip = async () => {
  loadingVip.value = true;
  try {
    const {data} = await useMemberVipCurrent();
    if (data) Object.assign(vip, data);
  } catch (e) {
    console.warn('获取会员状态失败', e);
  } finally {
    loadingVip.value = false;
  }
};

const loadPlans = async (code: string) => {
  if (!code) {
    plans.value = [];
    return;
  }
  loadingPlans.value = true;
  try {
    plans.value = (await listEnabledPlans(code)) || [];
    activeIndex.value = 0;
  } catch (e) {
    console.info(e);
    plans.value = [];
    showToast('会员方案加载失败');
  } finally {
    loadingPlans.value = false;
  }
};

const selectCategory = (code: string) => {
  if (code === activeCategoryCode.value) return;
  activeCategoryCode.value = code;
  checkedAgreement.value = false;
  loadPlans(code);
};

const loadCategories = async () => {
  try {
    categories.value = (await listEnabledPlanCategory()) || [];
    if (!categories.value.length) return;
    // 优先选中当前会员所属分类，否则默认第一个
    const prefer = categories.value.find((c) => c.categoryCode === vip.categoryCode);
    const target = prefer || categories.value[0];
    activeCategoryCode.value = target.categoryCode;
    await loadPlans(target.categoryCode);
  } catch (e) {
    console.info(e);
  }
};

const goProtocol = () => {
  router.push({name: Pages.vipProtocol});
};

const goAlbum = (album: Album) => {
  if (!album?.id) return;
  router.push({
    path: '/album/albumDetail',
    query: {albumId: album.id, albumCreatorMemberId: album.creatorMemberId},
  });
};

// 会员专享：filterType=1 即 NovelFilterType.MEMBER，后端按 paid=true 过滤。
// 不传 channelId 表示跨全站筛选——之前传的是 URL 上的 channelId=0，
// 那是历史遗留的 magic id，后端不认（实测恒返回空）。
const loadVipAlbums = async () => {
  loadingVipAlbums.value = true;
  try {
    const {data} = await useGuessYouLikeChildrenRecommendAlbums(undefined, 1, 10, 0, 1, 0, 0, 0, 0, 0);
    vipAlbums.value = data?.list || [];
  } catch (e) {
    console.info(e);
    vipAlbums.value = [];
  } finally {
    loadingVipAlbums.value = false;
  }
};

// 抢先听：最新上架（channelId 传空表示不限频道）
const loadLatestAlbums = async () => {
  loadingLatestAlbums.value = true;
  try {
    const {data} = await useLatestHotRecommendAlbums(undefined as any, 1, 10);
    latestAlbums.value = (data?.list || []).filter((a) => {
      // 与本页"会员专享"区块避免重复展示
      return !vipAlbums.value.some((v) => String(v.id) === String(a.id));
    }).slice(0, 8);
  } catch (e) {
    console.info(e);
    latestAlbums.value = [];
  } finally {
    loadingLatestAlbums.value = false;
  }
};

const onSubscribe = async () => {
  if (!checkedAgreement.value) {
    showToast('请先阅读并同意会员服务协议');
    return;
  }
  if (!selectedPlan.value?.memberPlan?.id) {
    showToast('请选择会员方案');
    return;
  }
  if (!memberInfo.value?.id) {
    router.push({name: Pages.login});
    return;
  }
  submitting.value = true;
  try {
    const memberPlan = selectedPlan.value.memberPlan;
    const planId = memberPlan.id;
    // oms SPU 创建者是审核通过该方案的管理员（auditBy），createBy 未必有值
    const creatorMemberId = memberPlan.auditBy || memberPlan.createBy || undefined;
    const res = await createVipOrder({creatorMemberId, planId});
    if (!res?.code || res?.code !== '200') {
      showToast(res?.message || '创建订单失败');
      return;
    }
    await router.push({
      path: '/vipOrder/confirm',
      query: {orderId: res.data.id, orderNo: res.data.orderNo},
    });
  } catch (e) {
    console.info(e);
    showToast('网络异常，请稍后重试');
  } finally {
    submitting.value = false;
  }
};

onMounted(async () => {
  await loadVip();
  // 会员专享与抢先听对会员/非会员都展示（会员看"已解锁"，非会员看"解锁入口"）
  loadVipAlbums().then(() => loadLatestAlbums());
  await loadCategories();
});
</script>

<style lang="scss" scoped>
.member-hub {
  min-height: 100%;
  padding: 8px 8px 20px;
  background: #f5f6f8;
}

/* 顶部会员状态 */
.hero {
  border-radius: 14px;
  padding: 16px 14px;
  color: #fff;
  background: linear-gradient(150deg, #2b2f3a 0%, #3d3a45 55%, #23262e 100%);

  &--vip {
    background: linear-gradient(150deg, #221b12 0%, #3b2f1f 56%, #16110b 100%);
  }

  &__user {
    display: flex;
    align-items: center;
  }

  &__avatar {
    flex: none;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 50%;
    object-fit: cover;
    background: #eef2f7;
    border: 1px solid rgba(255, 255, 255, 0.5);
  }

  &__meta {
    min-width: 0;
    margin-left: 0.55rem;
  }

  &__name {
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__status {
    margin-top: 0.2rem;
    font-size: 0.68rem;
    line-height: 1.4;
    opacity: 0.86;
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  &__tier {
    padding: 0 0.4rem;
    border-radius: 0.6rem;
    color: #2b2013;
    font-weight: 600;
    background: linear-gradient(120deg, #f8e7bf, #dcbd84);
    opacity: 1;
  }

  &__tags {
    margin-top: 0.5rem;
  }
}

.tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 0.62rem;

  &--on {
    color: #1f6b3a;
    background: rgba(120, 220, 150, 0.22);
  }

  &--off {
    color: rgba(255, 255, 255, 0.8);
    background: rgba(255, 255, 255, 0.14);
  }
}

/* 通用卡片块 */
.block {
  margin-top: 10px;
  padding: 12px 10px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &--flush {
    padding: 0;
    background: transparent;
    box-shadow: none;
  }

  &--value {
    background: linear-gradient(160deg, #fffaf0 0%, #ffffff 62%);
    border: 1px solid #f3e4c6;
  }

  &__title {
    font-size: 0.86rem;
    font-weight: 700;
    color: #222;
    margin-bottom: 10px;
  }
}

/* 区块标题 */
.sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;

  &__title {
    font-size: 0.88rem;
    font-weight: 800;
    color: #24190c;
  }

  &__sub {
    flex: none;
    font-size: 0.6rem;
    color: #a08a63;
  }
}

/* VIP 值在哪 */
.value-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.value-item {
  padding: 10px 10px 9px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid #f6ecda;

  &__icon {
    font-size: 0.9rem;
  }

  &__title {
    margin-top: 4px;
    font-size: 0.74rem;
    font-weight: 700;
    color: #2c1f0f;
  }

  &__desc {
    margin-top: 2px;
    font-size: 0.6rem;
    line-height: 1.4;
    color: #8b7c63;
  }
}

.state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 120px;
}

/* 分类 tabs */
.cats {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 6px;

  &::-webkit-scrollbar {
    display: none;
  }
}

.cat {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 4.2rem;
  padding: 7px 10px;
  border: 1px solid #e6e8ec;
  border-radius: 10px;
  background: #f7f8fa;
  color: #444;
  cursor: pointer;

  &__name {
    font-size: 0.78rem;
    font-weight: 600;
  }

  &__label {
    font-size: 0.58rem;
    color: #ee5b3f;
  }

  &.active {
    border-color: #dcbd84;
    background: linear-gradient(150deg, #2b2318, #3d3020);
    color: #f8e7bf;
  }
}

/* 方案卡片 */
.plans {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.plan {
  position: relative;
  flex: 1 1 calc(50% - 8px);
  min-width: 8.2rem;
  box-sizing: border-box;
  padding: 12px 12px 10px;
  border-radius: 12px;
  border: 1px solid #e6e8ec;
  background: #fff;
  cursor: pointer;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;

  &.active {
    border-color: #dcbd84;
    box-shadow: 0 0 0 1.5px #dcbd84, 0 6px 16px rgba(120, 90, 30, 0.16);
  }

  &__flag {
    display: none;
    position: absolute;
    top: 0;
    right: 0;
    padding: 2px 8px;
    font-size: 0.58rem;
    font-weight: 600;
    color: #2b2013;
    background: linear-gradient(120deg, #f8e7bf, #dcbd84);
    border-radius: 0 12px 0 10px;
  }

  &.active &__flag {
    display: block;
  }

  &__type {
    display: inline-block;
    padding: 1px 7px;
    font-size: 0.6rem;
    border-radius: 8px;
    color: #8a6d3b;
    background: #fbf3e2;
  }

  &__name {
    margin-top: 4px;
    font-size: 0.82rem;
    font-weight: 700;
    color: #222;
  }

  &__price {
    display: flex;
    align-items: baseline;
    margin-top: 4px;

    .sym {
      font-size: 0.72rem;
      font-weight: 600;
      color: #ee5b3f;
    }

    .num {
      font-size: 1.5rem;
      font-weight: 800;
      line-height: 1.05;
      color: #ee5b3f;
    }

    .orig {
      margin-left: 6px;
      font-size: 0.66rem;
      text-decoration: line-through;
      color: #9aa0a6;
    }
  }

  &__renew {
    margin-top: 2px;
    font-size: 0.62rem;
    color: #888;
  }

  &__promo {
    display: inline-block;
    margin-top: 5px;
    padding: 2px 7px;
    font-size: 0.6rem;
    border-radius: 6px;
    color: #8a6d3b;
    background: #fbf3e2;
  }

  &__hint {
    margin-top: 4px;
    font-size: 0.6rem;
    color: #9aa0a6;
  }
}

/* 权益 */
.benefits {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.benefit {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: 8px;
  background: #f7f8fa;
  font-size: 0.7rem;
  color: #333;

  &__dot {
    color: #c9a25e;
    font-weight: 700;
  }
}

/* 专辑横滑区（会员专享 / 抢先听 共用） */
.album-row {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 4px;

  &::-webkit-scrollbar {
    display: none;
  }
}

.album {
  flex: none;
  width: 6.2rem;
  cursor: pointer;

  &__cover {
    position: relative;
    width: 6.2rem;
    height: 6.2rem;
    border-radius: 10px;
    overflow: hidden;
    background: #e7e7e7;
  }

  &__img {
    width: 100%;
    height: 100%;
    display: block;
  }

  &__badge {
    position: absolute;
    top: 6px;
    left: 6px;
    padding: 1px 6px;
    font-size: 0.54rem;
    font-weight: 700;
    color: #2b2013;
    background: linear-gradient(120deg, #f8e7bf, #dcbd84);
    border-radius: 8px;

    &--new {
      color: #fff;
      background: linear-gradient(120deg, #ff8a5c, #ee5b3f);
    }
  }

  &__name {
    margin-top: 6px;
    font-size: 0.72rem;
    font-weight: 600;
    color: #222;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__meta {
    margin-top: 2px;
    font-size: 0.6rem;
    color: #9aa0a6;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__btn {
    display: inline-block;
    margin-top: 5px;
    padding: 1px 8px;
    font-size: 0.58rem;
    font-weight: 600;
    color: #7a5c22;
    border: 1px solid #e9d5ad;
    border-radius: 9px;
    background: #fffaf0;
  }
}

/* 底部开通栏 */
.footer {
  margin-top: 12px;
  padding: 12px 12px 14px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  .agreement {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 10px;
    font-size: 0.7rem;
    color: #666;

    input[type='checkbox'] {
      width: 14px;
      height: 14px;
      accent-color: #c9a25e;
    }

    .link {
      padding: 0;
      border: none;
      background: none;
      color: #c9a25e;
      font-size: 0.7rem;
      cursor: pointer;
    }
  }

  :deep(.van-button) {
    height: 40px;
    border: none;
    font-size: 0.86rem;
    font-weight: 600;
    color: #33240f;
    background: linear-gradient(120deg, #f4dfb4, #c9a25e);
    box-shadow: 0 4px 12px rgba(120, 90, 30, 0.18);

    &.van-button--disabled {
      opacity: 0.55;
      box-shadow: none;
    }
  }
}
</style>