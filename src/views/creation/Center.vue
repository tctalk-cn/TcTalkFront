<template>
  <div class="center-container">
    <HeaderTop go-back="true" :head-title="profileTitle" go-back-fallback="/member">
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-badge :content="teamPendingCount" :show-zero="false">
          <van-icon class="action-button" name="friends-o" @click="goTeamInvitations"/>
        </van-badge>
        <!-- 回收站入口收敛到这一处：它是跨类型容器（作品/专辑/笔记/漫画/动态），
             挂在某个 Tab 里会让人以为只有那类内容能删，也让各页入口时有时无 -->
        <van-icon class="action-button" name="delete-o" @click="goRecycleBin"/>
        <van-icon class="action-button" name="newspaper-o"/>
      </template>
    </HeaderTop>
    <!-- 用户信息区域 -->
    <div class="center-container__user-info">
      <div class="user-info__header">
        <img class="user-info__avatar" :src="getAvatarUrl" alt="头像"/>
        <div class="user-info__details">
          <p class="user-info__name">{{ getNickname }}</p>
          <div class="user-info__meta">
            <van-tag round color="rgba(255,255,255,0.22)" text-color="#ffffff">{{ getMemberLevelName }}</van-tag>
            <span class="user-info__uid">TC账号：{{ getUid }}</span>
          </div>
        </div>
        <van-button class="user-info__publish" round @click="handlePublishClick">
          <van-icon name="plus"/>
          发布
        </van-button>
      </div>
      <div class="center-container__stats">
        <button type="button" class="stat-item" @click="goStat(Pages.myWorksList)">
          <b>{{ getWorksCount }}</b>
          <span>作品</span>
        </button>
        <button type="button" class="stat-item" @click="goStat(Pages.myLikesDetail)">
          <b>{{ getLikesCount }}</b>
          <span>获赞</span>
        </button>
        <button type="button" class="stat-item" @click="goStat(Pages.myFollowingList)">
          <b>{{ getAttendCount }}</b>
          <span>关注</span>
        </button>
        <button type="button" class="stat-item" @click="goStat(Pages.myFansList)">
          <b>{{ getFansCount }}</b>
          <span>粉丝</span>
        </button>
      </div>
    </div>
    <!-- 内容区域-->
    <div class="center-container__tabs">
      <!-- tab 仅作导航：面板无内容，真实内容在下方 RouterView。
           不能开 scrollspy——空面板位置相同，滚动到顶部时它会把 active 重置回第一个 tab（专辑）；
           也不能开 animated——空面板的横向过渡只会带来多余位移。 -->
      <van-tabs v-model:active="currentTab" @clickTab="onTabClick">
        <van-tab v-for="(item) in profileTabs" :key="item.name" :name="item.name">
          <template #title>
            <van-icon v-if="item.icon" :name="item.icon"/>
            <div v-if="!item.icon"> {{ item.label }}</div>
          </template>
        </van-tab>
      </van-tabs>
    </div>
    <div class="center-container__content">
      <RouterView/>
    </div>
  </div>
  <!--引入上传组件-->
  <UploadPopup v-model="showUpload"/>

</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {onMounted, ref, watch} from "vue";
import {storeToRefs} from "pinia";
import {showToast} from "vant";
import {useProfileStore} from "@/stores/member_store.ts";
import {useRoute, useRouter} from "vue-router";
import {Pages} from "@/router/pages";
import UploadPopup from "@/views/creation/components/UploadPopup.vue";
import {useTeamInvitePendingCount} from "@/api/creation/creator_team_api.ts";

const profileTitle = ref("创作中心");

const profileStore = useProfileStore();
const {
  getAvatarUrl,
  getNickname,
  getUid,
  getMemberLevelName,
  getWorksCount,
  getLikesCount,
  getAttendCount,
  getFansCount
} = storeToRefs(profileStore);

/**
 * 顶部四个统计数字（作品/获赞/关注/粉丝）来自会员统计接口，
 * 但 store 里的统计信息是持久化的，只在"我的"页刷新过，
 * 所以在创作中心每次进入都要主动拉一次，否则从粉丝/关注页回关后仍是旧数字。
 */
const refreshStatistics = async () => {
  try {
    await profileStore.getMemberStatistics();
  } catch (e) {
    // 统计失败不影响创作中心主体内容，保留上次缓存值即可
  }
};

onMounted(() => refreshStatistics());

const router = useRouter();
const route = useRoute();

// tab 与路由的对应关系：routeName 为空表示该 tab 还没有对应的页面
interface CenterTab extends MenuItem {
  routeName?: string;
}

const profileTabs: CenterTab[] = [
  {id: 1, label: '专辑', name: 'album', routeName: Pages.myAlbum},
  {id: 2, label: '声音', name: 'audio', routeName: Pages.myAudio},
  {id: 3, label: '视频', name: 'video', routeName: Pages.myVideo},
  {id: 4, label: '动态', name: 'dt', routeName: Pages.myDynamic},
  {id: 5, label: '收藏', name: 'favorites', routeName: Pages.myFavorites},
  {id: 6, label: '笔记', name: 'notes', routeName: Pages.myNotes},
  {id: 7, label: '成片', name: 'template', routeName: Pages.myTemplate},
  {id: 8, label: '漫画', name: 'comic', routeName: Pages.myComic},
];
const showUpload = ref(false);

// 团队邀请待处理数（角标）
const teamPendingCount = ref(0);
const goTeamInvitations = () => router.push('/teamInvitations');

