<template>
  <section class="action-list">
    <ul>
      <li v-for="(action, index) in actions" :key="index" class="action-item" @click="handleClick(action)">
        <div class="action-icon">
          <component :is="action.icon" v-if="!action.isSvg" theme="filled" size="12" fill="#333"/>
          <component :is="action.icon" v-else class="svg-icon"/>
        </div>
        <div class="action-text">{{ action.text }}</div>
        <van-icon name="arrow" size="12"/>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import {useRouter} from 'vue-router';

interface ActionItem {
  text: string;
  icon: any; // svg组件或者icon-park组件
  to?: string;
  href?: string;
  isSvg?: boolean;
  isLink?: boolean;
}

const props = defineProps<{
  actions: ActionItem[];
}>();

const router = useRouter();

const handleClick = (action: ActionItem) => {
  if (action.href) {
    window.location.href = action.href;
  } else if (action.to) {
    router.push(action.to);
  }
};
</script>

<style lang="scss" scoped>
.action-list {
  margin: 0.12rem 0.35rem 0;
  background: $surface;
  border-radius: 0.5rem;
  /* 和 ServiceSection 统一：细描边 + 极轻投影 */
  border: 1px solid #f0f1f3;
  box-shadow: 0 1px 2px rgba(20, 40, 70, 0.03);
  overflow: hidden;
}

.action-item {
  display: flex;
  align-items: center;
  padding: 0.4rem 0.5rem;
  border-bottom: 1px solid $line;

  &:active {
    background: $surface-sunken;
  }
}

.action-item:last-child {
  border-bottom: none;
}

.action-icon {
  margin-right: 0.35rem;
  color: $brand-500;
}

.action-text {
  flex: 1;
  font-size: 0.68rem;
  color: $ink-800;
}

/* 处理SVG图标样式 */
.svg-icon {
  width: 1rem;
  height: 1rem;
  fill: currentColor;
}
</style>
