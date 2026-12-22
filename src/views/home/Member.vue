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
            <!-- 多类型叠加时不写单个到期日，避免把某一类的有效期说成全部 -->
            <span v-if="ownedCategoryCodes.length > 1">等 {{ ownedCategoryCodes.length }} 类会员生效中</span>
            <template v-else>
              <span v-if="endDateText">有效期至 {{ endDateText }}</span>
              <span>剩余 {{ vip.remainDays }} 天</span>
            </template>
          </p>
          <p v-else class="hero__status">开通会员，畅听全站付费内容</p>
        </div>
      </div>
      <div v-if="!loadingVip && vipList.length" class="hero__tags">
        <!-- 多类型可叠加，这里把所有生效中的会员都列出来，用户一眼看到自己买了哪几个 -->
        <span v-for="item in vipList" :key="item.subscriptionId ?? item.planName" class="tag tag--owned">
          {{ ownedTagName(item) }} · 剩余 {{ item.remainDays }} 天
        </span>
        <span v-if="vip.autoRenew" class="tag tag--on">自动续费已开启</span>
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
    <section ref="plansSectionRef" class="block">
      <div class="sec-head">
        <span class="sec-head__title">会员套餐</span>
        <!-- 当前分类已是自己开通的类型时，副标题直接说明"无需重复购买"，避免用户误以为还要再买一次 -->
        <span v-if="isOwnedCategory" class="sec-head__sub sec-head__sub--owned">已开通 · 无需重复购买</span>
        <span v-else-if="activeCategoryLabel" class="sec-head__sub">{{ activeCategoryLabel }}</span>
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
          <!-- 已开通的类型在 tab 上就打标，用户在选套餐前就能看到 -->
          <span v-if="isOwnedCategoryOf(c)" class="cat__owned">已开通</span>
          <span v-else-if="c.bestPlanPromotionLabel" class="cat__label">{{ c.bestPlanPromotionLabel }}</span>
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
            :class="{ active: idx === activeIndex, 'plan--owned': isOwnedCategory }"
            @click="onSelectPlan(idx)"
        >
          <!-- 已开通类型不再给"已选"角标，改成身份角标：当前正在生效的套餐 / 同类型其它时长 -->
          <template v-if="isOwnedCategory">
            <div class="plan__badge" :class="{ 'plan__badge--current': isCurrentPlan(p) }">
              {{ isCurrentPlan(p) ? '当前套餐' : '已开通' }}
            </div>
          </template>
          <div v-else class="plan__flag">已选</div>
          <div v-if="showType(p.memberPlan)" class="plan__type">{{ p.memberPlan.planType }}</div>
          <div class="plan__name">{{ p.memberPlan.planName }}</div>
          <div class="plan__price">
            <span class="sym">￥</span>
            <span class="num">{{ p.memberPlan.promotionPrice }}</span>
            <span v-if="p.memberPlan.originalPrice" class="orig">￥{{ p.memberPlan.originalPrice }}</span>
          </div>
          <div v-if="showRenew(p.memberPlan)" class="plan__renew">续费价 ￥{{ p.memberPlan.renewPrice }}</div>
          <div v-if="p.memberPlan.promotionLabelDesc && !isOwnedCategory" class="plan__promo">{{ p.memberPlan.promotionLabelDesc }}</div>
          <div v-if="p.memberPlan.priceHintDesc && !isOwnedCategory" class="plan__hint">{{ p.memberPlan.priceHintDesc }}</div>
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

    <!-- 其它会员类型推荐：已开通某类型时，购买入口让位给"还能买什么"，而不是继续推同一类型 -->
    <section v-if="recommendCategories.length" ref="recommendSectionRef" class="block block--rec">
      <div class="sec-head">
        <span class="sec-head__title">{{ isOwnedCategory ? '已开通 · 更多权益推荐' : '更多会员权益' }}</span>
        <span class="sec-head__sub">{{ isOwnedCategory ? '不同类型可叠加，权益不冲突' : '不同类型覆盖不同权益' }}</span>
      </div>
      <div class="rec-list">
        <div v-for="c in recommendCategories" :key="c.id" class="rec" @click="goCategory(c)">
          <div class="rec__head">
            <span class="rec__name">{{ c.categoryName }}</span>
            <span v-if="c.bestPlanPromotionLabel" class="rec__tag">{{ c.bestPlanPromotionLabel }}</span>
          </div>
          <p v-if="c.categoryDesc" class="rec__desc">{{ c.categoryDesc }}</p>
          <div v-if="recommendBenefitNames(c).length" class="rec__benefits">
            <span v-for="name in recommendBenefitNames(c)" :key="name" class="rec__benefit">✓ {{ name }}</span>
          </div>
          <div class="rec__foot">
            <span v-if="recommendBestPlan(c)" class="rec__price">
              <span class="sym">￥</span>{{ recommendBestPlan(c)?.memberPlan?.promotionPrice }}<span class="unit"> 起</span>
            </span>
            <span v-else class="rec__price rec__price--empty">查看方案</span>
            <span class="rec__btn">去开通</span>
          </div>
        </div>
      </div>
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

    <!-- 已开通当前类型：页面内轻量说明 + 引导看其它权益，不再常驻支付按钮 -->
    <section v-if="isOwnedCategory" class="block block--owned">
      <div class="owned">
        <p class="owned__title">「{{ activeCategoryLabel || tierName }}」已开通</p>
        <p class="owned__meta">
          <!-- 多类型叠加时，这里的到期时间必须取"当前 tab 这个类型"的订阅，不能取主身份那条 -->
          <span v-if="currentOwnedEndText">有效期至 {{ currentOwnedEndText }}</span>
          <span v-if="currentOwned?.remainDays">剩余 {{ currentOwned.remainDays }} 天</span>
          <span v-if="currentOwned?.planName">{{ currentOwned.planName }}</span>
        </p>
        <p class="owned__tip">同一类型无需重复购买，会员期内的权益已生效</p>
      </div>
      <van-button
          v-if="recommendCategories.length"
          type="primary"
          block
          round
          @click="scrollToRecommend"
      >
        看看其它会员权益（{{ recommendCategories.length }}）
      </van-button>
      <van-button v-else type="primary" block round disabled>该类型已开通</van-button>
    </section>

    <!-- 支付面板：选中套餐时从底部弹出，平时不占页面空间 -->
    <van-popup
        v-model:show="payPanelVisible"
        position="bottom"
        round
        safe-area-inset-bottom
        class="pay-sheet"
    >
      <div class="pay-sheet__inner">
        <div class="pay-sheet__head">
          <span class="pay-sheet__title">确认开通</span>
          <van-icon name="cross" class="pay-sheet__close" @click="payPanelVisible = false"/>
        </div>
        <div class="pay-sheet__plan">
          <div class="pay-sheet__name">{{ selectedPlanName }}</div>
          <div class="pay-sheet__price">
            <span class="sym">￥</span>{{ selectedPlan?.memberPlan?.promotionPrice }}
          </div>
        </div>
        <p v-if="selectedPlan?.memberPlan?.promotionLabelDesc" class="pay-sheet__promo">
          {{ selectedPlan?.memberPlan?.promotionLabelDesc }}
        </p>
        <label class="agreement">
          <input type="checkbox" v-model="checkedAgreement"/>
          <span>我已阅读并同意</span>
          <button class="link" type="button" @click.stop="goProtocol">《会员服务协议》</button>
        </label>
        <van-button
            type="primary"
            block
            round
            :class="{ 'is-idle': !checkedAgreement }"
            :loading="submitting"
            @click="onSubscribe"
        >
          {{ ctaText }}
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onMounted, reactive, ref, watch} from 'vue';
import {storeToRefs} from 'pinia';
import {useRoute, useRouter} from 'vue-router';
import {format} from 'date-fns';
import {showToast} from 'vant';
import {useProfileStore} from '@/stores/member_store.ts';
import {useOrderStore} from '@/stores/order_store.ts';
import {useMemberVipCurrent, useMemberVipList} from '@/api/member/member_api.ts';
import {useAvailableCoupons} from '@/api/order/coupon_api.ts';
import {
  useGuessYouLikeChildrenRecommendAlbums,
  useLatestHotRecommendAlbums,
} from '@/api/recommend/recommend_api.ts';
import MemberBenefitsCompare from '@/views/member/plans/MemberBenefitsCompare.vue';
import defaultAvatarUrl from '@/assets/images/avatar_default.png';
import {isOk, resultMessage} from '@/utils/result.ts';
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
/** 支付面板：选中套餐后从底部弹出，关掉即回到浏览态，避免支付按钮常驻页面 */
const payPanelVisible = ref(false);
const vipAlbums = ref<Album[]>([]);
const loadingVipAlbums = ref(false);
const latestAlbums = ref<Album[]>([]);
const loadingLatestAlbums = ref(false);

