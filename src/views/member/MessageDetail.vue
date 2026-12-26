<template>
  <div class="msg-detail">
    <!-- 返回回消息中心：详情是从列表点进来的，退到「我的」等于跳过了一层 -->
    <HeaderTop head-title="消息详情" goBack="true" goBackFallback="/messageCenter" variant="light"/>

    <div v-if="loading" class="msg-detail__state">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <div v-else-if="!message" class="msg-detail__state">
      <van-empty image="search" description="消息不存在或已被删除"/>
      <van-button class="msg-detail__state-btn" round type="primary" @click="goBack">返回消息中心</van-button>
    </div>

    <template v-else>
      <div class="msg-detail__card">
        <div class="msg-detail__head">
          <span class="msg-detail__tag" :class="`msg-detail__tag--${tagClass}`">{{ typeText }}</span>
          <span class="msg-detail__time">{{ formatTime(message.createTime) }}</span>
        </div>
        <h2 class="msg-detail__title">{{ message.title }}</h2>
        <!-- content 里的换行是后端拼的，用 pre-wrap 保住排版 -->
        <div class="msg-detail__content">{{ message.content || "（无正文）" }}</div>

        <!-- 审核类消息会实时回查专辑：站内信只是发送那一刻的快照，专辑可能已被删除或状态又变了 -->
        <div v-if="auditState" class="msg-detail__audit">
          <span class="msg-detail__audit-label">专辑当前状态</span>
          <em class="msg-detail__chip" :class="`msg-detail__chip--${auditState.tone}`">{{ auditState.text }}</em>
          <p v-if="auditState.note" class="msg-detail__note">{{ auditState.note }}</p>
        </div>
      </div>

      <div v-if="actionPath" class="msg-detail__ops">
        <van-button class="msg-detail__btn" round block type="primary" @click="goAction">
          {{ actionText }}
        </van-button>
        <!-- 只有带动作的消息（团队邀请/审核结果）才提供双按钮，纯通知类只留一个返回 -->
        <van-button class="msg-detail__btn msg-detail__btn--ghost" round block @click="goBack">
          返回消息中心
        </van-button>
      </div>
      <div v-else class="msg-detail__ops">
        <van-button class="msg-detail__btn" round block type="primary" @click="goBack">
          返回消息中心
        </van-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useListMessages, useReadMessage} from "@/api/member/member_message_api.ts";
import {useQueryAlbum} from "@/api/creation/album_api.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {MESSAGE_TYPE, type MemberMessage} from "@/models/member_message.ts";

const route = useRoute();
const router = useRouter();

const message = ref<MemberMessage | null>(null);
const loading = ref(true);

const CACHE_KEY = "msg:detail:";

const formatTime = (v?: string) => {
  if (!v) return "";
  return String(v).replace("T", " ").slice(0, 16);
};

const typeText = computed(() => {
  const t = message.value?.type;
  if (t === MESSAGE_TYPE.TEAM_INVITE) return "团队邀请";
  if (t === MESSAGE_TYPE.CONTENT_AUDIT) return "审核结果";
  if (t === MESSAGE_TYPE.CS_EVAL) return "服务评价";
  if (t === MESSAGE_TYPE.VIP_RENEW) return "续费提醒";
  if (t === MESSAGE_TYPE.RECRUIT_AUDIT) return "招商入驻";
  return "系统通知";
});

const tagClass = computed(() => {
  const t = message.value?.type;
  if (t === MESSAGE_TYPE.TEAM_INVITE) return "invite";
  if (t === MESSAGE_TYPE.CONTENT_AUDIT) return "audit";
  if (t === MESSAGE_TYPE.CS_EVAL) return "eval";
  if (t === MESSAGE_TYPE.VIP_RENEW) return "renew";
  // 招商入驻进度：用金色系，和"合作/分成"的语义一致，也不与审核、评价、续费撞色
  if (t === MESSAGE_TYPE.RECRUIT_AUDIT) return "recruit";
  return "system";
});

/** 解析 extJson（后端下发，可能为空或非法 JSON） */
const ext = computed<Record<string, any>>(() => {
  const raw = message.value?.extJson;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
});

/** 审核类消息对应的专辑 ID（后端写进 extJson.albumId） */
const auditAlbumId = computed(() => {
  if (message.value?.type !== MESSAGE_TYPE.CONTENT_AUDIT) return "";
  const id = ext.value?.albumId;
  return id ? String(id) : "";
});

/** 消息写死的那句结论：通过 / 驳回 */
const messageSaysPassed = computed(() => Number(ext.value?.auditStatus) === 1);

/**
 * 专辑当前真实状态。
 * 站内信只是"发送那一刻的文本快照"，之后专辑可能被删除、或被重新驳回，
 * 所以进详情页必须回查一次，把真实状态摆出来，别让作者拿旧结论当现状。
 *
 * tone: pass/reject/pending/gone
 */
const auditState = ref<{ tone: string; text: string; note: string } | null>(null);
const AUDIT_TEXT: Record<number, string> = {0: "审核中", 1: "已通过", 2: "已驳回", 3: "审核中"};

