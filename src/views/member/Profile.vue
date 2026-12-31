<template>
  <div class="profile-page" :class="{ 'is-child-route': !isProfileRoot }">
    <!-- 子路由（会员信息 / 离线缓存 / 实名认证…）都是自带顶栏的独立页面，
         命中子路由时只渲染子页面，避免"我的"整页挂在上面、子页面被挤到最底部 -->
    <template v-if="isProfileRoot">
    <HeaderTop :head-title="profileTitle">
      <!-- 品牌位：顶栏左侧常驻「翻书声」，让"我的"这类无标题页也有品牌锚点。
           新版 logo 是"浅底 + 橙色字标"，放在橙色顶栏上会看不见，所以这里只留字，不挂标志图 -->
      <template #logo>
        <span class="brand-lockup">
          <span class="brand-lockup__name">翻书声</span>
        </span>
      </template>
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-badge :content="unreadCount" :show-zero="false" class="action-badge">
          <van-icon class="action-button" name="bell" @click="goMessageCenter"/>
        </van-badge>
        <!-- 设置：清理临时缓存 / 版本号 / 账号与安全 -->
        <van-icon class="action-button" name="setting-o" @click="router.push('/member/settings')"/>
      </template>
    </HeaderTop>
    <section>
      <!-- 用户信息 -->
      <section class="profile-number">
        <router-link :to="memberInfo?.id?'/member/info':'/login'" class="profile-link">
          <!-- 头像框来自「个性装扮」，未装扮时只是一个普通头像 -->
          <span class="avatar-dress" :class="{'has-frame': hasFrame}" :style="frameStyle">
            <img :src="avatarSrc" class="privateImage" alt="用户头像" @error="onAvatarError"/>
            <em v-if="hasFrame" class="avatar-dress__badge">{{ frameItem?.emoji }}</em>
          </span>
          <div class="user-info">
            <p>
              {{ memberInfo?.username }}
              <!-- 专属铭牌，装扮后跟在昵称后面 -->
              <span v-if="hasBadge" class="name-badge" :style="badgeStyle">
                {{ badgeItem?.emoji }} {{ badgeItem?.name }}
              </span>
            </p>
            <p>
              <span class="user-icon">
                <IconPark :icon="Phone" theme="filled" class="mr-2" :size="12"/>
              </span>
              <span class="icon-mobile-number">{{ memberInfo?.phone }}</span>
            </p>
          </div>
          <span class="arrow">
              <IconPark :icon="Right" theme="filled" fill="#fff" class="mr-1" :size="20"/>
          </span>
        </router-link>
        <!--我的会员状态卡片-->
        <div class="vip-zone">
          <VipStatusCard/>
          <!--会员产品方案-->
          <PlanCategorySection/>
        </div>
      </section>
      <!-- 统计数据：动态/关注/粉丝点击下沉到对应明细页，与创作中心统计口径一致 -->
      <section class="info-data">
        <ul class="clear">
          <li
              v-for="(item, index) in statisticsItems"
              :key="index"
              class="info-data-link"
              role="button"
              @click="goStat(item.routeName)"
          >
            <span class="info-data-top"><b>{{ item.value }}</b>个</span>
            <span class="info-data-bottom">{{ item.label }}</span>
          </li>
        </ul>
      </section>

      <!-- 消息与团队入口：紧跟统计行，未读红点常驻，避免被下方最近收听/服务入口挤出首屏 -->
      <section class="msg-team">
        <div class="msg-team__item" @click="goMessageCenter">
          <span class="msg-team__icon"><van-icon name="bell"/></span>
          <span class="msg-team__label">我的消息</span>
          <span v-if="unreadCount > 0" class="msg-team__count">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
          <van-icon name="arrow" class="msg-team__arrow"/>
        </div>
        <div class="msg-team__item" @click="goTeamInvitations">
          <span class="msg-team__icon"><van-icon name="friends-o"/></span>
          <span class="msg-team__label">团队邀请</span>
          <span v-if="teamInviteCount > 0" class="msg-team__count">{{ teamInviteCount > 99 ? '99+' : teamInviteCount }}</span>
          <van-icon name="arrow" class="msg-team__arrow"/>
        </div>
      </section>

      <!-- 最近收听：横向封面轨，避免纵向长列表把消息/服务入口挤出首屏；无记录整块隐藏 -->
      <section v-if="recentHistory.length" class="recent-zone">
        <div class="recent-zone__head">
          <span class="recent-zone__title">最近收听</span>
          <span v-if="listenStatsText" class="recent-zone__stats">{{ listenStatsText }}</span>
          <span class="recent-zone__all" @click="router.push('/readHistory')">
            全部 <van-icon name="arrow" size="11"/>
          </span>
        </div>
        <div class="recent-track">
          <div v-for="item in recentHistory" :key="item.id" class="recent-track__item" @click="goRecentPlay(item)">
            <div class="recent-track__cover">
              <van-image :src="item.mediaCoverUrl" fit="cover"/>
              <span class="recent-track__bar">
                <span :style="{ width: recentProgressPercent(item) + '%' }"/>
              </span>
            </div>
            <p class="recent-track__title">{{ item.mediaTitle || '未命名音频' }}</p>
          </div>
        </div>
      </section>

      <!-- 常用服务：主页放 3 行 12 个较常用入口，剩下 8 个低频入口收进「全部服务」弹层 -->
      <ServiceSection title="常用服务" :items="navItems" :length="4" tint="#ee5b3f"
                      @item-click="handleRecentlyUseClick"/>

      <!-- 创作中心 -->
      <ServiceSection title="创作中心" :items="createItems" :length="4" tint="#ff5f9e"
                      @item-click="handleCreativeClick"/>

      <!-- 我的服务：「全部服务」入口挂在最后一行标题右侧，位置离视线落点最近 -->
      <ServiceSection title="我的服务" :items="assetItems" :length="4" tint="#4b8dff"
                      more="全部服务" @more="allServiceOpen = true"
                      @item-click="handleCreativeClick"/>
      <!-- 订单、积分商城、会员卡、服务中心 -->
      <ActionList :actions="actionList"/>
    </section>

    <!--
      全部服务弹层：放「内容与娱乐 / 创作与社区」8 个低频入口。
      主页留 3 行常用项、低频项折进这里，兼顾「不用滑太多」和「入口好找」。
    -->
    <van-popup
        v-model:show="allServiceOpen"
        position="bottom"
        round
        :style="{ height: '46%' }"
        class="all-service"
    >
      <div class="all-service__head">
        <span class="all-service__title">全部服务</span>
        <van-icon name="cross" class="all-service__close" @click="allServiceOpen = false"/>
      </div>
      <div class="all-service__body">
        <ServiceSection title="内容与娱乐" :items="contentItems" :length="4" tint="#ee5b3f"
                        @item-click="goFromAllService"/>
        <ServiceSection title="创作与社区" :items="communityItems" :length="4" tint="#ff5f9e"
                        @item-click="goFromAllService"/>
      </div>
    </van-popup>
    </template>
    <router-view v-slot="{ Component }">
      <component :is="Component"/>
    </router-view>
  </div>