/** 去回收站：作品/专辑/笔记/漫画/动态的已删内容都在这一页 */
const goRecycleBin = () => router.push('/creativeRecycle');
const loadTeamPending = async () => {
  try {
    const {data} = await useTeamInvitePendingCount();
    teamPendingCount.value = Number(data || 0);
  } catch (e) {
    teamPendingCount.value = 0;
  }
};
onMounted(() => loadTeamPending());

// 根据当前路由反查高亮的 tab，避免首次进入时没有选中项
const getTabNameByRoute = (routeName?: string | symbol | null) => {
  const tab = profileTabs.find((item) => item.routeName && item.routeName === routeName);
  return tab?.name;
};

const currentTab = ref<MenuItem["name"]>(getTabNameByRoute(route.name) ?? 'album');

watch(
    () => route.name,
    (name) => {
      const tabName = getTabNameByRoute(name);
      if (tabName) {
        currentTab.value = tabName;
        // 切 tab / 从关注、粉丝等页面回到创作中心时同步刷新统计数字
        refreshStatistics();
      }
    }
);

// tab点击切换页面
interface TabClickEvent {
  name: MenuItem["name"];
  title: string;
}

const onTabClick = (tab: TabClickEvent) => {
  const target = profileTabs.find((item) => item.name === tab.name);
  const rollback = () => {
    currentTab.value = getTabNameByRoute(route.name) ?? 'album';
  };
  // 未绑定路由或路由未注册时直接提示，避免 vue-router 抛出 No match 错误
  if (!target?.routeName || !router.hasRoute(target.routeName)) {
    showToast('该功能暂未开放');
    rollback();
    return;
  }
  currentTab.value = tab.name;
  if (route.name === target.routeName) {
    return;
  }
  // 切 tab 用 replace，不能 push：这些 tab 是同一页里的并列视图（专辑/声音/视频/漫画…），
  // push 会把每个 tab 都压进历史栈，顶栏返回读的是 history.state.back，
  // 于是「返回」只会退回上一个 tab（从漫画点返回先回到成片、再点才回到视频…），
  // 物理返回键也要按好几次才出得去。replace 只换当前这条记录：
  // 地址照样跟着 tab 走（可分享/可刷新），但历史栈里创作中心始终只有一条，返回直接回来源页。
  router.replace({name: target.routeName}).catch(() => {
    showToast('页面跳转失败');
    rollback();
  });
};

const handlePublishClick = () => {
  showUpload.value = true
}

// 作品 / 获赞 / 关注 / 粉丝 四个统计数字都可点击，进入对应明细页
const goStat = (name: string) => {
  if (!router.hasRoute(name)) {
    showToast('该功能暂未开放');
    return;
  }
  router.push({name}).catch(() => showToast('页面跳转失败'));
};

</script>

<style lang="scss" scoped>
.center-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: $page-bg;

  &__user-info {
    position: relative;
    padding: 0.9rem 0.9rem 0.7rem;
    background: $brand-hero;
    border-radius: 0 0 1.2rem 1.2rem;
    overflow: hidden;

    .user-info__header {
      display: flex;
      align-items: center;
      gap: 0.8rem;
    }

    .user-info__avatar {
      flex: none;
      width: 3.6rem;
      height: 3.6rem;
      border-radius: 50%;
      object-fit: cover;
      background-color: #eef2f7;
      border: 0.12rem solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 0.12rem 0.4rem rgba(0, 0, 0, 0.16);
    }

    .user-info__details {
      flex: 1;
      min-width: 0;
    }

    .user-info__name {
      margin: 0;
      font-size: $font-size-mx;
      font-weight: 700;
      color: #fff;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-info__meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.3rem;
    }

    .user-info__uid {
      font-size: $font-size-sm;
      color: rgba(255, 255, 255, 0.82);
    }

    .user-info__publish {
      flex: none;
      height: 2.2rem;
      padding: 0 1.05rem;
      border: none;
      font-size: 0.78rem;
      font-weight: 600;
      color: $brand-700;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 0.1rem 0.3rem rgba(120, 30, 20, 0.18);

      .van-icon {
        margin-right: 0.2rem;
        font-size: 0.9rem;
        vertical-align: -0.05rem;
      }
    }
  }

  &__stats {
    display: flex;
    justify-content: space-around;
    margin-top: 0.75rem;
    padding: 0.6rem 0.2rem;
    border-radius: 0.6rem;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.22);

    .stat-item {
      position: relative;
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font-family: inherit;
      cursor: pointer;
      transition: transform 0.15s ease, opacity 0.15s ease;

      &:active {
        transform: scale(0.94);
        opacity: 0.85;
      }

      &:not(:last-child)::after {
        content: '';
        position: absolute;
        right: 0;
        top: 15%;
        height: 70%;
        width: 1px;
        background: rgba(255, 255, 255, 0.25);
      }

      b {
        font-size: 1.05rem;
        font-weight: 700;
        color: #fff;
        line-height: 1.2;
      }

      span {
        margin-top: 0.15rem;
        font-size: $font-size-xs;
        color: rgba(255, 255, 255, 0.82);
      }
    }
  }

  &__tabs {
    margin: 0.15rem 0 0.4rem;
    background: $surface;
  }

  &__content {
    padding: 0 0.35rem;
  }

  .content-container {
    flex: 1; // 占据剩余空间
    overflow-y: auto;
  }
}
</style>