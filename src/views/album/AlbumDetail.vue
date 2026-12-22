<template>
  <div class="album-detail-container">
    <HeaderTop go-back="true" variant="brand" :head-title="headerTitle">
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-icon class="action-button" name="more-o" @click="showAlbumShare=true"/>
      </template>
    </HeaderTop>
    <!-- 与「声音详情」同一套浅色调：品牌浅渐变舞台 + 白卡，不再用深色模糊封面做底 -->
    <header class="album-hero">
      <div class="album-hero__top">
        <div class="album-hero__cover">
          <img :src="albumInfo.coverUrl" alt=""/>
        </div>
        <div class="album-hero__meta">
          <h1 class="album-hero__title">{{ albumInfo.name }}</h1>
          <p class="album-hero__author">
            <img :src="creatorMember.avatarUrl" alt=""/>
            <span>听友 {{ creatorMember.nickname }}({{ creatorMember.uid }})</span>
            <!-- 入驻达人标识：来自搜推达人索引，未入驻不展示，避免每张专辑都占一个空位 -->
            <span v-if="creatorTag" class="album-hero__creator-tag">
              <van-icon name="medal-o"/>
              {{ creatorTag.partnerLevel ? creatorTag.partnerLevel + '级入驻达人' : '入驻达人' }}
            </span>
            <!-- 关注作者：看自己的专辑时不展示；乐观更新，失败回滚 -->
            <button
                v-if="!isCreator"
                type="button"
                class="album-hero__follow"
                :class="{'is-followed': authorFollowed}"
                :disabled="followBusy"
                @click="toggleFollow"
            >
              <van-icon :name="authorFollowed ? 'success' : 'plus'"/>
              <span>{{ authorFollowed ? '已关注' : '关注' }}</span>
            </button>
          </p>
          <p class="album-hero__desc">{{ albumInfo.sellPoint }}</p>
        </div>
      </div>
      <!-- 收费条：付费/会员专享专辑必须在这里说清楚"要钱"，否则用户点进来看不出是付费内容 -->
      <div v-if="showChargeBar" class="album-charge">
        <div class="album-charge__main">
          <span class="album-charge__badge">{{ isVipAlbum ? 'VIP 专享' : '付费专辑' }}</span>
          <span v-if="priceText" class="album-charge__price">{{ priceText }}</span>
          <span v-if="albumAccess?.trialHint" class="album-charge__trial">{{ albumAccess.trialHint }}</span>
        </div>
        <button
            v-if="!chargeEntitled && chargePayable"
            type="button"
            class="album-charge__cta"
            @click="showPaywall = true"
        >
          {{ canBuyAlbum ? '购买整张' : '开通会员' }}
        </button>
        <span v-else-if="chargeEntitled" class="album-charge__owned">
          <van-icon name="passed"/>
          {{ albumAccess?.entitledReason || '已解锁' }}
        </span>
      </div>
      <div class="album-hero__stats">
        <p><b>{{ albumInfo.commentCount }}</b><span>评论数</span></p>
        <p><b>{{ albumInfo.shareCount }}</b><span>分享数</span></p>
        <p><b>{{ albumInfo.viewsCount }}</b><span>播放量</span></p>
        <p><b>{{ albumInfo.subscriptionCount }}</b><span>订阅量</span></p>
      </div>
      <div v-if="albumInfo.attributeValues?.length" class="album-hero__tags">
        <van-tag v-for="(attrWithVal, index) in albumInfo.attributeValues"
                 :key="index"
                 mark
                 color="#fff2ee" text-color="#d9432c"
                 type="primary">
          {{ attrWithVal.attributeValueName }}
        </van-tag>
      </div>
    </header>
    <section class="album-brief">
      <h2 class="album-brief__title">{{ albumInfo.name }}</h2>
      <p class="album-brief__text" :style="{fontFamily: descriptionFontFamily}">{{ albumInfo.description }}</p>
    </section>
    <section class="album-team">
      <p class="album-team__label">创作团队</p>
      <p class="album-team__member">
        <img :src="creatorMember.avatarUrl" alt=""/>
        听友 {{ creatorMember.nickname }}({{ creatorMember.uid }})
      </p>
    </section>
    <!--浮动面板-->
    <van-floating-panel v-model:height="height" :anchors="anchors">
      <div class="media-container">
        <div class="media-container__header">
          <button class="album-action album-action--primary">
            <van-icon name="play"/>
            <span>{{ latestListenHistory?.mediaTitle ? '继续播放' : '开始播放' }}</span>
          </button>
          <button v-if="!isSubscribed"
                  class="album-action album-action--ghost"
                  @click="addSubscription(albumInfo.creatorMemberId,albumInfo.id)">
            <van-icon name="plus"/>
            <span>免费订阅</span>
          </button>
          <button v-else
                  class="album-action album-action--ghost is-subscribed"
                  @click="cancelSubscription(albumInfo.creatorMemberId,albumInfo.id)">
            <van-icon name="success"/>
            <span>已订阅</span>
          </button>
        </div>
        <div class="media-container__tabs">
          <!-- 内容 -->
          <div class="media-container__tabbar">
            <van-tabs v-model:active="currentActivity" lazy-render @clickTab="onTabClick" animated
                      :scrollspy="false" class="media-container__tabbar-tabs">
              <van-tab v-for="(item) in mediaMenus" :key="item.name" :name="item.name">
                <template #title>
                  <van-icon v-if="item.icon" :name="item.icon"/>
                  <div v-if="!item.icon"> {{ item.label }}</div>
                </template>
              </van-tab>
            </van-tabs>
            <!-- 「更多」不是页面，点开后在当前页弹出操作面板 -->
            <button type="button" class="media-container__more" aria-label="更多操作" @click="showMoreActions = true">
              <van-icon name="ellipsis" size="18"/>
            </button>
          </div>
          <div class="media-container__content">
            <!-- 子路由组件也把 albumId 存成常量，换专辑时必须整体重建，否则 Tab 内容仍是上一张专辑；
                 mediaKey 在购买成功后自增，用来让作品列表重新拉一次鉴权态 -->
            <RouterView :key="albumId + '-' + mediaKey"/>
          </div>
        </div>
      </div>
    </van-floating-panel>

    <!-- 付费墙：复用统一的购买/开通弹层，避免详情页再写一套下单逻辑 -->
    <AlbumPaywallSheet
        v-model:show="showPaywall"
        :album-name="albumInfo.name"
        :cover-url="albumInfo.coverUrl"
        :fee-type="albumAccess?.feeType || albumInfo.feeType"
        :price="Number(albumAccess?.price || 0)"
        :album-id="albumId"
        :creator-member-id="albumInfo.creatorMemberId"
        :episode-label="albumAccess?.trialHint ? '整张专辑 · ' + albumAccess.trialHint : '整张专辑'"
        reason="购买后长期可听，会员期内无需重复购买"
        @purchased="onPurchased"
    />

    <van-share-sheet
        v-model:show="showAlbumShare"
        title="分享至"
        :options="shareOptions"
        @select="onAlbumShareSelect"
    />

    <!-- 「更多」不是独立页面，点开后在当前页弹出操作面板 -->
    <van-popup v-model:show="showMoreActions" position="bottom" round class="album-more-sheet">
      <div class="album-more-sheet__head">
        <p class="album-more-sheet__title">{{ albumInfo.name || '专辑' }}</p>
        <p class="album-more-sheet__sub">更多操作</p>
      </div>
      <div class="album-more-sheet__grid">
        <button
            v-for="action in moreActions"
            :key="action.key"
            type="button"
            class="more-item"
            @click="onMoreAction(action.key)"
        >
          <span class="more-item__icon">
            <van-icon :name="action.icon" size="20"/>
          </span>
          <span class="more-item__text">{{ action.text }}</span>
        </button>
      </div>
      <div class="album-more-sheet__foot">
        <van-button block round @click="showMoreActions = false">取消</van-button>
      </div>
    </van-popup>
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {computed, onMounted, onUnmounted, ref, toRefs, watch} from "vue";
import {showConfirmDialog, showDialog, showToast} from "vant";
import {UmsMember} from "@/models/member.ts";
import {useRoute, useRouter} from "vue-router";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import {getDescriptionFontFamily} from "@/constants/description_fonts.ts";
import {useAlbumFinishStatus} from "@/api/creation/album_api.ts";
import {useCreatorDetail, type CreatorCard} from "@/api/recruit/creator_api.ts";
import AlbumPaywallSheet from "@/components/paywall/AlbumPaywallSheet.vue";
import {useAlbumAccess} from "@/api/creation/charge_api.ts";
import type {AlbumAccess} from "@/models/charge.ts";