// 套餐区 / 推荐区的锚点：底部"看看其它权益"与推荐卡跳转都要滚到对应区块
const plansSectionRef = ref<HTMLElement | null>(null);
const recommendSectionRef = ref<HTMLElement | null>(null);
// 推荐位所需的其它分类方案（categoryCode -> 方案列表）。分类是懒加载的，这里按分类缓存，避免来回切 tab 重复请求
const recommendPlansMap = reactive<Record<string, MemberPlanRespModel[]>>({});

const vip = reactive<MemberVipCurrent>({vip: false, remainDays: 0, autoRenew: false});

/**
 * 当前全部生效中的订阅。
 * 会员类型可叠加（SVIP + VIP + 儿童…），只取一条会导致"买过的类型仍让再买"，
 * 所以判断已开通状态、展示已购身份都以这份列表为准；vip 只作主身份（到期最晚那条）展示用。
 */
const vipList = ref<MemberVipCurrent[]>([]);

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

// 已开通的会员类型：categoryCode -> 该类型的生效订阅。
// 同一类型若存在多条历史订阅，保留到期最晚的一条，避免旧卡覆盖新卡。
const ownedMap = computed<Record<string, MemberVipCurrent>>(() => {
  const map: Record<string, MemberVipCurrent> = {};
  for (const item of vipList.value) {
    const code = String(item.categoryCode || '');
    if (!code) continue;
    const exist = map[code];
    if (!exist || toTimestamp(item.endTime) > toTimestamp(exist.endTime)) {
      map[code] = item;
    }
  }
  return map;
});