</template>

<script setup lang="ts">
import {computed, markRaw, onMounted, ref} from "vue";
import {MEMBER_AVATAR_SKELETON, useProfileStore} from "@/stores/member_store.ts";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {storeToRefs} from "pinia";
import {Application, Balance, GoldMedal, Like, Order, Phone, Right, Share, SixPoints, Vip} from "@icon-park/vue-next";
import IconPark from "@/components/common/IconPark.vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import ServiceSection from "@/views/member/components/ServiceSection.vue";
import ActionList from "@/views/member/components/ActionList.vue";
import PlanCategorySection from "@/views/member/components/PlanCategorySection.vue";
import VipStatusCard from "@/views/member/components/VipStatusCard.vue";
import defaultAvatarUrl from "@/assets/images/avatar_default.png";
import {useUnreadCount} from "@/api/member/member_message_api.ts";
import {useMemberPointsSummary} from "@/api/member/asset_api.ts";
import {useTeamInvitePendingCount} from "@/api/creation/creator_team_api.ts";
import {useListListenHistory, useListenStats} from "@/api/member/listen_history_api.ts";
import type {ListenStats} from "@/api/member/listen_history_api.ts";
import type {MemberListenHistory} from "@/models/member_listen_history.ts";
import {normalizeListenDuration} from "@/utils/listen_duration.ts";
import {countOfflineTracks} from "@/utils/offline_cache.ts";
import {useDressStore} from "@/stores/dress_store.ts";

