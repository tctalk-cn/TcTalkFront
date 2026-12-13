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
  padding: 0.15rem 0.15rem 0.4rem;
  color: $ink-900;
  background: transparent;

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
    @include wh(1.9rem, 1.9rem);
    border-radius: 0.6rem;
    margin-right: 0.5rem;
    background: linear-gradient(135deg, #ffe9c0, $gold-500);
    color: #4a3312;

    /* 未开通用中性灰，避免一上来就是金色会员感 */
    .vip-card--idle & {
      background: $surface-sunken;
      color: $ink-400;
    }
  }

  &__text {
    min-width: 0;
  }

  &__title {
    font-size: 0.86rem;
    font-weight: 700;
    line-height: 1.25;
    color: $ink-900;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__sub {
    margin-top: 0.16rem;
    font-size: $font-size-sm;
    color: $ink-500;
    line-height: 1.3;
  }

  &__sep {
    margin: 0 0.2rem;
    color: $ink-300;
  }

  &__btn {
    flex: none;
    margin-left: 0.5rem;
    padding: 0.3rem 0.72rem;
    border: none;
    border-radius: 1rem;
    font-size: $font-size-sm;
    font-weight: 600;
    color: #fff;
    background: $brand-gradient;
    box-shadow: 0 2px 6px rgba(217, 67, 44, 0.24);

    &:disabled {
      opacity: 0.6;
      box-shadow: none;
    }

    &:active {
      transform: scale(0.96);
    }
  }
}
</style>