const ownedCategoryCodes = computed(() => Object.keys(ownedMap.value));

// 当前 tab 对应类型的生效订阅（已开通时用于展示该类型自己的到期时间/套餐名）
const currentOwned = computed<MemberVipCurrent | null>(
    () => ownedMap.value[activeCategoryCode.value] || null,
);

const currentOwnedEndText = computed(() => {
  const d = toDate(currentOwned.value?.endTime);
  return d ? format(d, 'yyyy-MM-dd') : '';
});

// 当前 tab 是否是自己已开通的类型：是则整块套餐只做展示，不给购买入口
const isOwnedCategory = computed(() => !!currentOwned.value);

const isOwnedCategoryOf = (c: MemberPlanCategory) => !!ownedMap.value[c.categoryCode];

// 该方案是否就是"当前 tab 类型"正在生效的套餐（同类型下的不同时长卡要区分"当前套餐"与"已开通"）
const isCurrentPlan = (p: MemberPlanRespModel) => {
  const planId = p?.memberPlan?.id;
  if (planId === undefined || planId === null) return false;
  const owned = currentOwned.value || vip;
  if (owned?.planId === undefined || owned?.planId === null) return false;
  return String(planId) === String(owned.planId);
};

// 推荐位：排除所有已开通类型与当前正在浏览的类型，避免"推荐我已买过的"
const recommendCategories = computed(() =>
    categories.value.filter(
        (c) => !isOwnedCategoryOf(c) && c.categoryCode !== activeCategoryCode.value,
    ),
);