const {getMemberStatistics} = useProfileStore();
const {memberInfo, memberStatisticsInfo, isAvatarPending} = storeToRefs(useProfileStore());
const profileTitle = ref('我的');

// 个性装扮：头像框 / 铭牌在这里真正落到"我的"页面，而不是只在装扮页预览
const dress = useDressStore();
const {frameItem, badgeItem} = storeToRefs(dress);
const hasFrame = computed(() => !!frameItem.value && frameItem.value.id !== 'frame-none');
const frameStyle = computed(() => {
  const f = frameItem.value;
  if (!hasFrame.value || !f) return {};
  return {background: `linear-gradient(135deg, ${f.color} 0%, ${f.color2 || f.color} 100%)`};
});
const hasBadge = computed(() => !!badgeItem.value && badgeItem.value.id !== 'badge-none');
const badgeStyle = computed(() => {
  const b = badgeItem.value;
  if (!hasBadge.value || !b) return {};
  return {background: `linear-gradient(135deg, ${b.color} 0%, ${b.color2 || b.color} 100%)`};
});

// 消息中心未读数（红点角标）
const unreadCount = ref(0);
// 待处理团队邀请数
const teamInviteCount = ref(0);
const goMessageCenter = () => router.push('/messageCenter');
const goTeamInvitations = () => router.push('/teamInvitations');
const loadUnread = async () => {
  try {
    const {data} = await useUnreadCount();
    unreadCount.value = Number(data || 0);
  } catch (e) {
    unreadCount.value = 0;
  }
};
const loadTeamInviteCount = async () => {
  try {
    const {data} = await useTeamInvitePendingCount();
    teamInviteCount.value = Number(data || 0);
  } catch (e) {
    teamInviteCount.value = 0;
  }
};

// 「限时福利」角标跟签到状态走：今天还没签到就亮个 1，签完即消，
// 免得写死一个永远消不掉的红点，用户点进去发现没东西可领
const loadWelfareBadge = async () => {
  try {
    const {data} = await useMemberPointsSummary();
    const target = createItems.value.find((item) => item.text === "限时福利");
    if (target) target.badge = data?.signedToday ? "" : "1";
  } catch (e) {
    // 未登录/接口异常时不加角标，避免误导
  }
};

// 「离线缓存」角标显示已缓存的集数，让用户知道本地存了多少东西
const loadOfflineBadge = async () => {
  const count = await countOfflineTracks();
  const target = navItems.value.find((item) => item.text === "离线缓存") as { badge?: string } | undefined;
  if (target) target.badge = count > 0 ? String(count) : "";
};

// 最近收听：复用收听历史接口取前 5 条，首屏直接续听；拉取失败/无记录整块隐藏
const recentHistory = ref<MemberListenHistory[]>([])
const recentStats = ref<ListenStats | null>(null)

const recentProgressPercent = (item: MemberListenHistory) => {
  const { total, listened } = normalizeListenDuration(item.mediaTotalDuration, item.mediaListenTo)
  if (total <= 0) return 0
  return Math.min(100, Math.round((listened / total) * 100))
}

// 近 7 天收听时长 + 听过专辑数：仅在有记录、且统计有非零值时拼到标题右侧
const listenStatsText = computed(() => {
  const s = recentStats.value
  if (!s) return ''
  const parts: string[] = []
  if (s.weekSeconds > 0) {
    const hours = Math.floor(s.weekSeconds / 3600)
    const mins = Math.round((s.weekSeconds % 3600) / 60)
    parts.push(hours > 0 ? `近7天听 ${hours} 小时` : `近7天听 ${mins} 分钟`)
  }
  if (s.yearAlbums > 0) parts.push(`${s.yearAlbums} 张专辑`)
  return parts.join(' · ')
})

const loadRecent = async () => {
  try {
    const { data } = await useListListenHistory('0', 6)
    recentHistory.value = data?.list ?? []
  } catch (e) {
    recentHistory.value = []
  }
  try {
    const res = await useListenStats()
    recentStats.value = res?.data ?? null
  } catch (e) {
    recentStats.value = null
  }
}

