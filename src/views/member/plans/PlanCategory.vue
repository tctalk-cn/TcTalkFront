<template>
  <div class="plan-category-container">
    <HeaderTop head-title="开通VIP会员" go-back="true"/>

    <!-- 分类切换：横向滚动卡片，高度自适应，不会被首屏头部遮挡 -->
    <div class="category-tabs" v-if="categories.length">
      <div class="category-tabs__scroll">
        <button
            v-for="cat in categories"
            :key="cat.categoryCode"
            type="button"
            class="tab-card"
            :class="{ 'tab-active': activeTab === cat.categoryCode }"
            @click="switchCategory(cat)"
        >
          <span class="tab-name">{{ cat.categoryName }}</span>
          <span class="tab-desc" v-if="cat.categoryDesc">{{ cat.categoryDesc }}</span>
        </button>
      </div>
    </div>

    <!-- 方案内容 -->
    <div class="plan-category-container__content">
      <RouterView v-if="activeTab"/>
      <van-empty v-else-if="!categories.length" description="暂无可开通的会员分类"/>
    </div>
  </div>
</template>

<script setup lang="ts">
import {ref, onMounted} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {useProfileStore} from '@/stores/member_store.js';
import HeaderTop from '@/components/layout/header/HeaderTop.vue';
import type {MemberPlanCategory} from '@/models/member_plan_category.ts';

const route = useRoute();
const router = useRouter();
const {listEnabledPlanCategory} = useProfileStore();

const categories = ref<MemberPlanCategory[]>([]);
const activeTab = ref('');

// 切换分类：路径不变时只更新 query，由详情页监听 categoryCode 重新加载
const switchCategory = (cat: MemberPlanCategory) => {
  if (activeTab.value === cat.categoryCode) {
    return;
  }
  activeTab.value = cat.categoryCode;
  if (!cat.pagePath) {
    return;
  }
  const query = {...route.query, categoryCode: cat.categoryCode};
  if (route.path === cat.pagePath) {
    router.replace({query});
  } else {
    router.replace({path: cat.pagePath, query});
  }
};

const syncWithRoute = (code: string) => {
  const matched = categories.value.find(c => c.categoryCode === code) || categories.value[0];
  if (!matched) {
    return;
  }
  activeTab.value = matched.categoryCode;
  if (!matched.pagePath) {
    return;
  }
  // 保证首屏 URL 与选中分类一致
  if (route.path !== matched.pagePath || route.query.categoryCode !== matched.categoryCode) {
    router.replace({
      path: matched.pagePath,
      query: {...route.query, categoryCode: matched.categoryCode}
    });
  }
};

onMounted(async () => {
  categories.value = (await listEnabledPlanCategory()) || [];
  if (!categories.value.length) {
    return;
  }
  syncWithRoute((route.query.categoryCode as string) || '');
});
</script>

<style lang="scss" scoped>
.plan-category-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: #f6f7f9;

  .category-tabs {
    flex-shrink: 0;
    background-color: #fff;
    box-shadow: 0 0.12rem 0.24rem rgba(17, 24, 39, 0.06);

    &__scroll {
      display: flex;
      gap: 0.35rem;
      padding: 0.5rem 0.5rem 0.45rem;
      overflow-x: auto;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    .tab-card {
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.12rem;
      min-width: 4.2rem;
      padding: 0.4rem 0.7rem;
      border: 1px solid transparent;
      border-radius: 0.5rem;
      background-color: #f6f7f9;
      cursor: pointer;
      transition: all 0.2s ease;
      text-align: left;

      .tab-name {
        font-size: 0.76rem;
        font-weight: 700;
        line-height: 1.2;
        color: #1f2329;
        white-space: nowrap;
      }

      .tab-desc {
        font-size: 0.56rem;
        line-height: 1.2;
        color: #8b9199;
        white-space: nowrap;
      }

      &.tab-active {
        background-color: #fff;
        border-color: $brand-500;
        box-shadow: 0 0.1rem 0.3rem rgba(49, 144, 232, 0.16);

        .tab-name {
          color: $brand-500;
        }

        .tab-desc {
          color: #ee5b3f;
        }
      }
    }
  }

  &__content {
    flex: 1;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }
}
</style>