// 推荐位按"最低促销价"选方案（与"￥x 起"文案口径一致），价格异常时退回列表首个
const recommendBestPlan = (c: MemberPlanCategory): MemberPlanRespModel | null => {
  const list = recommendPlansMap[c.categoryCode] || [];
  if (!list.length) return null;
  return list.reduce((min, cur) => {
    const curPrice = Number(cur?.memberPlan?.promotionPrice);
    const minPrice = Number(min?.memberPlan?.promotionPrice);
    if (!Number.isFinite(curPrice)) return min;
    if (!Number.isFinite(minPrice)) return cur;
    return curPrice < minPrice ? cur : min;
  }, list[0]);
};

// 推荐位最多展示 3 条权益名，避免卡片被撑高
const recommendBenefitNames = (c: MemberPlanCategory) =>
    (recommendBestPlan(c)?.benefits || []).slice(0, 3).map((b) => b.benefitName);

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

// 同一类型有多条订阅时用于比"谁到期更晚"；解析失败按 0 处理，保证不会盖掉正常数据
const toTimestamp = (v?: string | number | null): number => {
  const d = toDate(v);
  return d ? d.getTime() : 0;
};

// 已购标签上的类型名：优先分类名，其次套餐名
const ownedTagName = (item: MemberVipCurrent) => {
  const cat = categories.value.find((c) => c.categoryCode === item.categoryCode);
  return cat?.categoryName || item.planName || '会员';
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
    const {data} = await useMemberVipList();
    vipList.value = Array.isArray(data) ? data : [];
  } catch (e) {
    // 后端未部署列表接口时退回单条接口，至少不影响主身份展示
    console.warn('获取会员订阅列表失败，回退单条接口', e);
    try {
      const {data} = await useMemberVipCurrent();
      vipList.value = data?.vip ? [data] : [];
    } catch (err) {
      vipList.value = [];
    }
  } finally {
    // 主身份取到期最晚的一条（后端已按 end_time desc 返回）
    if (vipList.value.length) Object.assign(vip, vipList.value[0]);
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
    // 顺手写入推荐位缓存：用户从这个分类切走后，推荐卡不必再发一次同样的请求
    recommendPlansMap[code] = plans.value;
    // 已开通类型默认选中"当前正在生效"的套餐，权益区展示的才是用户真正买到的东西
    const ownedIdx = plans.value.findIndex((p) => isCurrentPlan(p));
    activeIndex.value = ownedIdx >= 0 ? ownedIdx : 0;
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
  payPanelVisible.value = false;
  loadPlans(code);
};

// 已开通类型的套餐卡片只做展示，不允许改选（否则底部 CTA、续费价会误导成"再买一次"）
const onSelectPlan = (idx: number) => {
  if (isOwnedCategory.value) {
    // 之前直接 return，用户点卡片毫无反馈，会以为"点了不让我支付"
    showToast('该类型已开通，无需重复购买');
    return;
  }
  activeIndex.value = idx;
  // 选中即弹支付面板，用户不用再往下找支付入口
  payPanelVisible.value = true;
};

// 推荐卡点击：切到目标分类并滚到套餐区，用户不必自己找 tab
const goCategory = async (c: MemberPlanCategory) => {
  selectCategory(c.categoryCode);
  await nextTick();
  plansSectionRef.value?.scrollIntoView({behavior: 'smooth', block: 'start'});
};

