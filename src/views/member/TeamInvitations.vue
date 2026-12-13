<template>
  <div class="team-invitations">
    <HeaderTop head-title="团队邀请" goBack="true"></HeaderTop>

    <van-tabs v-model:active="tab" sticky @change="onTabChange">
      <van-tab title="待处理" name="PENDING" :badge="pendingCount || undefined"/>
      <van-tab title="全部" name="ALL"/>
    </van-tabs>

    <van-pull-refresh v-model="refreshing" @refresh="reload">
      <div v-if="loading && !list.length" class="state"><van-loading size="1.2rem" vertical>加载中…</van-loading></div>
      <van-empty v-else-if="!list.length" image="default" description="暂无团队邀请"/>
      <div v-else class="list">
        <div v-for="it in list" :key="it.id" class="inv">
          <div class="inv__top">
            <div class="inv__avatar"><van-icon name="friends-o"/></div>
            <div class="inv__info">
              <div class="inv__title-row">
                <span class="inv__team">{{ it.teamName || '创作团队' }}</span>
                <span class="inv__badge" :class="statusClass(it.status)">{{ statusText(it.status) }}</span>
              </div>
              <div class="inv__sub">
                <span v-if="inviterName(it)" class="inv__sub-item">
                  <van-icon name="user-o"/>{{ inviterName(it) }}
                </span>
                <span class="inv__sub-item"><van-icon name="clock-o"/>{{ formatTime(it.createTime) }}</span>
              </div>
            </div>
          </div>

          <div v-if="reasonOf(it) || it.albumTitle" class="inv__context">
            <div v-if="it.albumTitle" class="inv__context-row">
              <van-icon name="bookmark-o"/>
              <span>关联专辑：{{ it.albumTitle }}</span>
            </div>
            <div v-if="reasonOf(it)" class="inv__context-row inv__context-row--reason">
              <van-icon name="comment-o"/>
              <span>{{ reasonOf(it) }}</span>
            </div>
          </div>

          <div v-if="it.status === 'PENDING'" class="inv__actions">
            <span class="inv__hint">邀请你加入团队</span>
            <div class="inv__btns">
              <button class="act act--reject" :disabled="it._busy" @click="respond(it, false)">
                <van-icon name="cross"/>
                <span>拒绝</span>
              </button>
              <button class="act act--accept" :disabled="it._busy" @click="respond(it, true)">
                <van-loading v-if="it._busy" size="0.6rem" color="#fff"/>
                <van-icon v-else name="success"/>
                <span>{{ it._busy ? '处理中' : '同意' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </van-pull-refresh>

    <!-- 进入页面时，有待处理邀请 / 未读消息则气泡提醒 -->
    <transition name="inv-bubble">
      <div v-if="bubble.show" class="inv-bubble">
        <span class="inv-bubble__arrow"></span>
        <van-icon name="cross" class="inv-bubble__close" @click="dismissBubble"/>
        <div class="inv-bubble__head">
          <van-icon name="bell"/>
          <span>你有新消息</span>
        </div>
        <div v-if="bubble.invites > 0" class="inv-bubble__row" @click="goPending">
          <van-icon name="friends-o"/>
          <span>{{ bubble.invites }} 个团队邀请待确认</span>
          <van-icon name="arrow" class="inv-bubble__arrow-icon"/>
        </div>
        <div v-if="bubble.unread > 0" class="inv-bubble__row" @click="goMessages">
          <van-icon name="volume-o"/>
          <span>{{ bubble.unread }} 条未读消息</span>
          <van-icon name="arrow" class="inv-bubble__arrow-icon"/>
        </div>
        <div class="inv-bubble__foot" @click="dismissBubble">知道了</div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import {computed, onUnmounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useMyTeamInvitations, useRespondTeamInvite} from "@/api/creation/creator_team_api.ts";
import {useUnreadCount} from "@/api/member/member_message_api.ts";
import {useMemberById} from "@/api/member/member_api.ts";
import type {CreatorTeamMember} from "@/models/creator_team.ts";

type RowView = CreatorTeamMember & {_busy?: boolean; _inviterName?: string};

const router = useRouter();
const tab = ref("PENDING");
const list = ref<RowView[]>([]);
const loading = ref(false);
const refreshing = ref(false);

const formatTime = (v?: string) => (v ? String(v).replace("T", " ").slice(0, 16) : "");
const statusText = (s: string) => (s === "ACCEPTED" ? "已加入" : s === "REJECTED" ? "已拒绝" : "待处理");
const statusClass = (s: string) => (s === "ACCEPTED" ? "is-ok" : s === "REJECTED" ? "is-no" : "is-pending");
const inviterName = (it: RowView) => it._inviterName || "";
/** 邀请事由：优先自定义备注，其次由关联专辑/团队简介生成，保证总能说明「因什么事邀请」 */
const reasonOf = (it: RowView) => {
  if (it.inviteRemark) return `邀请说明：${it.inviteRemark}`;
  if (it.albumTitle) return `邀请事由：共同参与专辑《${it.albumTitle}》创作`;
  if (it.teamIntro) return `团队说明：${it.teamIntro}`;
  return `邀请事由：加入创作团队「${it.teamName || '创作团队'}」`;
};
const pendingCount = computed(() => list.value.filter(x => x.status === "PENDING").length);

const loadInviters = async (rows: RowView[]) => {
  await Promise.all(rows.map(async (r) => {
    if (!r.invitedBy) return;
    try {
      const {data} = await useMemberById(String(r.invitedBy));
      if (data?.nickname) r._inviterName = data.nickname;
    } catch (e) {
      // 忽略
    }
  }));
};

const load = async () => {
  loading.value = true;
  try {
    const status = tab.value === "ALL" ? "ALL" : "PENDING";
    const {data} = await useMyTeamInvitations(status, 50);
    let raw = data ?? [];
    // 兼容尚未重启的旧后端（不认识 status=ALL）：回退到默认待处理，避免「全部」空页
    if (tab.value === "ALL" && !raw.length) {
      const fallback = await useMyTeamInvitations(undefined, 50).catch(() => ({data: []}));
      raw = fallback.data ?? [];
    }
    const rows: RowView[] = raw.map(r => reactive({...r}));
    await loadInviters(rows);
    list.value = rows;
  } catch (e) {
    showToast("邀请加载失败");
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
};

const reload = async () => {
  refreshing.value = true;
  await load();
};
const onTabChange = () => load();

const respond = async (it: RowView, accept: boolean) => {
  it._busy = true;
  try {
    await useRespondTeamInvite(it.teamId, accept);
    showToast(accept ? "已同意，加入团队" : "已拒绝");
    if (tab.value === "PENDING" && !accept) {
      list.value = list.value.filter(x => x.id !== it.id);
    } else {
      it.status = accept ? "ACCEPTED" : "REJECTED";
    }
  } catch (e) {
    showToast("操作失败，请重试");
  } finally {
    it._busy = false;
  }
};

/* -------------------------------------------------- 进入页面的气泡通知 */
const bubble = reactive({show: false, invites: 0, unread: 0});
let bubbleTimer: number | undefined;
let bubbleShown = false; // 本次进入页面只弹一次，切 tab / 下拉刷新不重复打扰

const showBubbleIfNeeded = async () => {
  if (bubbleShown) return;
  bubbleShown = true;
  const invites = list.value.filter(x => x.status === "PENDING").length;
  let unread = 0;
  try {
    const {data} = await useUnreadCount();
    unread = Number(data ?? 0);
  } catch (e) {
    unread = 0;
  }
  if (invites <= 0 && unread <= 0) return;
  bubble.invites = invites;
  bubble.unread = unread;
  bubble.show = true;
  if (bubbleTimer) window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => (bubble.show = false), 6000);
};

const dismissBubble = () => {
  bubble.show = false;
  if (bubbleTimer) window.clearTimeout(bubbleTimer);
};

const goPending = () => {
  dismissBubble();
  if (tab.value !== "PENDING") {
    tab.value = "PENDING";
    load();
  }
  document.querySelector(".list")?.scrollIntoView({behavior: "smooth", block: "start"});
};

const goMessages = () => {
  dismissBubble();
  router.push("/messageCenter");
};

onUnmounted(() => {
  if (bubbleTimer) window.clearTimeout(bubbleTimer);
});

load().then(showBubbleIfNeeded);
</script>

<style lang="scss" scoped>
.team-invitations {
  min-height: 100vh;
  background: #f5f6f8;
  padding-bottom: 1rem;
}

.state {
  display: flex;
  justify-content: center;
  padding: 3rem 0;
}

.list {
  padding: 0.4rem 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.inv {
  background: #fff;
  border-radius: 0.55rem;
  padding: 0.6rem 0.65rem 0;
  box-shadow: 0 0.08rem 0.3rem rgba(31, 51, 82, 0.05);

  &__top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  &__avatar {
    flex: none;
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(145deg, #e8f2ff 0%, #d7e8ff 100%);
    color: $blue;
    font-size: 1rem;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }

  &__team {
    @include sc(0.72rem, #222);
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__badge {
    flex: none;
    font-size: 0.5rem;
    padding: 0.06rem 0.28rem;
    border-radius: 0.4rem;
    line-height: 1.5;

    &.is-pending { color: #e5812c; background: #fff3e6; }
    &.is-ok { color: #07a854; background: #e8f9ef; }
    &.is-no { color: #99a0ab; background: #f2f4f7; }
  }

  &__sub {
    margin-top: 0.2rem;
    display: flex;
    align-items: center;
    gap: 0.55rem;
    @include sc(0.56rem, #999);

    &-item {
      display: inline-flex;
      align-items: center;
      gap: 0.12rem;
    }
  }

  &__context {
    margin-top: 0.45rem;
    padding: 0.35rem 0.45rem;
    border-radius: 0.35rem;
    background: #f6f9ff;
    display: flex;
    flex-direction: column;
    gap: 0.18rem;

    &-row {
      display: flex;
      align-items: flex-start;
      gap: 0.2rem;
      font-size: 0.58rem;
      line-height: 1.5;
      color: #5b6b83;
      word-break: break-all;

      :deep(.van-icon) { margin-top: 0.06rem; color: $blue; }
    }

    &-row--reason { color: #3f4c60; }
  }

  &__actions {
    margin-top: 0.5rem;
    padding: 0.45rem 0;
    border-top: 1px solid #f1f3f7;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
  }

  &__hint {
    font-size: 0.56rem;
    color: #a2a9b4;
  }

  &__btns {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
}

.act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.16rem;
  min-width: 3.5rem;
  height: 1.4rem;
  padding: 0 0.65rem;
  border: none;
  border-radius: 0.7rem;
  font-size: 0.62rem;
  font-weight: 500;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;

  &:active:not(:disabled) { transform: scale(0.95); }
  &:disabled { opacity: 0.6; cursor: default; }

  :deep(.van-icon) { font-size: 0.62rem; }

  &--reject {
    background: #f4f6f9;
    color: #7b8493;
    border: 1px solid #e9edf3;

    &:active:not(:disabled) { background: #eaeef4; }
  }

  &--accept {
    background: linear-gradient(135deg, #4aa3f0 0%, #2b82dc 100%);
    color: #fff;
    box-shadow: 0 0.15rem 0.4rem rgba(49, 144, 232, 0.32);

    &:active:not(:disabled) { box-shadow: 0 0.08rem 0.2rem rgba(49, 144, 232, 0.28); }
  }
}

/* 进入页面时的气泡提醒：沿用全局消息气泡的视觉语言 */
.inv-bubble {
  position: fixed;
  top: 2.2rem;
  right: 0.6rem;
  z-index: 3000;
  width: 12.5rem;
  box-sizing: border-box;
  padding: 0.6rem 0.7rem 0.45rem;
  border-radius: 0.7rem;
  background: linear-gradient(150deg, #ffffff 0%, #f3f7ff 100%);
  box-shadow: 0 0.3rem 0.9rem rgba(31, 51, 82, 0.2);
  border: 1px solid #e6eeff;

  &__arrow {
    position: absolute;
    top: -0.28rem;
    right: 1.4rem;
    width: 0.55rem;
    height: 0.55rem;
    transform: rotate(45deg);
    background: #fff;
    border-left: 1px solid #e6eeff;
    border-top: 1px solid #e6eeff;
  }

  &__close {
    position: absolute;
    top: 0.32rem;
    right: 0.4rem;
    font-size: 0.75rem;
    color: #b5b9c0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.22rem;
    font-size: 0.74rem;
    font-weight: 700;
    color: #222;
    margin-bottom: 0.3rem;

    :deep(.van-icon) { color: $blue; }
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.26rem;
    padding: 0.38rem 0.05rem;
    font-size: 0.66rem;
    color: #4a5567;
    border-top: 1px solid #eef2fa;

    &:active { background: #f4f8ff; }
  }

  &__arrow-icon {
    margin-left: auto;
    color: #c2c9d4;
  }

  &__foot {
    margin-top: 0.25rem;
    text-align: center;
    font-size: 0.64rem;
    color: $blue;
    padding: 0.15rem;
  }
}

.inv-bubble-enter-active,
.inv-bubble-leave-active {
  transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.inv-bubble-enter-from,
.inv-bubble-leave-to {
  opacity: 0;
  transform: translateY(-0.35rem) scale(0.96);
}
</style>
