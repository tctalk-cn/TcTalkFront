<template>
  <div class="order-container">
    <HeaderTop ref="headerRef" go-back="true"  :head-title="orderTitle" go-back-fallback="/member">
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
      <!-- 订单各状态子页在本页内本地切换：不经过路由 push，避免切换 tab 改变浏览器地址、
           往历史栈里压一条子路由，导致顶部返回按钮退到上一个 tab 而不是来源页。 -->
      <AllOrders v-if="currentTab === 'allOrders'"/>
      <PendingPaymentOrders v-else-if="currentTab === 'pendingPaymentOrders'"/>
      <CommentOrders v-else-if="currentTab === 'commentOrders'"/>
    </div>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import { onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import AllOrders from "./children/AllOrders.vue";
import PendingPaymentOrders from "./children/PendingPaymentOrders.vue";
import CommentOrders from "./children/CommentOrders.vue";

const route = useRoute();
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
  name: string; // 对应子页组件标识（不再是路由跳转目标）
}

const orderTabs: OrderTab[] = [
  { id: 1, label: '全部', name: 'allOrders' },
  { id: 2, label: '待付款', name: 'pendingPaymentOrders' },
  { id: 3, label: '评价', name: 'commentOrders' },
];

// 允许的 tab 标识集合；用于把直达深链（如待付款/评价链接）映射到初始 tab
const TAB_NAMES = orderTabs.map((t) => t.name);

// 初始化当前 Tab：外部深链直接落到某个子页时按路由名对齐，兜底「全部」
const currentTab = ref<string>(
  TAB_NAMES.includes(route.name as string) ? (route.name as string) : "allOrders"
);

// 页面被其它入口再次导航进入时，按目标路由名同步当前 tab；本页内点击切换不会改动路由
watch(
    () => route.name,
    (name) => {
      if (name && TAB_NAMES.includes(name as string)) {
        currentTab.value = name as string;
      }
    },
    { immediate: true }
);


// 点击 Tab 仅做本地状态切换，不 push 路由：不写地址、不压历史栈，返回按钮始终回到来源页
const onTabClick = (tab: { name: string }) => {
  currentTab.value = tab.name;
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
    --van-tab-active-text-color: #ee5b3f;
    --van-tabs-bottom-bar-color: #ee5b3f;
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
