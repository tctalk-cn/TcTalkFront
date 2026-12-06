<template>
  <div class="quick-entries">
    <div v-for="entry in HOME_CATEGORIES" :key="entry.code" class="quick-entry"
         @click="$emit('select', entry.code)">
      <div class="entry-icon" :style="{ background: entry.bg }">
        <van-icon :name="entry.icon" size="1.35rem" color="#fff"/>
      </div>
      <span>{{ entry.name }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {HOME_CATEGORIES} from '@/constants/home_categories.ts';

// 抛出分类 code（如 kids），由调用方决定跳转，URL 中不出现中文
defineEmits<{ (e: 'select', code: string): void }>();
</script>

<style lang="scss" scoped>
.quick-entries {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.3rem;
  padding: 0.8rem 0.3rem;
  background: #fff;
  border-radius: 0.8rem;
  box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 0, 0.06);

  .quick-entry {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.68rem;
    color: #444;
    cursor: pointer;

    .entry-icon {
      width: 2.6rem;
      height: 2.6rem;
      border-radius: 0.9rem;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0.2rem 0.5rem rgba(0, 0, 0, 0.12);
      transition: transform 0.15s;
    }

    &:active .entry-icon {
      transform: scale(0.92);
    }
  }
}
</style>