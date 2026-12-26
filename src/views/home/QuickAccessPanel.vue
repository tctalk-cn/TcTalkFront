<template>
  <van-popup
      :show="show"
      position="left"
      class="quick-panel"
      :style="{width: '82%', maxWidth: '21rem'}"
      @update:show="(v: boolean) => emit('update:show', v)"
  >
    <!-- 头部：用户信息 -->
    <header class="panel-head">
      <div class="panel-head__user" @click="goLoginOrProfile">
        <img class="panel-head__avatar" :src="avatarSrc" alt="头像" @error="avatarFailed = true"/>
        <div class="panel-head__meta">
          <p class="panel-head__name">{{ memberInfo?.id ? displayName : '未登录' }}</p>
          <p class="panel-head__desc">{{ memberInfo?.id ? '欢迎回来' : '登录后同步你的快捷入口' }}</p>
        </div>
      </div>
      <van-icon name="cross" class="panel-head__close" @click="close"/>
    </header>

    <div class="panel-body">
      <!-- 快捷入口 -->
      <section class="panel-block">
        <div class="panel-block__title">快捷入口</div>
        <div class="shortcut-grid">
          <button
              v-for="item in shortcuts"
              :key="item.key"
              type="button"
              class="shortcut"
              @click="handleShortcut(item)"
          >
            <span class="shortcut__icon" :style="{background: item.bg}">
              <van-icon :name="item.icon" size="20"/>
              <!-- 消息通知带未读红点：入驻初审结果也从这里进来，红点能让用户知道有新结论 -->
              <em v-if="item.key === 'message' && unread > 0" class="shortcut__badge">
                {{ unread > 99 ? '99+' : unread }}
              </em>
            </span>
            <span class="shortcut__text">{{ item.text }}</span>
          </button>
        </div>
      </section>

      <!-- 常用功能 -->
      <section class="panel-block">
        <div class="panel-block__head">
          <span class="panel-block__title">常用功能</span>
          <span class="panel-block__more" @click="go('/member')">全部<van-icon name="arrow" size="10"/></span>
        </div>
        <div class="entry-grid">
          <button
              v-for="item in functions"
              :key="item.text"
              type="button"
              class="entry"
              @click="go(item.to)"
          >
            <span class="entry__icon"><van-icon :name="item.icon" size="18"/></span>
            <span class="entry__text">{{ item.text }}</span>
          </button>
        </div>
      </section>

      <!-- 常用小程序 -->
      <section class="panel-block">
        <div class="panel-block__head">
          <span class="panel-block__title">常用小程序</span>
          <span class="panel-block__tip">常用服务一键直达</span>
        </div>
        <div class="mini-grid">
          <button
              v-for="item in miniApps"
              :key="item.text"
              type="button"
              class="mini"
              @click="go(item.to)"
          >
            <span class="mini__icon" :style="{background: item.bg}">
              <van-icon :name="item.icon" size="19" color="#fff"/>
            </span>
            <span class="mini__text">{{ item.text }}</span>
          </button>
        </div>
      </section>
    </div>

    <footer class="panel-foot">
      <button type="button" class="panel-foot__btn" @click="go('/member')">个人中心</button>
    </footer>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import {storeToRefs} from "pinia";
import {MEMBER_AVATAR_SKELETON, useProfileStore} from "@/stores/member_store.ts";
import {useUnreadCount} from "@/api/member/member_message_api.ts";
import defaultAvatar from "@/assets/images/avatar_default.png";

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

const router = useRouter();
const {memberInfo, isAvatarPending} = storeToRefs(useProfileStore());

const avatarFailed = ref(false);
const avatarSrc = computed(() => {
    // 资料请求中先显示骨架，避免默认头像闪一下
    if (isAvatarPending.value) return MEMBER_AVATAR_SKELETON;
    return avatarFailed.value || !memberInfo.value?.avatarUrl ? defaultAvatar : memberInfo.value.avatarUrl;
});
const displayName = computed(
    () => memberInfo.value?.nickname || memberInfo.value?.username || '同辰用户'
);

const close = () => emit('update:show', false);