// 读者端简介字体：按作者选择的字体 key 还原
const descriptionFontFamily = computed(() => getDescriptionFontFamily(albumInfo.value?.descriptionFont));

const headerTitle = ref("专辑详情");
// 是否展示专辑的分享面板
const showAlbumShare = ref(false);
// 是否展示「更多」操作面板
const showMoreActions = ref(false);
const {albumInfo, isSubscribed} = toRefs(useAlbumStore());
const {queryMemberById, isFollowed: isMemberFollowed, addMemberFollowed, removeMemberFollowed} = useProfileStore();
const {memberInfo} = toRefs(useProfileStore());
const {
  queryAlbum,
  isSubscribedByMember,
  addSubscription,
  cancelSubscription,
  lastListenHistory,
  applyCompleted
} = useAlbumStore();
const route = useRoute();
const router = useRouter();
const anchors = [
  Math.round(0.2 * window.innerHeight),
  Math.round(0.3 * window.innerHeight),
  Math.round(0.4 * window.innerHeight),
  Math.round(0.5 * window.innerHeight),
  Math.round(0.6 * window.innerHeight),
  Math.round(0.7 * window.innerHeight),
  Math.round(0.8 * window.innerHeight),
];
const height = ref(anchors[4]);
const creatorMember = ref({} as UmsMember)
/** 作者入驻达人档案（搜推索引）：用于专辑页展示"X级入驻达人"标识 */
const creatorTag = ref<CreatorCard | null>(null)