const loadAuditState = async (albumId: string) => {
  const memberId = useProfileStore().memberInfo?.id;
  if (!memberId) return;
  try {
    const {data} = await useQueryAlbum(String(memberId), albumId);
    if (!data) {
      // 专辑查不到：这条通知对应的专辑已被删除，而站内信不会跟着撤回
      auditState.value = {
        tone: "gone",
        text: "专辑已删除",
        note: `这条通知对应的专辑（ID ${albumId}）已经不存在了，可能已被删除。站内信不会随专辑删除而撤回，请以「我的专辑」里的实际状态为准。`,
      };
      return;
    }
    const status = Number(data.auditStatus ?? 0);
    const tone = status === 1 ? "pass" : status === 2 ? "reject" : "pending";
    let note = "";
    if (messageSaysPassed.value && status !== 1) {
      note = `通知发出后该专辑状态又变成了「${AUDIT_TEXT[status] ?? "未知"}」，以这里显示的最新状态为准。`;
    } else if (!messageSaysPassed.value && status === 1) {
      note = "该专辑现在已通过审核，可能重新提交后又通过了。";
    }
    auditState.value = {tone, text: AUDIT_TEXT[status] ?? "未知", note};
  } catch (e) {
    // 回查失败不阻塞看消息，只是不显示状态块
    auditState.value = null;
  }
};

/**
 * 消息对应的「去处理」落地页。
 *
 * <p>审核类消息统一落到「创作者中心 - 我的专辑」并带上被处理的专辑ID：
 * 作者打开消息的诉求就是去改内容，直接给列表并高亮那一张，比先跳详情页再自己找更少一步。</p>
 */
const actionPath = computed(() => {
  const t = message.value?.type;
  if (t === MESSAGE_TYPE.TEAM_INVITE) return "/teamInvitations";
  if (t === MESSAGE_TYPE.CONTENT_AUDIT) {
    return auditAlbumId.value
      ? `/creative/center/myAlbum?focusAlbumId=${auditAlbumId.value}`
      : "/creative/center/myAlbum";
  }
  // 客服评价问卷：extJson.sessionId 是评价的唯一凭据，缺了就没法评（bizId 同值，兜底用）
  if (t === MESSAGE_TYPE.CS_EVAL) {
    const sid = ext.value?.sessionId || message.value?.bizId;
    return sid ? `/serviceEval?sessionId=${encodeURIComponent(String(sid))}` : "";
  }
  // 续费提醒：直接落到「我的订阅」，用户打开这条消息的诉求基本就是"去关掉自动续费"
  if (t === MESSAGE_TYPE.VIP_RENEW) return "/member/subscriptions";
  // 招商入驻进度：回到入驻页——四个状态（初审通过/面谈/已入驻/被拒）都在同一页渲染，
  // 落地页不用再分状态猜路由
  if (t === MESSAGE_TYPE.RECRUIT_AUDIT) return "/recruit/apply";
  return "";
});

/**
 * 入驻消息的按钮文案：按 extJson.status 区分，让用户一眼知道点进去是"继续"还是"查看"。
 * 后端没给 status 时用通用文案兜底。
 */
const recruitActionText = computed(() => {
  const status = Number(ext.value?.status);
  if (status === 10) return "去完善资料 / 看面谈安排";
  if (status === 20) return "查看面谈试播进度";
  if (status === 30) return "查看我的入驻权益";
  if (status === 40) return "去修改资料重新提交";
  return "查看入驻进度";
});

const actionText = computed(() => {
  const t = message.value?.type;
  if (t === MESSAGE_TYPE.TEAM_INVITE) return "去处理邀请";
  if (t === MESSAGE_TYPE.CS_EVAL) return "去评价本次服务";
  if (t === MESSAGE_TYPE.VIP_RENEW) return "去管理自动续费";
  if (t === MESSAGE_TYPE.RECRUIT_AUDIT) return recruitActionText.value;
  return "去我的专辑处理";
});

// 消息解析出来后立刻回查专辑状态；直接贴链接进入、缓存命中两种情况都能覆盖
watch(auditAlbumId, (id) => {
  if (id) loadAuditState(id);
}, {immediate: true});

/**
 * 取消息正文：
 * 1) 先读列表页写入的 sessionStorage 缓存（点击进来必定命中，秒开、不多打请求）；
 * 2) 直接粘贴链接/刷新时缓存失效，退化为按页扫列表找这条 id（最多 10 页，避免无限拉）。
 */
const resolveMessage = async (id: string) => {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY + id);
    if (cached) {
      message.value = JSON.parse(cached) as MemberMessage;
      return;
    }
  } catch (e) {
    // 缓存坏了就当没有，继续走接口兜底
  }
  const PAGE_SIZE = 20;
  for (let p = 1; p <= 10; p++) {
    const {data} = await useListMessages(undefined, p, PAGE_SIZE);
    const rows = data?.list ?? [];
    const hit = rows.find((item) => String(item.id) === id);
    if (hit) {
      message.value = hit;
      return;
    }
    const total = Number(data?.total ?? 0);
    if (rows.length < PAGE_SIZE || p * PAGE_SIZE >= total) break;
  }
};