const scrollToRecommend = () => {
  recommendSectionRef.value?.scrollIntoView({behavior: 'smooth', block: 'start'});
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

/**
 * 取当前方案下最划算的一张可用券（面额最大）。
 * 拉不到就返回 undefined，让订单按原价走，绝不因为券接口抖动阻塞下单。
 */
const pickBestCouponCode = async (price?: string | number | null) => {
  const amount = Number(price ?? 0);
  if (!amount) {
    return undefined;
  }
  try {
    const {data} = await useAvailableCoupons('VIP', amount);
    const best = (Array.isArray(data) ? data : [])
        .filter((item) => item?.usable)
        .sort((a, b) => Number(b.discountAmount ?? 0) - Number(a.discountAmount ?? 0))[0];
    return best?.couponCode || undefined;
  } catch (e) {
    console.info(e);
    return undefined;
  }
};

const onSubscribe = async () => {
  // 双保险：已开通类型即使被脚本触发也不允许再下单
  if (isOwnedCategory.value) {
    showToast('该会员类型已开通，无需重复购买');
    return;
  }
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
    // 会员购买支持用券：本页不放开选券交互（详情页可选），直接带上当前最优的一张，
    // 服务端仍会重判归属/门槛/适用范围，不可用时自动按原价下单并给出提示
    const couponCode = await pickBestCouponCode(memberPlan.promotionPrice);
    const res = await createVipOrder({creatorMemberId, planId, couponCode});
    // 后端 code 是数字 200，必须按字符串归一化后比较，否则下单成功也会被判失败（不跳转）
    if (!isOk(res)) {
      showToast(resultMessage(res, '创建订单失败'));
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

// 推荐位方案懒加载：只补新出现的分类，已缓存的直接复用，避免切 tab 反复请求
const loadRecommendPlans = async () => {
  const codes = recommendCategories.value.map((c) => c.categoryCode);
  await Promise.all(
      codes
          .filter((code) => !recommendPlansMap[code])
          .map(async (code) => {
            try {
              recommendPlansMap[code] = (await listEnabledPlans(code)) || [];
            } catch (e) {
              console.info(e);
              // 缓存空数组：失败的分类不在每次渲染时重复请求
              recommendPlansMap[code] = [];
            }
          }),
  );
};

onMounted(async () => {
  await loadVip();
  // 会员专享与抢先听对会员/非会员都展示（会员看"已解锁"，非会员看"解锁入口"）
  loadVipAlbums().then(() => loadLatestAlbums());
  await loadCategories();
});

// 分类加载完成 / 切换 tab / 会员态变化都会改变推荐集合，联动补齐推荐方案
watch(
    () => recommendCategories.value.map((c) => c.categoryCode).join(','),
    () => loadRecommendPlans(),
    {immediate: true},
);
</script>

<style lang="scss" scoped>
.member-hub {
  min-height: 100%;
  padding: 8px 8px 20px;
  background: $page-bg;
}

/* 顶部会员状态 */
.hero {
  border-radius: 16px;
  padding: 16px 14px;
  color: #fff;
  background: $brand-gradient;
  box-shadow: 0 10px 24px rgba(217, 67, 44, 0.2);

  &--vip {
    /* 会员态用主色 + 一层金色内高光，不再整块变棕 */
    background: $brand-gradient;
    box-shadow: 0 10px 24px rgba(217, 67, 44, 0.24), inset 0 0 0 1px rgba(255, 220, 150, 0.35);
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
    color: #4a3312;
    font-weight: 600;
    background: linear-gradient(120deg, #ffe9c0, $gold-500);
    opacity: 1;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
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

  /* 已购身份标签：在深色 hero 上取半透明白，和"自动续费"标签视觉同级但更中性 */
  &--owned {
    color: rgba(255, 255, 255, 0.94);
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.2);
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
  background: $surface;
  border-radius: 14px;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &--flush {
    padding: 0;
    background: transparent;
    box-shadow: none;
  }

  &--value {
    background: $brand-gradient-soft;
    border: 1px solid $brand-100;
  }

  &__title {
    font-size: 0.86rem;
    font-weight: 700;
    color: $ink-900;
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
    color: $ink-900;
  }

  &__sub {
    flex: none;
    font-size: 0.6rem;
    color: $ink-400;
  }

  /* 已开通状态的副标题：用主色强调，和普通分类名区分开 */
  &__sub--owned {
    color: $brand-600;
    font-weight: 600;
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
  background: $surface;
  border: 1px solid $line;

  &__icon {
    font-size: 0.9rem;
  }

  &__title {
    margin-top: 4px;
    font-size: 0.74rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__desc {
    margin-top: 2px;
    font-size: 0.6rem;
    line-height: 1.4;
    color: $ink-500;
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
  border: 1px solid $line-strong;
  border-radius: 10px;
  background: $surface-sunken;
  color: $ink-700;
  cursor: pointer;

  &__name {
    font-size: 0.78rem;
    font-weight: 600;
  }

  &__label {
    font-size: 0.58rem;
    color: $brand-600;
  }

  /* 已开通标记：绿色，和促销标签（主色）视觉上区分 */
  &__owned {
    font-size: 0.58rem;
    font-weight: 600;
    color: $success;
  }

  &.active {
    border-color: $brand-500;
    background: $brand-100;
    color: $brand-700;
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
  border: 1px solid $line-strong;
  background: $surface;
  cursor: pointer;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;

  &.active {
    border-color: $brand-500;
    box-shadow: 0 0 0 1.5px $brand-500, 0 6px 16px rgba(217, 67, 44, 0.16);
  }

  &__flag {
    display: none;
    position: absolute;
    top: 0;
    right: 0;
    padding: 2px 8px;
    font-size: 0.58rem;
    font-weight: 600;
    color: #fff;
    background: $brand-gradient;
    border-radius: 0 12px 0 10px;
  }

  &.active &__flag {
    display: block;
  }

  /* 已开通类型：卡片降级成"身份展示"，去掉可点击的选中态与价格对比 */
  &--owned {
    cursor: default;

    &.active {
      border-color: $line-strong;
      box-shadow: none;
    }

    .plan__name {
      color: $ink-700;
    }

    .plan__price .num,
    .plan__price .sym {
      color: $ink-500;
    }

    .plan__price .orig {
      display: none;
    }
  }

  /* 已开通类型的身份角标：常驻显示，不再依赖选中态 */
  &__badge {
    position: absolute;
    top: 0;
    right: 0;
    padding: 2px 8px;
    font-size: 0.58rem;
    font-weight: 600;
    color: $ink-500;
    background: $surface-sunken;
    border-radius: 0 12px 0 10px;

    &--current {
      color: #4a3312;
      background: linear-gradient(120deg, #ffe9c0, $gold-500);
    }
  }

  &__type {
    display: inline-block;
    padding: 1px 7px;
    font-size: 0.6rem;
    border-radius: 8px;
    color: $brand-600;
    background: $brand-100;
  }

  &__name {
    margin-top: 4px;
    font-size: 0.82rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__price {
    display: flex;
    align-items: baseline;
    margin-top: 4px;

    .sym {
      font-size: 0.72rem;
      font-weight: 600;
      color: $brand-600;
    }

    .num {
      font-size: 1.5rem;
      font-weight: 800;
      line-height: 1.05;
      color: $brand-600;
    }

    .orig {
      margin-left: 6px;
      font-size: 0.66rem;
      text-decoration: line-through;
      color: $ink-400;
    }
  }

  &__renew {
    margin-top: 2px;
    font-size: 0.62rem;
    color: $ink-500;
  }

  &__promo {
    display: inline-block;
    margin-top: 5px;
    padding: 2px 7px;
    font-size: 0.6rem;
    border-radius: 6px;
    color: $brand-600;
    background: $brand-100;
  }

  &__hint {
    margin-top: 4px;
    font-size: 0.6rem;
    color: $ink-400;
  }
}

/* 其它会员类型推荐（已开通时承接购买入口） */
.block--rec {
  background: $brand-gradient-soft;
  border: 1px solid $brand-100;
}

.rec-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rec {
  padding: 10px 10px 9px;
  border-radius: 12px;
  background: $surface;
  border: 1px solid $line;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:active {
    border-color: $brand-200;
    box-shadow: 0 4px 12px rgba(217, 67, 44, 0.1);
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__name {
    font-size: 0.82rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__tag {
    padding: 1px 6px;
    font-size: 0.56rem;
    font-weight: 600;
    border-radius: 6px;
    color: $brand-600;
    background: $brand-100;
  }

  &__desc {
    margin-top: 3px;
    font-size: 0.62rem;
    line-height: 1.45;
    color: $ink-500;
  }

  &__benefits {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 6px;
  }

  &__benefit {
    font-size: 0.6rem;
    color: $ink-700;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 8px;
  }

  &__price {
    font-size: 0.8rem;
    font-weight: 800;
    color: $brand-600;

    .sym {
      font-size: 0.66rem;
    }

    .unit {
      font-size: 0.6rem;
      font-weight: 500;
      color: $ink-400;
    }

    &--empty {
      font-size: 0.66rem;
      font-weight: 500;
      color: $ink-400;
    }
  }

  &__btn {
    padding: 3px 10px;
    font-size: 0.62rem;
    font-weight: 600;
    color: #fff;
    border-radius: 10px;
    background: $brand-gradient;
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
  background: $surface-sunken;
  font-size: 0.7rem;
  color: $ink-800;

  &__dot {
    color: $brand-500;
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
    color: #4a3312;
    background: linear-gradient(120deg, #ffe9c0, $gold-500);
    border-radius: 8px;

    &--new {
      color: #fff;
      background: $brand-gradient;
    }
  }

  &__name {
    margin-top: 6px;
    font-size: 0.72rem;
    font-weight: 600;
    color: $ink-900;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__meta {
    margin-top: 2px;
    font-size: 0.6rem;
    color: $ink-400;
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
    color: $brand-600;
    border: 1px solid $brand-200;
    border-radius: 9px;
    background: $brand-50;
  }
}

/* 已开通当前类型：页面内的状态说明，不再是常驻支付栏 */
.block--owned {
  .owned {
    margin-bottom: 10px;

    &__title {
      font-size: 0.84rem;
      font-weight: 700;
      color: $ink-900;
    }

    &__meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
      font-size: 0.63rem;
      color: $brand-600;
    }

    &__tip {
      margin-top: 3px;
      font-size: 0.6rem;
      color: $ink-400;
    }
  }
}

/* 协议行：支付面板与已开通区块共用 */
.agreement {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 10px;
  font-size: 0.7rem;
  color: $ink-600;

  input[type='checkbox'] {
    width: 14px;
    height: 14px;
    accent-color: $brand-500;
  }

  .link {
    padding: 0;
    border: none;
    background: none;
    color: $brand-600;
    font-size: 0.7rem;
    cursor: pointer;
  }
}

.block--owned,
.pay-sheet {
  :deep(.van-button) {
    height: 42px;
    border: none;
    border-radius: 12px;
    font-size: 0.86rem;
    font-weight: 600;
    color: #fff;
    background: $brand-gradient;
    box-shadow: 0 6px 16px rgba(217, 67, 44, 0.24);

    /* 未勾协议时只做弱化，不 disabled：disabled 的按钮点了没反馈，
       用户会以为"点了没让支付" */
    &.is-idle {
      opacity: 0.55;
      box-shadow: none;
    }
  }
}

/* 底部支付面板：选中套餐才弹出，平时不占页面空间 */
.pay-sheet {
  padding: 14px 14px calc(14px + env(safe-area-inset-bottom));

  &__inner {
    max-width: 560px;
    margin: 0 auto;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  &__title {
    font-size: 0.92rem;
    font-weight: 800;
    color: $ink-900;
  }

  &__close {
    padding: 4px;
    font-size: 1rem;
    color: $ink-400;
    cursor: pointer;
  }

  &__plan {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 12px;
    background: $brand-50;
    border: 1px solid $brand-100;
  }

  &__name {
    min-width: 0;
    font-size: 0.82rem;
    font-weight: 700;
    color: $brand-700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__price {
    flex: none;
    font-size: 1.3rem;
    font-weight: 800;
    color: $brand-600;
    line-height: 1;

    .sym {
      font-size: 0.72rem;
      margin-right: 1px;
    }
  }

  &__promo {
    margin-top: 8px;
    padding: 2px 8px;
    display: inline-block;
    font-size: 0.6rem;
    border-radius: 6px;
    color: $brand-600;
    background: $brand-100;
  }

  .agreement {
    margin-top: 12px;
  }
}
</style>