// ---- 专辑收费（付费/会员专享）：详情页必须让用户一眼看出"这是付费内容" ----
/** 收费概览：非付费专辑为 null 或不展示 */
const albumAccess = ref<AlbumAccess | null>(null);
/** 付费墙弹层开关 */
const showPaywall = ref(false);
/** 购买成功后自增，让作品列表重新拉鉴权（锁态变可听） */
const mediaKey = ref(0);

/** 是不是会员专享专辑 */
const isVipAlbum = computed(() => String(effectiveFeeType.value).toUpperCase() === 'VIP');
/** 免费专辑不展示收费条 */
const isFreeAlbum = computed(() => String(effectiveFeeType.value || 'FREE').toUpperCase() === 'FREE');
/**
 * 收费方式：优先用收费概览，取不到时退回专辑详情自带的 feeType/paid。
 *
 * <p>为什么要兜底：收费接口走网关鉴权，未登录/登录过期时会 401，
 * 而"这是付费专辑"是公开信息（album/query 本来就返回），不该因为没登录就整条不显示。</p>
 */
const effectiveFeeType = computed(() => {
  const fromAccess = String(albumAccess.value?.feeType || '').toUpperCase();
  if (fromAccess) return fromAccess;
  const fromAlbum = String(albumInfo.value?.feeType || '').toUpperCase();
  // 历史数据里存在 paid=1 但 feeType 仍写着 FREE 的脏组合，以 paid 为准
  if (fromAlbum === 'FREE' && albumInfo.value?.paid) return 'PAID';
  if (fromAlbum) return fromAlbum;
  return albumInfo.value?.paid ? 'PAID' : 'FREE';
});
/** 收费条是否展示：FREE 时不展示，避免空壳条 */
const showChargeBar = computed(() => !isFreeAlbum.value);
/** 拿不到收费概览时按"未解锁且值得引导"处理：至少给出开通会员入口 */
const chargeEntitled = computed(() => !!albumAccess.value?.entitled);
const chargePayable = computed(() => (albumAccess.value ? !!albumAccess.value.payable : true));
/** 有价格才谈"购买整张"，否则只引导开通会员 */
const canBuyAlbum = computed(() => !isVipAlbum.value && Number(albumAccess.value?.price || 0) > 0);

