<template>
  <div class="album-detail-container">
    <!-- 沉浸式头图：顶栏用 glass 变体透明悬浮在封面舞台上，滚动后自动变深色毛玻璃 -->
    <HeaderTop go-back="true" variant="glass" head-title="">
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-icon class="action-button" name="more-o" @click="showAlbumShare=true"/>
      </template>
    </HeaderTop>
    <!-- 沉浸式大封面舞台：封面放大模糊做底 + 深色遮罩，文字全部走白色层级 -->
    <header class="album-hero">
      <div class="album-hero__bg" aria-hidden="true">
        <img v-if="albumInfo.coverUrl" :src="albumInfo.coverUrl" alt=""/>
      </div>
      <div class="album-hero__top">
        <div class="album-hero__cover">
          <img :src="albumInfo.coverUrl" alt=""/>
        </div>
        <div class="album-hero__meta">
          <h1 class="album-hero__title">{{ albumInfo.name }}</h1>
          <!-- 读者第一眼要判断"要不要追这张专辑"：更新状态 + 总集数 + 分类，比"分享数"有用得多 -->
          <div class="album-hero__state">
            <span class="album-hero__chip" :class="{'is-done': albumInfo.finished}">
              {{ albumInfo.finished ? '已完结' : '连载中' }}
            </span>
            <span v-if="albumInfo.worksCount" class="album-hero__chip">共 {{ albumInfo.worksCount }} 集</span>
            <!-- 榜单名次：按分类命中真实榜单后回查名次，查不到就不展示，不编造名次 -->
            <button
                v-if="albumRank"
                type="button"
                class="album-hero__chip album-hero__chip--rank"
                @click.stop="goRankBoard"
            >
              <van-icon name="award-o"/>
              {{ albumRank.boardName }} NO.{{ albumRank.rank }}
            </button>
            <span v-if="categoryText" class="album-hero__chip album-hero__chip--cat">{{ categoryText }}</span>
          </div>
          <p class="album-hero__author">
            <img :src="creatorMember.avatarUrl" alt=""/>
            <span>{{ creatorMember.nickname }}</span>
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
          <!-- 卖点与简介文字相同时不重复展示：简介卡就在下方，头部再抄一遍只是浪费首屏 -->
          <p v-if="albumInfo.sellPoint && albumInfo.sellPoint !== albumInfo.description" class="album-hero__desc">{{ albumInfo.sellPoint }}</p>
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
        <!-- 四项都给读者真实决策信息：多少人听、多少人在追、多少条评价、一共多少集 -->
        <p><b>{{ formatCount(albumInfo.viewsCount) }}</b><span>播放量</span></p>
        <p><b>{{ formatCount(albumInfo.subscriptionCount) }}</b><span>订阅量</span></p>
        <p><b>{{ formatCount(albumInfo.commentCount) }}</b><span>评论数</span></p>
        <p><b>{{ albumInfo.worksCount || '—' }}</b><span>总集数</span></p>
      </div>
      <div v-if="albumTags.length" class="album-hero__tags">
        <span v-for="tag in albumTags" :key="tag" class="album-hero__tag">{{ tag }}</span>
      </div>
      <!-- 会员促销 + 活动入口放在舞台内：下方就是浮起的播放面板，放在面板外会被遮住；
           去向都是已上线的会员卡 / 限时福利 / 领券中心 -->
      <div class="album-hero__promo">
        <button type="button" class="album-hero__vip" :class="{'is-vip': isVip}" @click="goVipCard">
          <span class="album-hero__vip-icon">
            <van-icon :name="isVip ? 'diamond' : 'diamond-o'"/>
          </span>
          <span class="album-hero__vip-text">{{ vipTitle }}</span>
          <span class="album-hero__vip-cta">{{ isVip ? '续费' : '立即开通' }}</span>
        </button>
        <button
            v-for="act in promoActs"
            :key="act.name"
            type="button"
            class="album-hero__act"
            @click="router.push({name: act.name})"
        >
          <van-icon :name="act.icon"/>
          <span>{{ act.label }}</span>
        </button>
      </div>
    </header>
    <section class="album-brief">
      <h2 class="album-brief__title">专辑简介</h2>
      <!-- 简介不再重复一遍专辑名（头部已经有了），过长时折叠成 4 行 +「更多」 -->
      <p
          class="album-brief__text"
          :class="{'is-collapsed': !briefExpanded}"
          :style="{fontFamily: descriptionFontFamily}"
      >{{ albumInfo.description || '作者还没有填写简介' }}</p>
      <button v-if="briefLong" type="button" class="album-brief__toggle" @click="briefExpanded = !briefExpanded">
        {{ briefExpanded ? '收起' : '更多' }}
        <van-icon :name="briefExpanded ? 'arrow-up' : 'arrow-down'"/>
      </button>
    </section>
    <!-- 创作团队：只有确实配了团队成员才展示，否则和头部作者行完全重复，白占一屏 -->
    <section v-if="showTeamBlock" class="album-team">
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
          <!-- 主按钮带"续播到哪一集"：优先当前播放器里的这一集，其次接口里的收听历史，
               两者都以播放器为准才不会出现"按钮说 A、下面高亮 B" -->
          <button class="album-action album-action--primary" :disabled="playBusy" @click="playAlbum">
            <van-icon :name="resumeTitle ? 'play' : 'play'"/>
            <span class="album-action__label">
              {{ resumeTitle ? (resumeIsPlaying ? '正在播放' : '继续播放') : '开始播放' }}
              <em v-if="resumeTitle" class="album-action__sub">{{ resumeTitle }}</em>
              <em v-else-if="albumInfo.worksCount" class="album-action__sub">共 {{ albumInfo.worksCount }} 集</em>
            </span>
          </button>
          <button v-if="!isSubscribed"
                  class="album-action album-action--ghost"
                  @click="addSubscription(albumInfo.creatorMemberId,albumInfo.id)">
            <van-icon name="plus"/>
            <span>免费订阅<em v-if="albumInfo.subscriptionCount" class="album-action__sub">{{ formatCount(albumInfo.subscriptionCount) }} 人已订阅</em></span>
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
                  <span v-else class="tab-title">
                    {{ item.label }}<em v-if="tabBadge(item.name)" class="tab-title__badge">{{ tabBadge(item.name) }}</em>
                  </span>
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
        scene="album_detail"
        :promo-id="promoId"
        :hook-type="albumAccess?.hookType"
        :price-cents="albumAccess?.priceCents"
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
import {formatCount} from "@/utils/number.ts";
import {Pages} from "@/router/pages.ts";
import {useVipStatus} from "@/composables/useVipStatus.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {
  useChildrenRecommendAlbums,
  useMusicRecommendAlbums,
  usePopularRecommendAlbums
} from "@/api/recommend/recommend_api.ts";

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
  listMediaByAlbum,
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
/**
 * 付费推广投放 ID：卡片点击时会挂到 query 上带进来（同页面自跳不重新拉接口也能拿到）。
 * 只用于付费墙埋点归因，页面逻辑不依赖它；为空表示这条内容不是付费投放来的。
 */