/** 未读消息数：面板每次被打开时刷新一次，失败按 0 处理（不显示红点比显示错的数字安全） */
const unread = ref(0);
const loadUnread = async () => {
  if (!memberInfo.value?.id) {
    unread.value = 0;
    return;
  }
  try {
    const {data} = await useUnreadCount();
    unread.value = Number(data ?? 0);
  } catch (e) {
    unread.value = 0;
  }
};
// 面板是全屏的，底部「个人中心」按钮会被全局「你有新消息」气泡压住；
// 气泡在别的组件里，拿不到面板状态，这里用全局事件通知它让位（关闭时也要复位）
watch(() => props.show, (v: boolean) => {
  window.dispatchEvent(new CustomEvent('tc-quick-panel', {detail: v}));
  if (v) loadUnread();
});
onBeforeUnmount(() => {
  window.dispatchEvent(new CustomEvent('tc-quick-panel', {detail: false}));
});

// 统一跳转：先关面板，再跳页，避免返回时面板还开着
const go = (to: string) => {
  close();
  router.push({path: to});
};

const goLoginOrProfile = () => go(memberInfo.value?.id ? '/member' : '/login');

type Shortcut = { key: string; text: string; icon: string; bg: string; disabled?: boolean };

// 顶部四个主入口：扫码 / 钱包 / 券码 / 消息
const shortcuts: Shortcut[] = [
  {key: 'scan', text: '扫一扫', icon: 'scan', bg: 'linear-gradient(135deg,#ff7a45,#ee5b3f)'},
  {key: 'wallet', text: '我的钱包', icon: 'balance-o', bg: 'linear-gradient(135deg,#ffb27a,#ff7a1a)'},
  {key: 'coupon', text: '券码', icon: 'coupon-o', bg: 'linear-gradient(135deg,#ff9db1,#f2516b)'},
  {key: 'message', text: '消息通知', icon: 'bell', bg: 'linear-gradient(135deg,#8ed09a,#31a05f)'},
];

const functions = [
  {text: '儿童学习', icon: 'friends-o', to: '/learn'},
  {text: '我的订单', icon: 'orders-o', to: '/orderCenter/orders'},
  {text: '我的收藏', icon: 'star-o', to: '/favorites'},
  {text: '收听历史', icon: 'clock-o', to: '/readHistory'},
  {text: '我的积分', icon: 'point-gift-o', to: '/points'},
  {text: '积分商城', icon: 'gift-o', to: '/shop'},
  {text: '创作中心', icon: 'bulb-o', to: '/creative/center'},
  {text: '稿件管理', icon: 'todo-list-o', to: '/manuscripts'},
  // 招商入驻：首页招募 banner 一关就再也找不到入口，这里常驻一个，用户从任何页返回都能重新进
  {text: '招商入驻', icon: 'medal-o', to: '/recruit/apply'},
  {text: '服务中心', icon: 'service-o', to: '/service'},
];

const miniApps = [
  {text: '会员中心', icon: 'vip-card-o', to: '/member', bg: 'linear-gradient(135deg,#f7d488,#d9a13b)'},
  {text: '会员卡', icon: 'card', to: '/vipcard', bg: 'linear-gradient(135deg,#9fb4ff,#4b62d6)'},
  {text: '我的权益', icon: 'medal-o', to: '/benefit', bg: 'linear-gradient(135deg,#ffc48c,#f08a3c)'},
  {text: '热播榜', icon: 'bar-chart-o', to: '/home/hot', bg: 'linear-gradient(135deg,#ff9d9d,#e2534f)'},
  {text: '直播间', icon: 'video-o', to: '/home/live', bg: 'linear-gradient(135deg,#b6a4ff,#6a53d6)'},
];

const handleShortcut = (item: Shortcut) => {
  if (item.key === 'wallet') {
    go('/wallet');
    return;
  }
  // 消息通知直接进站内消息中心：招商入驻初审结果等通知都落在这里，点击可回到对应页面继续
  if (item.key === 'message') {
    go('/messageCenter');
    return;
  }
  // 扫码、券码尚无独立页面，先给出明确提示，避免跳到无关页面
  const tips: Record<string, string> = {
    scan: '扫一扫暂未开放，敬请期待',
    coupon: '券码功能建设中，敬请期待',
  };
  showToast(tips[item.key] || '敬请期待');
};
</script>

