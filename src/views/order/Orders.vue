<template>
  <div class="order-container">
    <HeaderTop ref="headerRef" go-back="true"  :head-title="orderTitle" go-back-url="/member">
      <template #search>
        <van-icon name="search"/>
      </template>
      <template #actions>
        <van-icon name="newspaper-o"/>
      </template>
    </HeaderTop>

    <van-tabs
        v-model:active="currentTab"
        class="order-tabs"
        :offset-top="tabsOffsetTop"
        lazy-render
        @click-tab="onTabClick"
        animated
        sticky
    >
      <van-tab
          v-for="tab in orderTabs"
          :key="tab.name"
          :name="tab.name"
      >
        <template #title>{{ tab.label }}</template>
      </van-tab>
    </van-tabs>

    <div class="list-wrapper">
      <RouterView/>
    </div>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

const route = useRoute();
const router = useRouter();
const orderTitle = ref("我的订单");

// Tabs 吸顶时需要避开 Header 的高度
const headerRef = ref<InstanceType<typeof HeaderTop> | null>(null);
const tabsOffsetTop = ref(0);
onMounted(() => {
  tabsOffsetTop.value = headerRef.value?.headerHeight ?? 0;
});

// 明确 Tab 类型
interface OrderTab {
  id: number;
  label: string;
  name: string; // 对应路由 name
}

const orderTabs: OrderTab[] = [
  { id: 1, label: '全部', name: 'allOrders' },
  { id: 2, label: '待付款', name: 'pendingPaymentOrders' },
  { id: 3, label: '评价', name: 'commentOrders' },
];

// 初始化当前 Tab，兜底为 'allOrders'
const currentTab = ref<string>(route.meta.menu as string || 'allOrders');

watch(
    () => route.name,
    (name) => {
      if (name) {
        currentTab.value = name as string;
      }
    },
    { immediate: true }
);


// 点击 Tab 切换路由
const onTabClick = (tab: { name: string }) => {
  router.push({ name: tab.name }).catch(() => {}); // 避免重复导航警告
};
</script>

<style scoped lang="scss">
.order-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f5f6f8;
  overflow: visible;

  .order-tabs {
    // 让吸顶的 tab 栏覆盖卡片内容
    z-index: 50;
    --van-tabs-nav-background: #ffffff;
    --van-tab-text-color: #666666;
    --van-tab-active-text-color: #ff4444;
    --van-tabs-bottom-bar-color: #ff4444;
    --van-tabs-bottom-bar-width: 24px;
    --van-tabs-bottom-bar-height: 3px;
    --van-tab-font-size: 14px;
    --van-tabs-line-height: 44px;

    :deep(.van-tabs__nav) {
      padding: 0 8px;
    }

    :deep(.van-tab) {
      font-weight: 500;
    }

    :deep(.van-tabs__nav--line) {
      border-bottom: 1px solid #f0f0f0;
    }
  }

  .list-wrapper {
    flex: 1;
    padding: 12px 12px calc(16px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }
}
</style>
