<template>
  <van-pull-refresh v-model="refreshing" @refresh="reload">
    <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :immediate-check="false"
        @load="load"
    >
      <div v-if="rows.length" class="relation-list">
        <article v-for="row in rows" :key="row.memberId" class="relation-row">
          <img class="relation-row__avatar" :src="row.avatarUrl || defaultAvatar" alt="头像" @error="onAvatarError"/>
          <div class="relation-row__main">
            <p class="relation-row__name">{{ row.nickname || '同辰用户' }}</p>
            <p class="relation-row__meta">
              <template v-if="mode === 'following'">
                {{ row.groupName ? `分组：${row.groupName}` : '未分组' }} · 关注于 {{ formatTime(row.time) }}
              </template>
              <template v-else>
                关注你于 {{ formatTime(row.time) }}
              </template>
            </p>
          </div>
          <button
              type="button"
              class="relation-row__btn"
              :class="{'is-plain': row.done}"
              :disabled="row.busy"
              @click="onAction(row)"
          >
            {{ row.done ? doneText : actionText }}
          </button>
        </article>
      </div>
      <van-empty v-else-if="!loading" :description="emptyText"/>
    </van-list>
  </van-pull-refresh>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {showConfirmDialog, showToast} from "vant";
import {
  useAddMemberFollowed,
  useDeleteMemberFollowed,
  useListMemberFans,
  useListMemberFollowed,
} from "@/api/member/member_api.ts";
import defaultAvatar from "@/assets/images/avatar_default.png";
import {formatDate} from "@/utils/date.ts";

interface RelationRow {
  memberId: string;
  nickname: string;
  avatarUrl: string;
  groupName?: string;
  time?: string;
  /** 已处理过的标记：关注页表示已取关，粉丝页表示已回关 */
  done: boolean;
  busy: boolean;
}

const props = defineProps<{ mode: 'following' | 'fans' }>();

const PAGE_SIZE = 20;

const rows = ref<RelationRow[]>([]);
const loading = ref(false);
const finished = ref(false);
const refreshing = ref(false);
const pageNum = ref(1);
// van-list 触发 @load 前会先把 loading 置 true，用独立标记避免把自身的请求挡掉
const inFlight = ref(false);

const actionText = computed(() => (props.mode === 'following' ? '取消关注' : '回关'));
const doneText = computed(() => (props.mode === 'following' ? '已取关' : '已关注'));
const emptyText = computed(() =>
    props.mode === 'following' ? '还没有关注任何人，去发现喜欢的主播吧' : '还没有粉丝，多发布作品更容易被关注哦'
);

const onAvatarError = (e: Event) => {
  (e.target as HTMLImageElement).src = defaultAvatar;
};

const formatTime = (time?: string) => {
  if (!time) return '—';
  const ts = new Date(time).getTime();
  if (isNaN(ts)) return '—';
  const diffDay = Math.floor((Date.now() - ts) / 86400000);
  if (diffDay <= 0) return '今天';
  if (diffDay < 30) return `${diffDay} 天前`;
  return formatDate(new Date(ts), 'yyyy-MM-dd');
};

const mapRow = (raw: any): RelationRow => ({
  memberId: String(raw.followedMemberId ?? raw.memberId ?? ''),
  nickname: raw.followedMemberNickname ?? raw.nickname ?? '',
  avatarUrl: raw.followedMemberAvatarUrl ?? raw.avatarUrl ?? '',
  groupName: raw.groupName,
  time: raw.createTime ?? raw.followTime,
  // 粉丝列表会返回"我是否已关注 TA"，已关注过的直接显示"已关注"，避免一直显示可点击的回关
  done: raw.followed === true,
  busy: false,
});

const load = async () => {
  if (inFlight.value || finished.value) {
    return;
  }
  inFlight.value = true;
  loading.value = true;
  try {
    const res = props.mode === 'following'
        ? await useListMemberFollowed(pageNum.value, PAGE_SIZE)
        : await useListMemberFans(pageNum.value, PAGE_SIZE);
    const page = res?.data;
    const list = (page?.list ?? []).map(mapRow);
    rows.value = rows.value.concat(list);
    if (list.length < PAGE_SIZE) {
      finished.value = true;
    } else {
      pageNum.value += 1;
    }
  } catch (e: any) {
    finished.value = true;
    // 粉丝列表接口未部署时给出更明确的提示，避免看起来像网络故障
    const message = props.mode === 'fans' && e?.status === 404
        ? '粉丝列表接口暂不可用，请重启会员服务后再试'
        : '加载失败，请稍后重试';
    showToast(message);
  } finally {
    loading.value = false;
    inFlight.value = false;
    refreshing.value = false;
  }
};

const reload = () => {
  rows.value = [];
  pageNum.value = 1;
  finished.value = false;
  load();
};

const onAction = async (row: RelationRow) => {
  if (row.busy || row.done) {
    return;
  }
  if (props.mode === 'following') {
    try {
      await showConfirmDialog({
        title: '取消关注',
        message: `确定不再关注「${row.nickname || '该用户'}」吗？`,
        confirmButtonColor: '#ee5b3f',
      });
    } catch (e) {
      return;
    }
  }
  row.busy = true;
  try {
    if (props.mode === 'following') {
      await useDeleteMemberFollowed(row.memberId);
      row.done = true;
      showToast('已取消关注');
    } else {
      const res = await useAddMemberFollowed(row.memberId);
      // data=1 表示新建了关注关系；data=0 说明本来就关注着（或参数不合法），按钮同样置为已关注，
      // 但不能再用"已关注"掩盖失败：两种情况的文案分开，便于用户判断
      row.done = true;
      showToast(Number(res?.data) === 1 ? '已关注' : '你已经关注过 TA 了');
    }
  } catch (e) {
    showToast('操作失败，请稍后重试');
  } finally {
    row.busy = false;
  }
};

watch(
    () => props.mode,
    () => reload(),
    {immediate: true},
);
</script>

<style lang="scss" scoped>
.relation-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.6rem 0.5rem 1rem;
}

.relation-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.7rem 0.7rem;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);

  &__avatar {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    object-fit: cover;
    background: #eef2f7;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.8rem;
    font-weight: 600;
    color: #242424;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin-top: 0.2rem;
    font-size: 0.6rem;
    color: #969799;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__btn {
    flex: none;
    height: 1.7rem;
    padding: 0 0.75rem;
    border: 1px solid $blue;
    border-radius: 0.85rem;
    background: $blue;
    color: #fff;
    font-size: 0.66rem;
    line-height: 1;
    cursor: pointer;

    &:active {
      opacity: 0.85;
    }

    &.is-plain,
    &:disabled {
      border-color: #dcdfe6;
      background: #fff;
      color: #969799;
      cursor: default;
    }
  }
}
</style>