/** 价格文案：整张 ¥12 / 单集 ¥2；未配价时留空，由按钮文案兜住 */
const priceText = computed(() => {
  const price = Number(albumAccess.value?.price || 0);
  if (!canBuyAlbum.value || price <= 0) return '';
  const unit = albumAccess.value?.priceUnit === 'EPISODE' ? '单集' : '整张';
  return `¥${price.toFixed(2).replace(/\.00$/, '')} / ${unit}`;
});

/**
 * 拉取专辑收费概览。
 * 收费信息是"锦上添花"，失败按免费处理（不展示收费条），不能因为收费服务抖动让整页报错。
 *
 * @param currentAlbumId 当前专辑ID
 */
const loadAlbumAccess = async (currentAlbumId: string) => {
  try {
    const {data} = await useAlbumAccess(currentAlbumId);
    return data ?? null;
  } catch (e) {
    return null;
  }
};

/** 购买成功：刷新收费态（已解锁）并重建作品列表，让锁标消失 */
const onPurchased = async () => {
  albumAccess.value = await loadAlbumAccess(albumId.value);
  mediaKey.value += 1;
};


/**
 * 拉取作者入驻身份。
 * 失败一律当作"未入驻"：达人标识是锦上添花，不能因为搜推服务抖动让整个专辑页报错。
 *
 * @param memberId 作者会员ID
 */
const loadCreatorTag = async (memberId?: number | string) => {
  if (!memberId) return null;
  try {
    const res = await useCreatorDetail(memberId);
    return res?.data ?? null;
  } catch (e) {
    return null;
  }
}
/**
 * 专辑参数必须跟着路由 query 走：从「找相似」点进另一张专辑时，父路由组件会被 Vue Router 复用，
 * onMounted 不会重跑；若把 albumId 存成常量，URL 变了页面却仍停留在原专辑。
 */
const albumId = computed(() => String(route.query.albumId ?? ''));
const albumCreatorMemberId = computed(() => String(route.query.albumCreatorMemberId ?? ''));
const shareOptions = [
  [
    {name: '微信', icon: 'wechat'},
    {name: '朋友圈', icon: 'wechat-moments'},
    {name: '微博', icon: 'weibo'},
    {name: 'QQ', icon: 'qq'},
    {name: '私信好友', icon: 'friends-o'},
    {name: '我的动态', icon: 'manager-o'},
  ],
  [
    {name: '复制链接', icon: 'link'},
    {name: '分享海报', icon: 'poster'},
    {name: '二维码', icon: 'qrcode'},
    {name: '小程序码', icon: 'weapp-qrcode'},
    {name: '添加到桌面', icon: 'tv-o'},
  ],
  [
    {name: '搜索声音', icon: 'search'},
    {name: '版权申诉', icon: 'shield-o'},
    {name: '跳过头尾', icon: 'arrow-double-right'},
    {name: '举报', icon: 'warning-o'},
    {name: '加到听单', icon: 'add-o'},
  ],
];
const mediaMenus: MenuItem[] = [
  {
    id: 1,
    label: '节目',
    name: 'albumShowList',
  },
  {
    id: 5,
    label: '逐字稿',
    name: 'albumTranscriptList',
  },
  {
    id: 2,
    label: '视频',
    name: 'albumVideoList',
  },
  {
    id: 3,
    label: '评价',
    name: 'albumCommentList',
  },
  {
    id: 4,
    label: '找相似',
    name: 'albumSimilarRecommendListForRecall',
  }
];

const currentActivity = ref<string>(route.meta.menu as string ?? "albumVideoList");
watch(
    () => route.meta.menu,
    (menu) => {
      currentActivity.value = menu as string;
    }
);
// tab点击切换页面
const onTabClick = (tab) => {
  currentActivity.value = tab.name;
  if (route.name === tab.name) {
    return;
  }
  // 详情页内部 Tab 切换不产生新的历史记录，返回时直接回到进入详情页前的页面
  router.replace({
    name: tab.name,
    query:
        {
          albumId: albumId.value,
          albumCreatorMemberId: albumCreatorMemberId.value,
        },
  }).catch(() => {
    // 路由未注册时不要让 tab 停在空白页
    currentActivity.value = (route.meta.menu as string) ?? 'albumShowList';
    showToast('该功能暂未开放');
  });
}
const latestListenHistory = ref<MemberListenHistory>(null);
/** 加载令牌：连续切换专辑时，旧请求的后续状态不得覆盖新专辑 */
let loadToken = 0;