const goRecentPlay = (item: MemberListenHistory) => {
  // 按作品类型分流：0=视频进作品详情，音频进声音详情，与收听历史页同口径
  const isVideo = item.mediaType == null || Number(item.mediaType) === 0
  router.push({
    path: isVideo ? '/sound/soundDetail' : '/sound/audioDetail',
    query: {
      mediaId: String(item.mediaId),
      albumId: String(item.albumId ?? ''),
      creatorMemberId: item.creatorMemberId ? String(item.creatorMemberId) : '',
    },
  })
}

// 头像：资料请求中给骨架，用户未设置或图片加载失败时统一回退到默认头像
const avatarFailed = ref(false);
const avatarSrc = computed(() => {
  // 持久化里只有 token，进页面时资料还没回来：先上骨架，避免默认头像闪一下再被真实头像替换
  if (isAvatarPending.value) {
    return MEMBER_AVATAR_SKELETON;
  }
  const url = memberInfo.value?.avatarUrl;
  if (avatarFailed.value || !url) {
    return defaultAvatarUrl;
  }
  return url;
});
const onAvatarError = () => {
  avatarFailed.value = true;
};

// 统计模块：动态/关注/粉丝点击后进入对应的明细页，与创作中心统计入口复用同一批路由
const statisticsItems = computed(() => [
  {label: '动态', value: memberStatisticsInfo.value?.newsCount || 0, routeName: Pages.myDynamic},
  {label: '关注', value: memberStatisticsInfo.value?.attendCount || 0, routeName: Pages.myFollowingList},
  {label: '粉丝', value: memberStatisticsInfo.value?.fansCount || 0, routeName: Pages.myFansList},
]);

// 统计数字点击：路由不存在时给提示，避免点了毫无反馈
const goStat = (name: string) => {
  if (!router.hasRoute(name)) {
    showToast('该功能暂未开放');
    return;
  }
  router.push({name}).catch(() => showToast('页面跳转失败'));
};

const navItems = ref([
  {
    icon: "down",
    text: "离线缓存",
    to: "/member/offlineCache",
    badge: ""
  },
  {
    icon: "browsing-history-o",
    text: "历史记录",
    to: "/readHistory",
    badge: ""
  },
  {
    icon: "replay",
    text: "稍后再看",
    to: "/watchLater",
    badge: ""
  },
  {
    icon: "star-o",
    text: "我的收藏",
    to: "/favorites",
  },
]);

const createItems = ref([
  {
    icon: "bulb-o",
    text: "创作中心",
    to: "/creative/center",
    badge: ""
  },
  {
    icon: "todo-list-o",
    text: "稿件管理",
    to: "/manuscripts",
    badge: ""
  },
  {
    icon: "gold-coin-o",
    text: "创作收益",
    to: "/creation/income",
    badge: ""
  },
  {
    icon: "points",
    text: "限时福利",
    to: "/welfare",
    badge: ""
  },
]);

/**
 * 图标全部换成语义对得上的 Vant 图标：
 * 原来「我要直播」用 new-arrival-o（新品）、「游戏中心」用 cash-back-record-o（返现）、
 * 「个性装扮」用 orders-o（订单）、漫画和能力加油站还用同一个 hot-sale-o，
 * 用户扫一眼根本猜不到是什么功能。
 */
const assetItems = ref([
  {
    icon: "balance-o",
    text: "我的钱包",
    to: "/wallet",
    badge: ""
  },
  {
    icon: "play-circle-o",
    text: "我的课程",
    to: "/member/myCourses",
    badge: ""
  },
  {
    icon: "brush-o",
    text: "个性装扮",
    to: "/dress",
    badge: ""
  },
  {
    icon: "chart-trending-o",
    text: "我的投票",
    to: "/member/myVotes",
    badge: ""
  },
]);

const contentItems = ref([
  {
    icon: "description",
    text: "漫画",
    to: "/comic",
    badge: ""
  },
  {
    icon: "bookmark-o",
    text: "我的书架",
    to: "/msite/shelf",
    badge: ""
  },
  {
    icon: "shop-collect-o",
    text: "会员购中心",
    to: "/msite",
    badge: ""
  },
  {
    icon: "aim",
    text: "游戏中心",
    to: "/game/center",
    badge: ""
  },
]);