const promoId = computed(() => String(route.query.promoId ?? ''));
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

const currentActivity = ref<string>(route.meta.menu as string ?? "albumShowList");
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

// ---- 继续播放：有收听历史就接着上一集，没有就从第一集起播 ----
const playBusy = ref(false);

// 播放器当前曲目（全站单例）：它才是"正在播放"的唯一真相，
// 接口里的收听历史可能落后一拍（历史是节流写库的），所以 UI 一律先看播放器
const audioPlayer = useAudioPlayerStore();
const currentTrack = computed(() => {
  const track = audioPlayer.track;
  if (!track?.mediaId) return null;
  return String(track.albumId || '') === albumId.value ? track : null;
});

/** 主按钮副标题：播放器里正在听这一集的集名 > 历史的集名 > 空（空则显示"共 N 集"） */
const resumeTitle = computed(() => currentTrack.value?.title || latestListenHistory.value?.mediaTitle || '');
const resumeIsPlaying = computed(() => !!currentTrack.value && audioPlayer.playing);

/** 声音详情（音频）与作品详情（视频）是两个页面，按媒体类型分流；autoplay 为 true 时详情页装载后自动起播 */
const detailPathOf = (mediaType: number) => (Number(mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail');

const gotoMediaDetail = (mediaId: string, mediaType: number, creatorMemberId?: string, autoplay = false) => {
  router.push({
    path: detailPathOf(mediaType),
    query: {
      albumId: albumId.value,
      mediaId,
      // 作者 ID 从作品行取，行上没有就回落专辑作者，避免详情页拿不到作者
      creatorMemberId: creatorMemberId || albumCreatorMemberId.value || albumInfo.value?.creatorMemberId || '',
      // 主按钮「继续播放/开始播放」跳过去直接起播，不用再点一次播放；列表行点击不传该参数
      ...(autoplay ? {autoplay: '1'} : {}),
    },
  });
};

/**
 * 浮动面板主按钮：继续播放 / 开始播放。
 * 播放器里就是本专辑这一集时优先回它（和下方列表高亮一致），其次用接口历史；
 * 都没有才去拉第一页：用和节目列表同一套排序（position 降序、再按 id 倒序）取首条，
 * 保证"开始播放"播的就是列表第一集；先音频后视频，视频专辑才会命中第二条。
 */
const playAlbum = async () => {
  if (playBusy.value) return;
  const track = currentTrack.value;
  if (track?.mediaId) {
    gotoMediaDetail(String(track.mediaId), 1, track.creatorMemberId, true);
    return;
  }
  const history = latestListenHistory.value;
  if (history?.mediaId) {
    gotoMediaDetail(String(history.mediaId), Number(history.mediaType ?? 1), history.creatorMemberId, true);
    return;
  }
  playBusy.value = true;
  try {
    for (const mediaType of [1, 0]) {
      const page = await listMediaByAlbum(albumId.value, '0', 20, mediaType);
      const first = (page?.list || []).slice().sort((a: any, b: any) => {
        if (a.position !== b.position) return (b.position || 0) - (a.position || 0);
        return Number(b.id) - Number(a.id);
      })[0];
      if (first?.id) {
        gotoMediaDetail(String(first.id), Number(first.mediaType ?? mediaType), first.creatorMemberId, true);
        return;
      }
    }
    showToast('这张专辑还没有可播放的内容');
  } catch (e) {
    showToast('播放失败，请稍后再试');
  } finally {
    playBusy.value = false;
  }
};

/** 是否展示「创作团队」整块：没配团队成员时它与头部作者行完全重复 */
const showTeamBlock = computed(() => !!String(albumInfo.value?.creatorTeamMemberIds || '').trim());

// ---- 榜单名次：没有"专辑榜单名次"字段，就按分类命中真实榜单 + 回查当前专辑位置 ----
interface RankBoard {
  key: string;
  name: string;
  /** 分类文本是否命中该榜 */
  match: (text: string) => boolean;
  load: () => Promise<any>;
}

/** 顺序即优先级：分类明确的先查，人气榜兜底；最后一个是全站榜，一定能匹配到文本 */
const RANK_BOARDS: RankBoard[] = [
  {
    key: 'music', name: '音乐榜',
    match: (text) => text.includes('音乐'),
    load: () => useMusicRecommendAlbums(1, 50),
  },
  {
    key: 'children', name: '儿童榜',
    match: (text) => /(儿童|亲子|胎教|童话|儿歌)/.test(text),
    load: () => useChildrenRecommendAlbums(1, 50),
  },
  {
    key: 'popular', name: '今日人气榜',
    match: () => true,
    // 人气榜是全站榜，channelId 传空串（接口签名要求 string）
    load: () => usePopularRecommendAlbums('', 1, 50),
  },
];

const albumRank = ref<{boardKey: string; boardName: string; rank: number} | null>(null);

/**
 * 回查当前专辑在某榜单里的名次。
 * 只取第一页（50 条）：名次本来就只对"榜上有名"的内容有意义，靠后不展示比编一个名次更诚实。
 * 单个榜单接口失败不影响下一个，全部失败则整块不展示。
 */
const loadAlbumRank = async () => {
  const text = [
    albumInfo.value?.categoryLevel1Name,
    albumInfo.value?.categoryLevel2Name,
    albumInfo.value?.channelName,
  ].filter(Boolean).join(' ');
  for (const board of RANK_BOARDS.filter((b) => b.match(text))) {
    try {
      const res = await board.load();
      const list: any[] = res?.data?.list || [];
      const idx = list.findIndex((item) => String(item?.id ?? item?.albumId ?? '') === albumId.value);
      if (idx >= 0) {
        albumRank.value = {boardKey: board.key, boardName: board.name, rank: idx + 1};
        return;
      }
    } catch (e) {
      // 该榜单取不到就继续试下一个，名次是锦上添花，不能拖垮详情页
    }
  }
  albumRank.value = null;
};

/** 点榜单名次进入完整榜单页 */
const goRankBoard = () => {
  if (!albumRank.value) return;
  router.push({path: `/ranking/${albumRank.value.boardKey}`});
};

// ---- 会员促销条：按真实会员状态给文案，去的是现成的会员卡页 ----
const {ensure: ensureVipStatus, isVip, tierName, endDateText} = useVipStatus();

/** 一行文案：会员看到到期日（只留月-日省宽度），非会员看到开通理由 */
const vipTitle = computed(() => {
  if (isVip.value) {
    // endDateText 形如 2026-12-31；年份对续费决策无用，窄条里只保留「12-31」
    const short = endDateText.value ? endDateText.value.slice(5) : '';
    return short ? `会员至 ${short}` : `${tierName.value}生效中`;
  }
  return '开会员，会员专辑免单听';
});
const goVipCard = () => router.push({name: Pages.vipCard});

/** 活动入口：都是已经上线的页面，没上线的不挂 */
const promoActs = [
  {label: '限时福利', icon: 'gift-o', name: Pages.welfareCenter},
  {label: '领券中心', icon: 'coupon-o', name: Pages.couponCenter},
];

/** 分类面包屑：一级 · 二级，后端没透出时整条不展示 */
const categoryText = computed(() =>
    [albumInfo.value?.categoryLevel1Name, albumInfo.value?.categoryLevel2Name]
        .filter((t) => !!t && String(t).trim())
        .join(' · '),
);

/**
 * 专辑标签：运营标签（tagNames，逗号分隔）+ 作品属性值合并去重。
 * 两个来源都可能为空，空数组时整块不渲染，避免出现一条空白胶囊行。
 */
const albumTags = computed(() => {
  const list: string[] = [];
  const push = (raw?: string | null) => {
    String(raw || '')
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter((t) => !!t && !list.includes(t))
        .forEach((t) => list.push(t));
  };
  push(albumInfo.value?.tagNames);
  (albumInfo.value?.attributeValues || []).forEach((attr: any) => push(attr?.attributeValueName));
  // 标签最多展示 6 个，多了换行反而压住下面的简介
  return list.slice(0, 6);
});

/** 简介是否展开：长文本默认折叠，短简介不需要「更多」 */
const briefExpanded = ref(false);
const briefLong = computed(() => String(albumInfo.value?.description || '').length > 90);

/**
 * Tab 上的次数角标：节目给总集数、评价给评论数，0 不展示（否则每个 tab 都挂个 0 很脏）。
 * @param name 子路由名
 */
const tabBadge = (name: string): string => {
  if (name === 'albumShowList') {
    const count = Number(albumInfo.value?.worksCount || 0);
    return count > 0 ? String(count) : '';
  }
  if (name === 'albumCommentList') {
    const count = Number(albumInfo.value?.commentCount || 0);
    return count > 0 ? formatCount(count) : '';
  }
  return '';
};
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
  latestListenHistory.value = await lastListenHistory(currentAlbumId);  // 作者身份依赖专辑详情，放在 queryAlbum 之后再判断关注态
  await loadAuthorFollowState();
  // 作者身份确定后才能判断要不要拉完结审核态（决定「申请完结」入口是否出现）
  await loadFinishAudit();
  // 榜单名次依赖分类字段，放最后；会员条只读缓存态，不阻塞首屏
  loadAlbumRank();
};

// 初始化加载
onMounted(async () => {
  window.addEventListener('resize', updateAnchors);
  // 根据当前路由的 meta 信息设置 currentActivity
  if (route.meta.menu) {
    currentActivity.value = route.meta.menu as string;
  }
  // 会员促销条要真实会员状态，失败按非会员展示
  ensureVipStatus();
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

/* ① 专辑头图区：沉浸式大封面舞台（封面放大模糊做底 + 深色遮罩 + 悬浮顶栏） */
.album-hero {
  position: relative;
  overflow: hidden;
  /* 顶栏是 glass 透明态，用负 margin 把舞台顶到页面最上方，让封面从状态栏下一直铺下来 */
  margin: calc(-1 * var(--header-h, 34px)) 0 12px;
  padding: calc(var(--header-h, 34px) + 8px) 14px 16px;
  border-radius: 0 0 26px 26px;
  color: #fff;
  background: #22262d;

  /* 封面放大 + 模糊做底：同色系延展，比纯色舞台更有"专辑感" */
  &__bg {
    position: absolute;
    inset: -14%;
    z-index: 0;

    img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
      filter: blur(26px) saturate(118%);
      transform: scale(1.08);
    }
  }

  /* 遮罩：上浅下深，保证顶部返回箭头和底部白卡过渡都能读清 */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(180deg, rgba(12, 15, 20, 0.34) 0%, rgba(12, 15, 20, 0.55) 46%, rgba(12, 15, 20, 0.82) 100%);
  }

  // 内容统一压到遮罩之上，背景层不参与布局
  > *:not(.album-hero__bg) {
    position: relative;
    z-index: 2;
  }

  &__top {
    display: flex;
    gap: 12px;
  }

  &__cover {
    flex: none;
    width: 96px;
    height: 96px;
    border-radius: 16px;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.86);
    background: rgba(255, 255, 255, 0.12);
    box-shadow: 0 10px 22px rgba(0, 0, 0, 0.34);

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
    font-size: 18px;
    font-weight: 700;
    line-height: 1.35;
    color: #fff;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.28);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  /* 更新状态 / 总集数 / 榜单名次 / 分类：读者判断"要不要追"的关键信息，做成玻璃胶囊压在标题下 */
  &__state {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 6px;
  }

  &__chip {
    flex: none;
    max-width: 100%;
    padding: 1px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    line-height: 17px;
    font-weight: 600;
    color: #fff;
    background: rgba(255, 255, 255, 0.18);
    border: 1px solid rgba(255, 255, 255, 0.26);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    -webkit-tap-highlight-color: transparent;

    /* 已完结：降透明度弱化，避免和"连载中"的活跃感混在一起 */
    &.is-done {
      color: rgba(255, 255, 255, 0.72);
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.16);
    }

    &--cat {
      max-width: 9.2rem;
      font-weight: 500;
      color: rgba(255, 255, 255, 0.86);
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.16);
    }

    /* 榜单名次：金色胶囊是"上榜"的荣誉感，可点进完整榜单 */
    &--rank {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      color: #5a3a00;
      background: linear-gradient(135deg, #ffe9b0 0%, #ffcb61 100%);
      border-color: rgba(255, 255, 255, 0.5);
      cursor: pointer;
    }
  }

  &__author {
    margin: 7px 0 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: rgba(255, 255, 255, 0.84);
    min-width: 0;

    img {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      flex: none;
      object-fit: cover;
      background: rgba(255, 255, 255, 0.2);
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
    color: #5a3a00;
    background: linear-gradient(135deg, #fff0c9 0%, #ffe0a1 100%);
    border-radius: 8px;
    overflow: visible;
    white-space: nowrap;
    text-overflow: clip;
  }

  // 关注按钮：玻璃描边胶囊，不抢标题层级
  &__follow {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 25px;
    padding: 0 9px;
    margin-left: 4px;
    border: 1px solid rgba(255, 255, 255, 0.55);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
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
      color: rgba(255, 255, 255, 0.72);
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.24);
      font-weight: 500;
    }
  }

  &__desc {
    margin: 7px 0 0;
    font-size: 12.5px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.72);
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
      padding: 7px 2px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(6px);
    }

    b {
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }

    span {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.66);
    }
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 12px;
  }

  /* 运营标签：半透明白玻璃，比实心 tag 更轻，不抢数据区 */
  &__tag {
    max-width: 8rem;
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 11px;
    line-height: 16px;
    color: rgba(255, 255, 255, 0.9);
    background: rgba(255, 255, 255, 0.14);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

/* ①-1 舞台内的会员促销 + 活动入口：玻璃底、白字、金色 CTA，和头图同属一层，不会被浮起的面板盖住 */
.album-hero__promo {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
}

.album-hero__vip {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 6px 0 8px;
  border: 1px solid rgba(255, 230, 184, 0.28);
  border-radius: 10px;
  background: linear-gradient(100deg, rgba(255, 230, 184, 0.2) 0%, rgba(255, 230, 184, 0.08) 100%);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.12s ease;

  &:active {
    transform: scale(0.98);
  }

  &-icon {
    flex: none;
    display: inline-flex;
    align-items: center;
    font-size: 14px;
    color: #ffd77a;
  }

  &-text {
    flex: 1;
    min-width: 0;
    font-size: 12px;
    font-weight: 600;
    color: #ffe6b8;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &-cta {
    flex: none;
    padding: 3px 9px;
    border-radius: 999px;
    background: linear-gradient(135deg, #ffe9b0 0%, #ffcb61 100%);
    color: #5a3a00;
    font-size: 11px;
    font-weight: 700;
    line-height: 16px;
  }
}

.album-hero__act {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 30px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.26);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  .van-icon {
    font-size: 12px;
    color: #ffd77a;
  }

  &:active {
    background: rgba(255, 255, 255, 0.24);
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
    /* 长简介先收成 4 行，"更多"再展开，避免把播放区和节目列表顶到屏幕外 */
    &.is-collapsed {
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }

  &__toggle {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-top: 6px;
    padding: 0;
    border: none;
    background: transparent;
    font-size: 12px;
    color: #ee5b3f;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    .van-icon {
      font-size: 11px;
    }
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
  min-height: 38px;
  /* 高度放开：主按钮里要放"继续播放 + 集名"两行 */
  height: auto;
  padding: 5px 10px;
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
    flex: none;
  }

  /* 主按钮里的"续播到哪一集"：主文案 + 小字集名上下排，窄屏也能读全 */
  &__label {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    text-align: left;
  }

  &__sub {
    max-width: 100%;
    margin-top: 2px;
    font-size: 10.5px;
    font-style: normal;
    font-weight: 500;
    line-height: 1.2;
    color: rgba(255, 255, 255, 0.86);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  /* 订阅按钮里的"多少人已订阅"用弱化灰字，不抢按钮文字 */
  &--ghost &__sub {
    color: #a08d86;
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
/* Tab 上的次数角标：节目/评价带数字，灰底小胶囊，不吃 tab 高度 */
.tab-title {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;

  &__badge {
    font-size: 10px;
    font-style: normal;
    font-weight: 500;
    line-height: 14px;
    color: #93989f;
  }
}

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