/**
 * 按当前 query 重新拉取整套专辑数据。
 * 从「找相似」点进另一张专辑时父组件被复用、onMounted 不再执行，只能靠这里主动重跑。
 */
const loadAlbumDetail = async () => {
  const token = ++loadToken;
  const currentAlbumId = albumId.value;
  const currentCreatorId = albumCreatorMemberId.value;
  if (!currentAlbumId) return;
  await queryAlbum(currentCreatorId, currentAlbumId);
  // queryAlbum 直接写 store，若期间又切了专辑，这里之后的本地状态一律不落
  if (token !== loadToken) return;
  albumAccess.value = await loadAlbumAccess(currentAlbumId);
  if (token !== loadToken) return;
  isSubscribed.value = await isSubscribedByMember(currentCreatorId, currentAlbumId);
  creatorMember.value = await queryMemberById(albumInfo.value.creatorMemberId);
  creatorTag.value = await loadCreatorTag(albumInfo.value.creatorMemberId);
  latestListenHistory.value = await lastListenHistory(currentAlbumId);
  // 作者身份依赖专辑详情，放在 queryAlbum 之后再判断关注态
  await loadAuthorFollowState();
  // 作者身份确定后才能判断要不要拉完结审核态（决定「申请完结」入口是否出现）
  await loadFinishAudit();
};

// 初始化加载
onMounted(async () => {
  window.addEventListener('resize', updateAnchors);
  // 根据当前路由的 meta 信息设置 currentActivity
  if (route.meta.menu) {
    currentActivity.value = route.meta.menu as string;
  }
  await loadAlbumDetail();
});

/** URL 上的专辑变了就重新加载，让「找相似」点进去真正进入对应专辑 */
watch([albumId, albumCreatorMemberId], (next, prev) => {
  if (next[0] === prev[0] && next[1] === prev[1]) return;
  loadAlbumDetail();
});

onUnmounted(() => {
  window.removeEventListener('resize', updateAnchors);
});

const updateAnchors = () => {
  const h = window.innerHeight;
  anchors.splice(0, anchors.length,
      Math.round(0.2 * h), Math.round(0.3 * h), Math.round(0.4 * h),
      Math.round(0.5 * h), Math.round(0.6 * h), Math.round(0.7 * h), Math.round(0.8 * h)
  );
};


const onAlbumShareSelect = (option) => {
  switch (option.event) {
    case 'applyCompleted':
      applyCompleted(albumId.value).then((res) => {
        showAlbumShare.value = false;
        showToast('申请已提交');
      });

  }
}

// ---- 「更多」面板：只放当前确实能落地的操作 ----
// 是否是本专辑作者，决定「申请完结」是否出现
const isCreator = computed(() =>
    !!memberInfo.value?.id && String(memberInfo.value.id) === String(albumInfo.value?.creatorMemberId ?? '')
);

/**
 * 完结申请态。
 * albumInfo.finished 只说明「不再接收新内容」，光看它无法区分「审核中」和「已通过」，
 * 而这两种情况都不该再给作者「申请完结」入口（完结不可逆，重复点只是反复弹失败/重复提单）。
 * auditStatus：0 待审核、1 已通过、2 已驳回；被驳回才允许重新提交。
 */
const finishAudit = ref<{ auditStatus: number; rejectReason?: string } | null>(null);

/** 拉完结审核态：作者才需要，失败静默，不影响详情页主体 */
const loadFinishAudit = async () => {
  if (!isCreator.value) {
    finishAudit.value = null;
    return;
  }
  try {
    const res = await useAlbumFinishStatus(albumId.value);
    finishAudit.value = res.data ?? null;
  } catch (e) {
    finishAudit.value = null;
  }
};