<style lang="scss" scoped>
.quick-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f6f7f9;

  .panel-head {
    position: relative;
    padding: 1rem 0.9rem 0.9rem;
    background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: space-between;

    &__user {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      min-width: 0;
      cursor: pointer;
    }

    &__avatar {
      width: 2.4rem;
      height: 2.4rem;
      border-radius: 50%;
      object-fit: cover;
      background: #eef2f7;
      border: 0.06rem solid rgba(255, 255, 255, 0.85);
      flex: none;
    }

    &__meta {
      min-width: 0;
    }

    &__name {
      font-size: 0.95rem;
      font-weight: 700;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    &__desc {
      margin-top: 0.15rem;
      font-size: 0.65rem;
      opacity: 0.85;
    }

    &__close {
      flex: none;
      font-size: 1rem;
      opacity: 0.9;
      padding: 0.2rem;
    }
  }

  .panel-body {
    flex: 1;
    overflow-y: auto;
    padding: 0.7rem 0.6rem 1rem;
  }

  .panel-block {
    padding: 0.75rem 0.6rem;
    margin-bottom: 0.6rem;
    background: #fff;
    border-radius: 0.7rem;
    box-shadow: 0 0.1rem 0.35rem rgba(0, 0, 0, 0.04);

    &__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    &__title {
      font-size: 0.78rem;
      font-weight: 700;
      color: #242424;
    }

    &__more {
      display: flex;
      align-items: center;
      gap: 0.1rem;
      font-size: 0.62rem;
      color: #969799;
      cursor: pointer;
    }

    &__tip {
      font-size: 0.6rem;
      color: #b3b7c7;
    }
  }

  .shortcut-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    margin-top: 0.75rem;
  }

  .shortcut {
    position: relative;
    background: transparent;
    border: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    cursor: pointer;

    &__icon {
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 0.85rem;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      box-shadow: 0 0.18rem 0.4rem rgba(0, 0, 0, 0.14);
      transition: transform 0.15s;
    }

    &:active &__icon {
      transform: scale(0.92);
    }

    &__text {
      font-size: 0.62rem;
      color: #444;
      white-space: nowrap;
    }

    /* 未读红点压在图标右上角，和会员页消息角标保持同一套观感 */
    &__badge {
      position: absolute;
      top: -0.22rem;
      right: 50%;
      transform: translateX(1.2rem);
      min-width: 0.62rem;
      height: 0.62rem;
      padding: 0 0.14rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.44rem;
      font-style: normal;
      line-height: 1;
      color: #fff;
      background: #d9432c;
      border-radius: 0.31rem;
      border: 1px solid #fff;
      box-sizing: border-box;
    }
  }

  .entry-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    row-gap: 0.85rem;
    margin-top: 0.8rem;
  }

  .entry {
    background: transparent;
    border: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3rem;
    cursor: pointer;

    &__icon {
      width: 2.05rem;
      height: 2.05rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f1f5fb;
      color: #ee5b3f;
      transition: transform 0.15s;
    }

    &:active &__icon {
      transform: scale(0.92);
    }

    &__text {
      font-size: 0.6rem;
      color: #555;
      white-space: nowrap;
    }
  }

  .mini-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    row-gap: 0.85rem;
    margin-top: 0.8rem;
  }

  .mini {
    background: transparent;
    border: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.32rem;
    cursor: pointer;

    &__icon {
      width: 2.2rem;
      height: 2.2rem;
      border-radius: 0.7rem;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0.15rem 0.35rem rgba(0, 0, 0, 0.1);
      transition: transform 0.15s;
    }

    &:active &__icon {
      transform: scale(0.92);
    }

    &__text {
      font-size: 0.6rem;
      color: #555;
      white-space: nowrap;
    }
  }

  .panel-foot {
    flex: none;
    display: flex;
    gap: 0.5rem;
    padding: 0.55rem 0.6rem calc(0.55rem + env(safe-area-inset-bottom));
    background: #fff;
    border-top: 1px solid #ebedf0;

    &__btn {
      flex: 1;
      /* 底部只剩「个人中心」一个入口，限制最大宽度并居中，避免拉成整条通栏按钮 */
      max-width: 12rem;
      margin: 0 auto;
      height: 1.9rem;
      border: 0;
      border-radius: 0.95rem;
      background: #f2f3f5;
      color: #323233;
      font-size: 0.68rem;
      cursor: pointer;

      &:active {
        background: #e8eaed;
      }
    }
  }
}
</style>