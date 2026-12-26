<template>
  <transition name="bubble-in">
    <div v-if="visible" class="msg-bubble" :style="{bottom: bubbleBottom}">
      <van-icon name="cross" class="msg-bubble__close" @click="dismiss"/>
      <div class="msg-bubble__head">
        <van-icon name="bell" class="msg-bubble__head-icon"/>
        <span>你有新消息</span>
      </div>
      <div v-if="unread > 0" class="msg-bubble__row" @click="goMessage">
        <van-icon name="volume-o"/>
        <span>{{ unread }} 条未读消息</span>
        <van-icon name="arrow" class="msg-bubble__arrow"/>
      </div>
      <div v-if="invites > 0" class="msg-bubble__row" @click="goInvites">
        <van-icon name="friends-o"/>
        <span>{{ invites }} 个团队邀请待确认</span>
        <van-icon name="arrow" class="msg-bubble__arrow"/>
      </div>
      <div class="msg-bubble__foot" @click="dismiss">知道了</div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {useProfileStore} from "@/stores/member_store.ts";
import {useUnreadCount} from "@/api/member/member_message_api.ts";
import {useTeamInvitePendingCount} from "@/api/creation/creator_team_api.ts";

const SHOWN_KEY = "tc-msg-bubble-shown";

const router = useRouter();
const route = useRoute();
const {memberInfo} = storeToRefs(useProfileStore());

const unread = ref(0);
const invites = ref(0);
const visible = ref(false);
// 首页快捷面板是否铺开：面板打开时底部「个人中心」按钮会被气泡压住，需要临时抬高
const panelOpen = ref(false);
const onPanelToggle = (e: Event) => {
  panelOpen.value = !!(e as CustomEvent).detail;
};

// 底部有 tabbar 的页面抬高，避免遮挡
const withTabbarPages = ["home", "discover", "subscriber", "member"];
// 没有 tabbar 但有固定底部操作栏（购买/支付、入驻提交）的页面：气泡压在上面会挡住按钮，
// 单独抬高到操作栏之上；两处都用 rem，跟随根字号，不必按像素硬算
const withBottomBarPages = ["bookDetail", "bookOrderConfirm", "recruitApply"];
const bubbleBottom = computed(() => {
    // 快捷面板是全屏弹层，底部按钮在 1.6~4rem 区间，抬到 6.6rem 才真正让开
    if (panelOpen.value) return "6.6rem";
    const name = route.name as string;
    if (withTabbarPages.includes(name)) return "5.6rem";
    if (withBottomBarPages.includes(name)) return "4.8rem";
    return "1.4rem";
});

const isLogin = () => {
  const id = memberInfo.value?.id;
  return !!id && Number(id) > 0;
};

const load = async () => {
  try {
    const [m, t] = await Promise.all([
      useUnreadCount().catch(() => ({data: 0} as any)),
      useTeamInvitePendingCount().catch(() => ({data: 0} as any)),
    ]);
    unread.value = Number((m as any)?.data || 0);
    invites.value = Number((t as any)?.data || 0);
  } catch (e) {
    unread.value = 0;
    invites.value = 0;
  }
};

const showIfNeeded = async () => {
  if (!isLogin()) return;
  if (sessionStorage.getItem(SHOWN_KEY)) return; // 每个会话只主动弹一次
  await load();
  if (unread.value > 0 || invites.value > 0) {
    visible.value = true;
  }
};

const dismiss = () => {
  visible.value = false;
  sessionStorage.setItem(SHOWN_KEY, String(Date.now()));
};

const goMessage = () => {
  dismiss();
  router.push('/messageCenter');
};
const goInvites = () => {
  dismiss();
  router.push('/teamInvitations');
};

onMounted(() => {
  window.addEventListener('tc-quick-panel', onPanelToggle);
  showIfNeeded();
});
onBeforeUnmount(() => window.removeEventListener('tc-quick-panel', onPanelToggle));
</script>

<style lang="scss" scoped>
.msg-bubble {
  position: fixed;
  right: 0.7rem;
  // 低于 vant 弹层（popup/overlay 默认 2000）：抽屉、底部弹层打开时气泡被遮罩压住，不会压住弹层里的输入框和按钮
  z-index: 1900;
  width: 15rem;
  box-sizing: border-box;
  padding: 0.7rem 0.8rem 0.6rem;
  border-radius: 0.7rem;
  background: linear-gradient(150deg, #ffffff 0%, #f3f7ff 100%);
  box-shadow: 0 0.3rem 0.9rem rgba(31, 51, 82, 0.2);
  border: 1px solid #e6eeff;

  &__close {
    position: absolute;
    top: 0.4rem;
    right: 0.5rem;
    font-size: 0.85rem;
    color: #b5b9c0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    font-size: 0.82rem;
    font-weight: 700;
    color: #222;
    margin-bottom: 0.4rem;

    &-icon {
      color: $blue;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.42rem 0.1rem;
    font-size: 0.72rem;
    color: #4a5567;
    border-top: 1px solid #eef2fa;

    &:active {
      background: #f4f8ff;
    }
  }

  &__arrow {
    margin-left: auto;
    color: #c2c9d4;
  }

  &__foot {
    margin-top: 0.4rem;
    text-align: center;
    font-size: 0.7rem;
    color: $blue;
    padding: 0.2rem;
  }
}

.bubble-in-enter-active,
.bubble-in-leave-active {
  transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.bubble-in-enter-from,
.bubble-in-leave-to {
  opacity: 0;
  transform: translateY(0.6rem) scale(0.96);
}
</style>