/** 是否还能提交完结申请：已完结 / 审核中 / 已通过都不再给入口 */
const canApplyComplete = computed(() => {
  if (!isCreator.value) return false;
  if (albumInfo.value?.finished) return false;
  const status = finishAudit.value?.auditStatus;
  return !(status === 0 || status === 1);
});

// ---- 关注作者 ----
const authorFollowed = ref(false);
const followBusy = ref(false);

/**
 * 查询当前登录用户是否已关注专辑作者。
 * 未登录或看的是自己的专辑时不展示按钮，按未关注处理。
 */
const loadAuthorFollowState = async () => {
  if (isCreator.value || !memberInfo.value) {
    authorFollowed.value = false;
    return;
  }
  try {
    authorFollowed.value = !!(await isMemberFollowed(String(albumInfo.value.creatorMemberId)));
  } catch (e) {
    // 关注态拉取失败不影响页面主体，按未关注渲染
    authorFollowed.value = false;
  }
};

/**
 * 关注/取消关注作者。
 * 先乐观切换按钮态，接口失败时回滚并提示，避免按钮卡在错误状态。
 */
const toggleFollow = async () => {
  if (followBusy.value || isCreator.value) return;
  const authorId = String(albumInfo.value.creatorMemberId ?? '');
  if (!authorId) return;
  followBusy.value = true;
  const prev = authorFollowed.value;
  authorFollowed.value = !prev;
  try {
    if (prev) {
      await removeMemberFollowed(authorId);
      showToast('已取消关注');
    } else {
      await addMemberFollowed(authorId);
      showToast('关注成功');
    }
  } catch (e) {
    authorFollowed.value = prev;
    showToast('操作失败，请稍后重试');
  } finally {
    followBusy.value = false;
  }
};

const moreActions = computed(() => {
  const actions = [
    {key: 'share', text: '分享专辑', icon: 'share-o'},
    {key: 'copy', text: '复制链接', icon: 'link-o'},
    {
      key: 'subscribe',
      text: isSubscribed.value ? '取消订阅' : '订阅专辑',
      icon: isSubscribed.value ? 'star' : 'star-o',
    },
  ];
  if (canApplyComplete.value) {
    actions.push({key: 'complete', text: '申请完结', icon: 'passed'});
  }
  actions.push({key: 'service', text: '联系客服', icon: 'service-o'});
  return actions;
});

const buildAlbumLink = () => {
  const {origin, pathname} = window.location;
  return `${origin}${pathname}#/album/albumDetail/albumShowList?albumId=${albumId.value}&albumCreatorMemberId=${albumCreatorMemberId.value}`;
};

const copyAlbumLink = async () => {
  const url = buildAlbumLink();
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
      showToast('链接已复制');
      return;
    }
  } catch (e) {
    // 走下面的兜底方案
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) {
      showToast('链接已复制');
      return;
    }
  } catch (e) {
    // 落到手动复制兜底
  }
  // 浏览器不给剪贴板权限时，把链接给出来让用户手动复制
  showDialog({
    title: '请手动复制链接',
    message: url,
    messageAlign: 'left',
  });
};

const onMoreAction = async (key: string) => {
  switch (key) {
    case 'share':
      showMoreActions.value = false;
      showAlbumShare.value = true;
      return;
    case 'copy':
      await copyAlbumLink();
      showMoreActions.value = false;
      return;
    case 'subscribe':
      showMoreActions.value = false;
      try {
        if (isSubscribed.value) {
          await cancelSubscription(albumInfo.value.creatorMemberId, albumInfo.value.id);
          isSubscribed.value = false;
          showToast('已取消订阅');
        } else {
          await addSubscription(albumInfo.value.creatorMemberId, albumInfo.value.id);
          isSubscribed.value = true;
          showToast('订阅成功');
        }
      } catch (e) {
        showToast('操作失败，请稍后重试');
      }
      return;
    case 'complete':
      try {
        await showConfirmDialog({
          title: '申请完结',
          message: '提交后专辑将进入完结审核，通过后不能再新增节目，确定提交吗？',
        });
      } catch (e) {
        return;
      }
      try {
        const ok = await applyCompleted(albumId.value);
        // 后端对已完结专辑是幂等返回 true，不会重复落台账；本地把审核态同步成「待审核」，
        // 这样作者关掉弹层后「申请完结」入口立即消失，不用等刷新
        finishAudit.value = {auditStatus: 0};
        showToast(ok === false ? '申请未生效，请确认专辑归属后重试' : '申请已提交');
      } catch (e) {
        showToast('提交失败，请稍后重试');
      }
      showMoreActions.value = false;
      return;
    case 'service':
      showMoreActions.value = false;
      router.push('/service');
      return;
  }
};
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px：标题 15~17px、正文 13px、辅助 11~12px */
.album-detail-container {
  padding-bottom: 48px;
  // 与「声音详情」一致：浅灰页面底，内容靠白卡承载
  background: #f6f7f9;
  min-height: 100vh;
}