const communityItems = ref([
  {
    icon: "video-o",
    text: "我要直播",
    to: "/home/live?publish=1",
    badge: ""
  },
  {
    icon: "fire-o",
    text: "必火推广",
    to: "/promotion",
    badge: ""
  },
  {
    icon: "chat-o",
    text: "社区中心",
    to: "/community",
    badge: ""
  },
  {
    icon: "upgrade",
    text: "能力加油站",
    to: "/capability",
    badge: ""
  },
]);
// 下面是"我的订单"、"积分商城"、"会员卡"等列表
// 余额/积分已收进「我的钱包」聚合页，这里不再重复放两个资产入口
// 「同辰公益」放在这里而不是九宫格：它是低频入口，放网格里会把最后一行撑成孤零零一个
const actionList = ref([
  {to: '/orderCenter/orders', icon: markRaw(Order), text: '我的订单', isLink: true, isSvg: true},
  // 「我的订阅」是自动续费的唯一自助出口（关闭开关在这里），必须在会员卡旁边有明显入口，
  // 只挂在服务中心的 FAQ 文案里等于用户找不到，属于自动续费的合规硬伤
  {to: '/member/subscriptions', icon: markRaw(Vip), text: '我的订阅', isLink: true, isSvg: true},
  {to: '/shop', icon: markRaw(SixPoints), text: '积分商城', isLink: true, isSvg: true},
  {to: '/benefit', icon: markRaw(Balance), text: '我的权益', isLink: true, isSvg: true},
  {to: '/member/growth', icon: markRaw(SixPoints), text: '我的成长', isLink: true, isSvg: true},
  {to: '/member/invite', icon: markRaw(Share), text: '邀请好友', isLink: true, isSvg: true},
  {to: '/vipcard', icon: markRaw(Vip), text: '会员卡', isLink: true, isSvg: true},
  {to: '/charity', icon: markRaw(Like), text: '同辰公益', isLink: true, isSvg: true},
  // 招商入驻：之前只有首页招募 banner 一个入口，banner 轮换下去用户就再也找不到，
  // 入驻申请/进度都没法回看，这里常驻一个
  {to: '/recruit/apply', icon: markRaw(GoldMedal), text: '招商入驻', isLink: true, isSvg: true},
  {to: '/service', icon: markRaw(Application), text: '服务中心', isLink: true, isSvg: true},
]);


const router = useRouter();
const route = useRoute();

/**
 * 是否停在「我的」主页。
 * 只有 name=member 时渲染整页内容；命中子路由（会员信息/离线缓存/实名认证等）时
 * 只渲染子页面，否则子页面会被挂在本页最底部，用户滚到底才能看到，顶栏也会出现两条。
 */
const isProfileRoot = computed(() => route.name === Pages.member);

const handleCreativeClick = (to) => {
  // 支持带 query 的路径（如「我要直播」/home/live?publish=1）
  router.push(to);
}

// 全部服务弹层：点击某一项后先收起弹层再跳，否则返回时弹层还盖在页面上
const allServiceOpen = ref(false);
const goFromAllService = (to) => {
  allServiceOpen.value = false;
  router.push(to);
}

const handleRecentlyUseClick = (to) => {
  router.push({path: to});
}

onMounted(async () => {
  getMemberStatistics();
  loadUnread();
  loadTeamInviteCount();
  loadWelfareBadge();
  loadOfflineBadge();
  loadRecent();
});

</script>
<style lang="scss" scoped>
/* 顶栏品牌位：HeaderTop 的 #logo 插槽在左侧、标题居中；
   新版字标 logo 是"浅底 + 橙色字"，直接贴到橙色顶栏上不可见，故此处只排字 */
.brand-lockup {
  display: inline-flex;
  align-items: center;
  gap: 0.14rem;
  margin-left: 0.1rem;

  &__name {
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04rem;
    color: #fff;
  }
}

.action-badge {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}

/* 铃铛角标：vant 默认 translate(50%,-50%) 会顶出顶栏上边（实测 y=-2px 被裁掉一半），
   这里收进圆钮内部右上角，并缩小字号，避免 5 个图标挤在一起时更显臃肿 */
