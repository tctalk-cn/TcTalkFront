<template>
  <div class="msg-center">
    <HeaderTop head-title="消息中心" goBack="true" goBackFallback="/member">
      <template #actions>
        <span v-if="list.length" class="msg-center__readall" @click="readAll">全部已读</span>
      </template>
    </HeaderTop>

    <van-pull-refresh v-model="refreshing" @refresh="reload">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadMore"
      >
        <div class="msg-list">
          <div
              v-for="m in list"
              :key="m.id"
              class="msg-item"
              :class="{'is-unread': m.readStatus === 0}"
              @click="open(m)"
          >
            <div class="msg-item__icon">
              <van-icon :name="iconOf(m.type)"/>
            </div>
            <div class="msg-item__body">
              <div class="msg-item__head">
                <span class="msg-item__title">{{ m.title }}</span>
                <span v-if="m.readStatus === 0" class="msg-item__dot"></span>
              </div>
              <p class="msg-item__content">{{ m.content }}</p>
              <span class="msg-item__time">{{ formatTime(m.createTime) }}</span>
            </div>
          </div>
        </div>

        <van-empty v-if="finished && !list.length" image="default" description="暂无消息"/>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {ref} from "vue";
import {showToast} from "vant";
import {useRouter} from "vue-router";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  useListMessages,
  useReadMessage,
  useReadAllMessages,
} from "@/api/member/member_message_api.ts";
import {MESSAGE_TYPE, type MemberMessage} from "@/models/member_message.ts";

const router = useRouter();

const list = ref<MemberMessage[]>([]);
const loading = ref(false);
const finished = ref(false);
const refreshing = ref(false);
const page = ref(0);
const PAGE_SIZE = 20;

const iconOf = (type: string) => {
  if (type === MESSAGE_TYPE.TEAM_INVITE) return "friends-o";
  if (type === MESSAGE_TYPE.CONTENT_AUDIT) return "certificate";
  if (type === MESSAGE_TYPE.CS_EVAL) return "comment-o";
  // 续费提醒用"余额/钱包"类图标，和审核、客服消息区分开，用户一眼能看出是"要扣款了"
  if (type === MESSAGE_TYPE.VIP_RENEW) return "gold-coin-o";
  // 招商入驻进度用"奖章"：和内容审核、客服、续费三类都不撞图标
  if (type === MESSAGE_TYPE.RECRUIT_AUDIT) return "medal-o";
  return "volume-o";
};

const formatTime = (v?: string) => {
  if (!v) return "";
  return String(v).replace("T", " ").slice(0, 16);
};

const fetchPage = async (reset = false) => {
  try {
    const next = reset ? 1 : page.value + 1;
    const {data} = await useListMessages(undefined, next, PAGE_SIZE);
    const rows = data?.list ?? [];
    if (reset) list.value = rows;
    else list.value = list.value.concat(rows);
    page.value = next;
    const total = Number(data?.total ?? 0);
    if (rows.length < PAGE_SIZE || list.value.length >= total) {
      finished.value = true;
    }
  } catch (e) {
    finished.value = true;
    if (reset) showToast("消息加载失败");
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
};

const loadMore = () => fetchPage(false);
const reload = async () => {
  refreshing.value = true;
  loading.value = true;
  await fetchPage(true);
};

const open = async (m: MemberMessage) => {
  if (m.readStatus === 0) {
    try {
      await useReadMessage(m.id);
      m.readStatus = 1;
    } catch (e) {
      // 忽略
    }
  }
  // 详情页靠这份缓存直接渲染正文（列表接口本身也能查到，缓存只是让点击秒开、少一次请求）；
  // 用 try 包住：无痕模式等禁用 storage 的场景下缓存失败也不能挡住跳转
  try {
    sessionStorage.setItem(`msg:detail:${m.id}`, JSON.stringify(m));
  } catch (e) {
    // 忽略
  }
  // 进详情用 push：列表页留在回退栈里，看完消息才能返回消息中心（之前用 replace 把列表页顶掉了，
  // 详情页的「返回」只能落到更早的「我的」，用户会觉得退错了层级）
  router.push({path: '/messageDetail', query: {id: String(m.id)}});
};

const readAll = async () => {
  try {
    await useReadAllMessages();
    list.value.forEach(m => (m.readStatus = 1));
    showToast("已全部标记为已读");
  } catch (e) {
    showToast("操作失败");
  }
};

// 首屏
loading.value = true;
fetchPage(true);
</script>

<style lang="scss" scoped>
.msg-center {
  min-height: 100vh;
  background: #f5f6f8;
  padding-bottom: 1rem;

  &__readall {
    font-size: 0.6rem;
    color: #fff;
  }
}

.msg-list {
  padding: 0.3rem 0.3rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.msg-item {
  display: flex;
  gap: 0.4rem;
  padding: 0.5rem;
  background: #fff;
  border-radius: 0.4rem;

  &:active {
    background: #f7f8fa;
  }

  &__icon {
    flex: none;
    width: 1.8rem;
    height: 1.8rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ffede8;
    color: $blue;
    font-size: 1rem;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }

  &__title {
    @include sc(0.68rem, #222);
    font-weight: 600;
  }

  &__dot {
    width: 0.3rem;
    height: 0.3rem;
    border-radius: 50%;
    background: #d9432c;
    flex: none;
  }

  &__content {
    margin-top: 0.12rem;
    @include sc(0.6rem, #666);
    line-height: 0.85rem;
    word-break: break-all;
  }

  &__time {
    display: inline-block;
    margin-top: 0.16rem;
    @include sc(0.5rem, #b5b9c0);
  }
}
</style>