/** 详情的上一级就是消息中心；深链（推送/粘贴链接）进来时上一页不是它，用 replace 兜底回到列表 */
const MESSAGE_CENTER = "/messageCenter";

const goBack = () => {
  const historyBack = window.history.state?.back as string | undefined;
  const norm = (historyBack || "").split("?")[0].split("#")[0].replace(/\/+$/, "");
  if (norm === MESSAGE_CENTER) {
    router.back();
  } else {
    router.replace(MESSAGE_CENTER);
  }
};

const goAction = () => {
  router.push(actionPath.value);
};

const id = String(route.query.id ?? "");
if (!id) {
  loading.value = false;
} else {
  resolveMessage(id)
    .then(async () => {
      // 深链进入时消息可能还是未读，这里补一次置已读（列表页已置过也不会重复发请求）
      if (message.value && message.value.readStatus === 0) {
        try {
          await useReadMessage(message.value.id);
          message.value.readStatus = 1;
        } catch (e) {
          // 已读失败不影响查看正文
        }
      }
    })
    .catch(() => {
      message.value = null;
    })
    .finally(() => {
      loading.value = false;
    });
}
</script>

<style lang="scss" scoped>
.msg-detail {
  min-height: 100vh;
  background: #f5f6f8;
  padding: 0.3rem 0.3rem 1.2rem;

  &__state {
    padding-top: 2rem;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__state-btn {
    width: 6rem;
    margin-top: 0.3rem;
    background: linear-gradient(135deg, #ff8b5c, #ee5b3f);
    border: none;
  }

  &__card {
    padding: 0.6rem 0.6rem 0.7rem;
    background: #fff;
    border-radius: 0.5rem;
    box-shadow: 0 2px 10px rgba(31, 36, 48, 0.05);
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    height: 0.66rem;
    padding: 0 0.24rem;
    border-radius: 0.33rem;
    font-size: 0.5rem;
    font-weight: 600;

    &--invite {
      color: #d9432c;
      background: #ffede8;
    }

    &--audit {
      color: #1f7ae0;
      background: #e9f2ff;
    }

    /* 服务评价：用暖色区分「要你做一件事」的消息，与纯通知区分开 */
    &--eval {
      color: #d9432c;
      background: #ffede8;
    }

    /* 续费提醒：用金色，和"钱要出去了"的语义一致，也与审核/评价类消息区分 */
    &--renew {
      color: #b8791f;
      background: #fdf3e2;
    }

    /* 招商入驻：深金 + 浅金底，和"合作/分成"语义一致 */
    &--recruit {
      color: #94631a;
      background: #fbf1dc;
    }

    &--system {
      color: #6b7280;
      background: #f1f3f6;
    }
  }

  &__time {
    @include sc(0.5rem, #b5b9c0);
  }

  &__title {
    margin: 0.3rem 0 0;
    @include sc(0.74rem, #1f2430);
    font-weight: 700;
    line-height: 1.05rem;
  }

  &__content {
    margin-top: 0.3rem;
    padding-top: 0.3rem;
    border-top: 1px solid #f0f2f5;
    @include sc(0.62rem, #4a4f59);
    line-height: 1.05rem;
    white-space: pre-wrap;
    word-break: break-word;
  }

  /* 实时状态块：与上面的正文用浅灰底区分，提醒这是「现在」的状态而不是消息快照 */
  &__audit {
    margin-top: 0.34rem;
    padding: 0.36rem 0.4rem;
    border-radius: 0.36rem;
    background: #f7f8fa;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.2rem;
  }

  &__audit-label {
    @include sc(0.58rem, #8a9099);
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    height: 0.66rem;
    padding: 0 0.24rem;
    border-radius: 0.33rem;
    font-size: 0.54rem;
    font-style: normal;
    font-weight: 600;

    &--pass {
      color: #12855a;
      background: #e6f6ee;
    }

    &--pending {
      color: #b7791f;
      background: #fff5e6;
    }

    &--reject {
      color: #d9432c;
      background: #ffede8;
    }

    &--gone {
      color: #8a9099;
      background: #eceff3;
    }
  }

  &__note {
    flex: 1 0 100%;
    margin: 0.16rem 0 0;
    @include sc(0.56rem, #8a9099);
    line-height: 0.9rem;
  }

  &__ops {
    margin-top: 0.6rem;
    display: flex;
    flex-direction: column;
    gap: 0.24rem;
    padding: 0 0.2rem;
  }

  &__btn {
    height: 1.7rem;
    font-size: 0.66rem;
    border: none;
    background: linear-gradient(135deg, #ff8b5c, #ee5b3f);
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.25);

    &--ghost {
      background: #fff;
      color: #6b7280;
      box-shadow: none;
      border: 1px solid #e7e9ee;
    }
  }
}
</style>