/* ① 专辑头图区：品牌浅渐变舞台 */
.album-hero {
  margin: 0 0 12px;
  padding: 16px 14px 14px;
  border-radius: 0 0 20px 20px;
  background: linear-gradient(165deg, #fff1ec 0%, #fffdfc 62%, #ffffff 100%);
  box-shadow: 0 8px 22px rgba(120, 45, 25, 0.08);
  color: #1f2329;

  &__top {
    display: flex;
    gap: 12px;
  }

  &__cover {
    flex: none;
    width: 86px;
    height: 86px;
    border-radius: 14px;
    overflow: hidden;
    border: 2px solid #ffffff;
    background: #f0f2f5;
    box-shadow: 0 6px 16px rgba(31, 35, 41, 0.16);

    img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
    }
  }

  &__meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  &__title {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__author {
    margin: 6px 0 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: #6b7078;
    min-width: 0;

    img {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      flex: none;
      object-fit: cover;
      background: #f0f2f5;
    }

    // 只作用于昵称本身：按钮里的文字不能继承省略样式
    > span {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }

  // 入驻达人标识：比昵称高一级的视觉权重（金底），但要压过 `__author > span` 的省略样式
  &__author > &__creator-tag {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 6px;
    font-size: 10.5px;
    line-height: 16px;
    color: #8a5a00;
    background: linear-gradient(135deg, #fff0c9 0%, #ffe0a1 100%);
    border-radius: 8px;
    overflow: visible;
    white-space: nowrap;
    text-overflow: clip;
  }

  // 关注按钮：小号描边胶囊，不抢标题层级
  &__follow {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 25px;
    padding: 0 9px;
    margin-left: 4px;
    border: 1px solid #ffd9cc;
    border-radius: 999px;
    background: #fff4ef;
    color: #ee5b3f;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform 0.12s ease, background-color 0.12s ease;

    .van-icon {
      font-size: 12px;
    }

    &:active {
      transform: scale(0.94);
    }

    &:disabled {
      opacity: 0.6;
    }

    // 已关注：弱化为可取消态
    &.is-followed {
      color: #8a9099;
      background: #f6f7f9;
      border-color: #eceef2;
      font-weight: 500;
    }
  }

  &__desc {
    margin: 6px 0 0;
    font-size: 12.5px;
    line-height: 1.55;
    color: #93989f;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__stats {
    display: flex;
    gap: 8px;
    margin-top: 14px;

    p {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      padding: 8px 2px;
      border-radius: 10px;
      // 极淡的品牌色底：和播放区同色系，又不抢标题
      background: rgba(238, 91, 63, 0.06);
    }

    b {
      font-size: 15px;
      font-weight: 700;
      color: #ee5b3f;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }

    span {
      font-size: 11px;
      color: #93989f;
    }
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 12px;

    :deep(.van-tag) {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 6px;
    }
  }
}

/* ①-2 收费条：付费/会员专享专辑的身份说明 + 购买入口，压在统计区上方 */
.album-charge {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  background: linear-gradient(135deg, #fff7e8 0%, #fffdf8 100%);
  border: 1px solid #f3e2c4;

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__badge {
    flex: none;
    padding: 1px 7px;
    border-radius: 6px;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 16px;
    color: #8a5a00;
    background: linear-gradient(135deg, #ffe9bd 0%, #ffd08a 100%);
  }

  &__price {
    flex: none;
    font-size: 13px;
    font-weight: 700;
    color: #d9432c;
    font-variant-numeric: tabular-nums;
  }

  &__trial {
    flex: 1 1 100%;
    min-width: 0;
    font-size: 11.5px;
    line-height: 1.4;
    color: #93989f;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* 主 CTA：品牌色小胶囊，只占右侧一窄条，不盖过标题 */
  &__cta {
    flex: none;
    height: 27px;
    padding: 0 12px;
    border: none;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    color: #fff;
    background: linear-gradient(135deg, #ff8a4c 0%, #ee5b3f 100%);
    box-shadow: 0 3px 10px rgba(238, 91, 63, 0.24);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    &:active {
      transform: scale(0.96);
    }
  }

  /* 已解锁：弱化成灰绿文字，不抢 CTA 的位置 */
  &__owned {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 11.5px;
    color: #3f9a63;

    .van-icon {
      font-size: 12px;
    }
  }
}

/* ② 简介 */
.album-brief {
  margin: 0 12px 10px;
  padding: 14px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #1f2329;
  }

  &__text {
    margin: 8px 0 0;
    font-size: 13.5px;
    line-height: 1.75;
    color: #4a5058;
    white-space: pre-wrap;
  }
}

/* ③ 创作团队 */
.album-team {
  margin: 0 12px 12px;
  padding: 14px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);

  &__label {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: #1f2329;
  }

  &__member {
    margin: 10px 0 0;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: #6b7078;

    img {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      flex: none;
      object-fit: cover;
      background: #f0f2f5;
    }
  }
}

.media-container {

  &__header {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    max-width: 420px;
    margin: 0 auto;
    padding: 6px 14px 12px;
  }

  &__tabs {
    margin-bottom: 8px;
  }

  &__tabbar {
    position: relative;
    display: flex;
    align-items: center;
    padding: 0 12px 0 4px;
  }

  &__tabbar-tabs {
    flex: 1;
    min-width: 0;

    :deep(.van-tab) {
      font-size: 14px;
      padding: 0 6px;
    }

    :deep(.van-tab--active) {
      font-weight: 600;
    }

    :deep(.van-tabs__line) {
      width: 18px;
      height: 3px;
      border-radius: 999px;
    }

    :deep(.van-tabs__nav) {
      background: transparent;
    }
  }

  &__more {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    margin-left: 4px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: #f6f7f9;
    color: #666;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform 0.12s ease, background-color 0.12s ease;

    &:active {
      transform: scale(0.92);
      background: #eceef2;
    }
  }

  &__content {
    padding: 0 0 8px;
  }
}

.album-action {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 38px;
  padding: 0 10px;
  border: none;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
  -webkit-tap-highlight-color: transparent;

  .van-icon {
    font-size: 15px;
  }

  &:active {
    transform: scale(0.98);
  }

  &--primary {
    flex: 1.25;
    color: #fff;
    background: linear-gradient(135deg, #ff8a4c 0%, #ee5b3f 100%);
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.28);
  }

  &--ghost {
    color: #ee5b3f;
    background: #fff4ef;
    border: 1px solid #ffd9cc;

    &.is-subscribed {
      color: #8a9099;
      background: #f6f7f9;
      border-color: #eceef2;
    }
  }
}

// 「更多」操作面板
.album-more-sheet {
  padding: 20px 16px calc(16px + env(safe-area-inset-bottom));
  background: #fff;

  &__head {
    text-align: center;
    margin-bottom: 18px;
  }

  &__title {
    font-size: 16px;
    font-weight: 700;
    color: #242424;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__sub {
    margin-top: 5px;
    font-size: 12px;
    color: #969799;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(66px, 1fr));
    row-gap: 16px;
  }

  &__foot {
    margin-top: 20px;
  }

  .more-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 7px;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;

    &__icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      border-radius: 14px;
      background: #f1f5fb;
      color: $blue;
      transition: transform 0.15s ease;
    }

    &:active &__icon {
      transform: scale(0.92);
    }

    &__text {
      font-size: 12px;
      color: #555;
      white-space: nowrap;
    }
  }
}
</style>
