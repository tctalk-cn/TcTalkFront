<template>
  <div class="vip-card" :class="model.vip ? 'vip-card--active' : 'vip-card--idle'">
    <div class="vip-card__left">
      <span class="vip-card__badge">
        <IconPark :icon="Vip" :size="20" :theme="model.vip ? 'filled' : 'outline'"/>
      </span>
      <div class="vip-card__text">
        <p class="vip-card__title">
          <span v-if="loading">加载中…</span>
          <span v-else-if="model.vip">{{ tierName }}</span>
          <span v-else>普通用户</span>
        </p>
        <p v-if="!loading && model.vip" class="vip-card__sub">
          <span v-if="endDateText">{{ endDateText }} 到期</span>
          <span v-if="endDateText" class="vip-card__sep">·</span>
          <span>剩余 {{ model.remainDays }} 天</span>
          <span class="vip-card__sep">·</span>
          <span>{{ model.autoRenew ? '自动续费已开启' : '未开启自动续费' }}</span>
        </p>
        <p v-else-if="!loading" class="vip-card__sub">开通会员，全站付费内容畅听</p>
      </div>
    </div>
    <button class="vip-card__btn" :disabled="loading" @click="goPlans">
      {{ model.vip ? '续费会员' : '立即开通' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {useRouter} from 'vue-router';
import {format} from 'date-fns';
import {Vip} from '@icon-park/vue-next';
import IconPark from '@/components/common/IconPark.vue';
import {Pages} from '@/router/pages.ts';
import {useProfileStore} from '@/stores/member_store.ts';
import {useMemberVipCurrent} from '@/api/member/member_api.ts';
import type {MemberVipCurrent} from '@/models/member_vip.ts';

const router = useRouter();
const {listEnabledPlanCategory} = useProfileStore();

const loading = ref(true);
const model = reactive<MemberVipCurrent>({
  vip: false,
  remainDays: 0,
  autoRenew: false,
});

// 会员层级展示名：优先套餐名，其次分类编码，兜底"会员"
const tierName = computed(() => {
  if (model.planName) return model.planName;
  const code = (model.categoryCode || '').toUpperCase();
  if (code === 'SVIP') return '超级会员';
  if (code === 'KIDS') return '儿童会员';
  if (code) return '会员';
  return '会员';
});

// 兼容后端时间可能是 ISO 字符串或时间戳(number)
const toDate = (v?: string | number | null): Date | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = typeof v === 'number' ? new Date(v) : new Date(v);
  return isNaN(d.getTime()) ? null : d;
};
const endDateText = computed(() => {
  const d = toDate(model.endTime);
  return d ? format(d, 'yyyy-MM-dd') : '';
});

const fetchCurrent = async () => {
  loading.value = true;
  try {
    const {data} = await useMemberVipCurrent();
    if (data) {
      Object.assign(model, data);
    }
  } catch (e) {
    // 拉取失败时保持"普通用户"态，不打断页面
    console.warn('获取会员状态失败', e);
  } finally {
    loading.value = false;
  }
};

// 解析目标分类ID后进入套餐购买页；无法解析时兜底停留在个人中心
const goPlans = async () => {
  try {
    const cats = await listEnabledPlanCategory();
    const code = model.categoryCode;
    const target = (cats || []).find((c) => c.categoryCode === code) || (cats || [])[0];
    if (target) {
      router.push({
        name: Pages.planCategory,
        params: {id: target.id},
        query: {categoryCode: target.categoryCode},
      });
      return;
    }
  } catch (e) {
    console.warn('跳转套餐页失败', e);
  }
  router.push({name: Pages.profile});
};

onMounted(fetchCurrent);
</script>

<style lang="scss" scoped>
.vip-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.4rem;
  padding: 0.5rem 0.6rem;
  border-radius: 0.5rem;
  color: $fc;
  background: rgba(255, 255, 255, 0.15);
  box-shadow: 0 0.1rem 0.24rem rgba(0, 0, 0, 0.14);

  &--active {
    background: linear-gradient(135deg, #2b2b3a 0%, #4a3b1a 100%);
  }

  &--idle {
    background: rgba(255, 255, 255, 0.15);
  }

  &__left {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  &__badge {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    @include wh(1.8rem, 1.8rem);
    border-radius: 50%;
    margin-right: 0.5rem;
    background: rgba(255, 255, 255, 0.18);
    color: #ffd98a;
  }

  &__text {
    min-width: 0;
  }

  &__title {
    font-size: $font-size;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__sub {
    margin-top: 0.18rem;
    font-size: $font-size-sm;
    opacity: 0.85;
    line-height: 1.2;
  }

  &__sep {
    margin: 0 0.2rem;
    opacity: 0.6;
  }

  &__btn {
    flex: none;
    margin-left: 0.5rem;
    padding: 0.28rem 0.7rem;
    border: none;
    border-radius: 1rem;
    font-size: $font-size-sm;
    font-weight: 600;
    color: #5a3d00;
    background: linear-gradient(135deg, #ffe08a 0%, #ffca4d 100%);

    &:disabled {
      opacity: 0.6;
    }

    &:active {
      transform: scale(0.96);
    }
  }
}
</style>