.action-badge :deep(.van-badge) {
  top: 0.04rem;
  right: 0.04rem;
  transform: none;
  min-width: 0.75rem;
  height: 0.75rem;
  padding: 0 0.12rem;
  border: none;
  font-size: 0.5rem;
  line-height: 1;
}

.msg-team {
  display: flex;
  gap: 0.24rem;
  margin: 0.35rem 0.35rem 0;
  background: $surface;
  border-radius: 0.55rem;
  border: 1px solid #f0f1f3;
  box-shadow: 0 1px 2px rgba(20, 40, 70, 0.03);
  overflow: hidden;

  &__item {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.42rem 0.45rem;
    position: relative;

    &:active {
      background: #f7f8fa;
    }
  }

  &__icon {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: $brand-100;
    color: $brand-600;
    font-size: 0.85rem;
    flex: none;
  }

  &__label {
    @include sc(0.68rem, #333);
    font-weight: 500;
  }

  &__badge {
    margin-left: auto;
  }

  /* 未读数用自绘胶囊：vant 的 van-badge 空壳默认带 translate(50%,-50%)，
     放在 flex 行里会和右侧箭头错位（实测红点上浮 8px、骑在行边线上），只能自己画 */
  &__count {
    margin-left: auto;
    margin-right: 0.12rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 0.95rem;
    height: 0.95rem;
    padding: 0 0.16rem;
    border-radius: 0.5rem;
    background: $brand-600;
    color: #fff;
    font-size: 0.56rem;
    font-weight: 600;
    line-height: 1;
    flex: none;
  }

  &__arrow {
    color: #c8c9cc;
    font-size: 0.7rem;
    margin-left: 0.1rem;
  }
}

.all-service {
  background: #f7f8f9;

  &__head {
    display: flex;
    align-items: center;
    padding: 0.6rem 0.6rem 0.1rem;
  }

  &__title {
    font-size: 0.74rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__close {
    margin-left: auto;
    color: $ink-400;
    font-size: 0.78rem;
  }

  &__body {
    height: calc(100% - 1.4rem);
    overflow-y: auto;
    padding-bottom: 0.8rem;
    -webkit-overflow-scrolling: touch;
  }
}

.profile-page {
  width: 100%;
  overflow-x: hidden; /* 隐藏水平滚动条 */
  /* 纯灰底配橙色头部显得断层，改成「橙头下方暖白 → 中性灰」的浅渐变过渡，
     视觉上有个承接，比整屏死灰色耐看 */
  background: linear-gradient(180deg, #fdf2ec 0%, #f6f7f8 22%, #f5f6f8 100%);
  min-height: 100vh;
  padding-bottom: 0.6rem;

  /* 子页面有自己的渐变/底色和顶栏，父层不参与绘制，避免"我的"的暖白底色透出来 */
  &.is-child-route {
    min-height: 100vh;
    padding-bottom: 0;
    background: #f5f7fa;
  }

  .profile-number {
    background: $brand-hero;
    border-radius: 0 0 1.2rem 1.2rem;
    padding: 0.2rem 0 0.1rem;
    .profile-link {
      display: flex;
      -webkit-box-align: center;
      -ms-flex-align: center;
      align-items: center;
      background: transparent;
      padding: .666667rem .6rem;

      .privateImage {
        display: inline-block;
        @include wh(2.5rem, 2.5rem);
        border-radius: 50%;
        object-fit: cover;
        background-color: #eef2f7;
        border: 0.06rem solid rgba(255, 255, 255, 0.85);
        box-shadow: 0 0.08rem 0.24rem rgba(0, 0, 0, 0.12);
        vertical-align: middle;

        .privateImage-svg {
          background: $fc;
          border-radius: 50%;
          @include wh(2.5rem, 2.5rem);
        }
      }

      .user-info {
        margin-left: .48rem;
        -webkit-box-flex: 1;
        flex-grow: 1;

        p {
          font-weight: 700;
          @include sc($font-size, $fc);

          .user-icon {
            @include wh(0.5rem, 0.75rem);
            display: inline-block;
            vertical-align: middle;
            line-height: 0.75rem;

            .icon-mobile {
              @include wh(100%, 100%);
            }
          }

          .icon-mobile-number {
            display: inline-block;
            margin-left: 0.2rem;
            @include sc(.57333rem, $fc);

          }
        }

      }

      .arrow {
        @include wh(.46667rem, .98rem);
        display: inline-block;

        svg {
          @include wh(100%, 100%);
        }
      }
    }
  }

  /* 会员区：白卡叠在渐变头上，全页只留"一块品牌色" */
  .vip-zone {
    position: relative;
    z-index: 2;
    margin: 0.35rem 0.4rem 0;
    /* 底部留白要盖住方案卡的投影/浅色边，否则看着像被下一张卡压住 */
    padding: 0.4rem 0.45rem 0.6rem;
    border-radius: 0.7rem;
    background: $surface;
    box-shadow: 0 0.18rem 0.5rem rgba(120, 40, 20, 0.12);
  }

  .info-data {
    /* 与上方会员，白卡拉开距离：原来 0.3rem 与会员卡底边几乎贴在一起 */
    margin: 0.6rem 0.35rem 0;
    border-radius: 0.6rem;
    background: $surface;
    box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
    overflow: hidden;

    ul {
      .info-data-link {
        width: 33%;
        display: inline-block;
        border-right: 1px solid #f1f1f1;
        cursor: pointer;

        /* 点击反馈：与「我的消息」等可点条目保持一致，提示这是入口而非纯数字 */
        &:active {
          background: #f7f8fa;
        }

        span {
          display: block;
          width: 100%;
          text-align: center;
        }

        .info-data-top {
          @include sc(.55rem, #333);
          padding: .853333rem 0 .453333rem;

          b {
            display: inline-block;
            @include sc(1.2rem, $brand-600);
            font-weight: 700;
            line-height: 1rem;
          }
        }

        .info-data-bottom {
          @include sc(.57333rem, #666);
          font-weight: 400;
          padding-bottom: .453333rem;

        }
      }

      .info-data-link:nth-of-type(2) {
        .info-data-top {
          b {
            color: $brand-600;
          }
        }

      }

      .info-data-link:nth-of-type(3) {
        border: 0;

        .info-data-top {
          b {
            color: $brand-600;
          }
        }
      }
    }
  }
}

/* ---------- 个性装扮：头像框 / 铭牌 ----------
   这两个规则写在顶层，避免被 .user-info p 的字号、颜色继承链覆盖。 */
.avatar-dress {
  position: relative;
  display: inline-block;
  flex: 0 0 auto;
  padding: 0.06rem;
  border-radius: 50%;

  &.has-frame {
    padding: 0.1rem;
    box-shadow: 0 0.1rem 0.28rem rgba(0, 0, 0, 0.18);
  }

  &__badge {
    position: absolute;
    right: -0.12rem;
    bottom: -0.12rem;
    font-size: 0.72rem;
    font-style: normal;
    line-height: 1;
    filter: drop-shadow(0 0.04rem 0.1rem rgba(0, 0, 0, 0.25));
  }
}

.name-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.08rem;
  margin-left: 0.25rem;
  padding: 0.02rem 0.28rem;
  border-radius: 0.3rem;
  color: #fff !important;
  font-size: 0.5rem;
  font-weight: 600;
  vertical-align: middle;
  text-shadow: 0 0.02rem 0.06rem rgba(0, 0, 0, 0.18);
}

/* ---------- 最近收听 ---------- */
.recent-zone {
  margin: 0.6rem 0.35rem 0;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &__head {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-bottom: 0.35rem;
  }

  &__title {
    font-size: 0.76rem;
    font-weight: 700;
    color: $ink-900;
  }

  &__stats {
    flex: 1;
    font-size: 0.56rem;
    color: $ink-500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__all {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    font-size: 0.6rem;
    color: $ink-500;
    flex: none;
  }
}

.recent-track {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  padding-bottom: 0.1rem;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex: none;
    width: 4.4rem;
    scroll-snap-align: start;

    &:active {
      opacity: 0.85;
    }
  }

  &__cover {
    position: relative;
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 0.5rem;
    overflow: hidden;
    background: #e7e7e7;

    :deep(.van-image),
    :deep(img) {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 0.16rem;
    background: rgba(0, 0, 0, 0.18);

    span {
      display: block;
      height: 100%;
      background: $blue;
    }
  }

  &__title {
    margin: 0.22rem 0 0;
    font-size: 0.58rem;
    line-height: 1.3;
    color: $ink-900;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
