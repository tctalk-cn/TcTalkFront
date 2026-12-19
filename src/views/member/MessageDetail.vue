<template>
  <div class="msg-detail">
    <!-- 返回统一回「我的」：消息中心只是中转页，读完消息不该被塞回列表 -->
    <HeaderTop head-title="消息详情" goBack="true" goBackUrl="/member" variant="light"/>

    <div v-if="loading" class="msg-detail__state">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <div v-else-if="!message" class="msg-detail__state">
      <van-empty image="search" description="消息不存在或已被删除"/>
      <van-button class="msg-detail__state-btn" round type="primary" @click="backToMember">返回我的</van-button>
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
      </div>

      <div v-if="actionPath" class="msg-detail__ops">
        <van-button class="msg-detail__btn" round block type="primary" @click="goAction">
          {{ actionText }}
        </van-button>
        <!-- 只有带动作的消息（团队邀请/审核结果）才提供双按钮，纯通知类只留一个「返回我的」 -->
        <van-button class="msg-detail__btn msg-detail__btn--ghost" round block @click="backToMember">
          返回我的
        </van-button>
      </div>
      <div v-else class="msg-detail__ops">
        <van-button class="msg-detail__btn" round block type="primary" @click="backToMember">
          返回我的
        </van-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useListMessages, useReadMessage} from "@/api/member/member_message_api.ts";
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
  return "系统通知";
});

const tagClass = computed(() => {
  const t = message.value?.type;
  if (t === MESSAGE_TYPE.TEAM_INVITE) return "invite";
  if (t === MESSAGE_TYPE.CONTENT_AUDIT) return "audit";
  return "system";
});

/** 解析 extJson 里的跳转路径（后端下发，可能为空或非法 JSON） */
const extPath = computed(() => {
  const raw = message.value?.extJson;
  if (!raw) return "";
  try {
    const ext = JSON.parse(raw);
    return ext?.path ? String(ext.path) : "";
  } catch (e) {
    return "";
  }
});

/** 消息对应的「去处理」落地页：没有则说明是纯通知 */
const actionPath = computed(() => {
  const t = message.value?.type;
  if (t === MESSAGE_TYPE.TEAM_INVITE) return "/teamInvitations";
  if (t === MESSAGE_TYPE.CONTENT_AUDIT) return extPath.value || "/creative/center/myAlbum";
  return "";
});

const actionText = computed(() => (message.value?.type === MESSAGE_TYPE.TEAM_INVITE ? "去处理邀请" : "查看作品状态"));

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

const backToMember = () => {
  // 上一页正好是「我的」就直接退，别 push 出一层重复的 /member；
  // 否则（深链/从别处进来）用 replace，当前详情页不留在回退栈里，
  // 不然用户在「我的」再点一次返回又会回到这条已经看完的消息
  const historyBack = window.history.state?.back as string | undefined;
  const norm = (historyBack || "").split("?")[0].split("#")[0].replace(/\/+$/, "");
  if (norm === "/member") {
    router.back();
  } else {
    router.replace("/member");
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
