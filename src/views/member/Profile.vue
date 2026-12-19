<template>
  <div class="profile-page">
    <HeaderTop :head-title="profileTitle">
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-badge :content="unreadCount" :show-zero="false" class="action-badge">
          <van-icon class="action-button" name="bell" @click="goMessageCenter"/>
        </van-badge>
        <van-icon class="action-button" name="tv-o"/>
        <van-icon class="action-button" name="setting-o"/>
        <van-icon class="action-button" name="scan"/>
        <van-icon class="action-button" name="bulb-o"/>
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

      <!-- 消息与团队入口 -->
      <section class="msg-team">
        <div class="msg-team__item" @click="goMessageCenter">
          <span class="msg-team__icon"><van-icon name="bell"/></span>
          <span class="msg-team__label">我的消息</span>
          <van-badge v-if="unreadCount > 0" :content="unreadCount" class="msg-team__badge"/>
          <van-icon name="arrow" class="msg-team__arrow"/>
        </div>
        <div class="msg-team__item" @click="goTeamInvitations">
          <span class="msg-team__icon"><van-icon name="friends-o"/></span>
          <span class="msg-team__label">团队邀请</span>
          <van-badge v-if="teamInviteCount > 0" :content="teamInviteCount" class="msg-team__badge"/>
          <van-icon name="arrow" class="msg-team__arrow"/>
        </div>
      </section>

      <!-- 常用服务 -->
      <ServiceSection title="常用服务" :items="navItems" :length="navItems.length"
                      @item-click="handleRecentlyUseClick"/>

      <!-- 创作中心 -->
      <ServiceSection title="创作中心" :items="createItems" :length="createItems.length"
                      @item-click="handleCreativeClick"/>

      <!-- 推荐服务 -->
      <ServiceSection title="推荐服务" :items="recommendServiceItems" :length="4"
                      @item-click="handleCreativeClick"/>
      <!-- 订单、积分商城、会员卡、服务中心、下载APP -->
      <ActionList :actions="actionList"/>
    </section>
    <router-view v-slot="{ Component }">
      <component :is="Component"/>
    </router-view>
  </div>
</template>

<script setup lang="ts">
import {computed, markRaw, onMounted, ref} from "vue";
import {useProfileStore} from "@/stores/member_store.ts";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {storeToRefs} from "pinia";
import {Application, Balance, DownloadFour, Order, Phone, Right, SixPoints, Vip} from "@icon-park/vue-next";
import IconPark from "@/components/common/IconPark.vue";
import {useRouter} from "vue-router";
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
import {countOfflineTracks} from "@/utils/offline_cache.ts";
import {useDressStore} from "@/stores/dress_store.ts";

const {getMemberStatistics} = useProfileStore();
const {memberInfo, memberStatisticsInfo} = storeToRefs(useProfileStore());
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

// 头像：用户未设置或图片加载失败时，统一回退到默认头像
const avatarFailed = ref(false);
const avatarSrc = computed(() => {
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
  {
    icon: "good-job-o",
    text: "我的投票",
    to: "/member/myVotes",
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

const recommendServiceItems = ref([
  {
    icon: "user-circle-o",
    text: "我的课程",
    to: "/member/myCourses",
    badge: ""
  },
  {
    icon: "orders-o",
    text: "个性装扮",
    to: "/dress",
    badge: ""
  },
  {
    icon: "balance-o",
    text: "我的钱包",
    to: "/wallet",
    badge: ""
  },
  {
    icon: "cash-back-record-o",
    text: "游戏中心",
    to: "/game/center",
    badge: ""
  },
  {
    icon: "shop-collect-o",
    text: "会员购中心",
    to: "/msite",
    badge: ""
  },
  {
    icon: "bookmark-o",
    text: "我的书架",
    to: "/msite/shelf",
    badge: ""
  },
  {
    icon: "new-arrival-o",
    text: "我要直播",
    to: "/home/live?publish=1",
    badge: ""
  },
  {
    icon: "hot-sale-o",
    text: "漫画",
    to: "/comic",
    badge: ""
  },
  {
    icon: "hot-o",
    text: "必火推广",
    to: "/promotion",
    badge: ""
  },
  {
    icon: "comment-o",
    text: "社区中心",
    to: "/community",
    badge: ""
  },
  {
    icon: "like-o",
    text: "同辰公益",
    to: "/charity",
    badge: ""
  },
  {
    icon: "hot-sale-o",
    text: "能力加油站",
    to: "/capability",
    badge: ""
  },
]);
// 下面是"我的订单"、"积分商城"、"会员卡"等列表
// 余额/积分已收进「我的钱包」聚合页，这里不再重复放两个资产入口
const actionList = ref([
  {to: '/orderCenter/orders', icon: markRaw(Order), text: '我的订单', isLink: true, isSvg: true},
  {to: '/shop', icon: markRaw(SixPoints), text: '积分商城', isLink: true, isSvg: true},
  {to: '/benefit', icon: markRaw(Balance), text: '我的权益', isLink: true, isSvg: true},
  {to: '/vipcard', icon: markRaw(Vip), text: '会员卡', isLink: true, isSvg: true},
  {to: '/service', icon: markRaw(Application), text: '服务中心', isLink: true, isSvg: true},
  {to: '/download', icon: markRaw(DownloadFour), text: '下载同辰APP', isLink: true, isSvg: true},
]);


const router = useRouter();
const handleRecommendServiceClick = (to) => {
  router.push({path: to});
}
const handleCreativeClick = (to) => {
  // 支持带 query 的路径（如「我要直播」/home/live?publish=1）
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
});

</script>
<style lang="scss" scoped>
.action-badge {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}

.msg-team {
  display: flex;
  gap: 0.3rem;
  margin: 0.3rem 0.35rem 0;
  background: $surface;
  border-radius: 0.6rem;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
  overflow: hidden;

  &__item {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.5rem 0.5rem;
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

  &__arrow {
    color: #c8c9cc;
    font-size: 0.7rem;
    margin-left: 0.1rem;
  }
}

.profile-page {
  width: 100%;
  overflow-x: hidden; /* 隐藏水平滚动条 */
  background: $page-bg;
  min-height: 100vh;
  padding-bottom: 0.6rem;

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
</style>
