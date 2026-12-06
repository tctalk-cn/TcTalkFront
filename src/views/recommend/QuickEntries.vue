<template>
  <div class="quick-entries">
    <div v-for="entry in entries" :key="entry.label" class="quick-entry"
         @click="$emit('select', entry.label)">
      <div class="entry-icon" :style="{ background: entry.bg }">
        <van-icon :name="entry.icon" size="1.35rem" color="#fff"/>
      </div>
      <span>{{ entry.label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
defineEmits<{ (e: 'select', category: string): void }>();

const entries = [
  {label: '有声小说', icon: 'bookmark-o', bg: 'linear-gradient(135deg,#ff9a44,#fc6076)'},
  {label: '儿童故事', icon: 'smile-o', bg: 'linear-gradient(135deg,#ffb74d,#ff7043)'},
  {label: '知识科普', icon: 'bulb-o', bg: 'linear-gradient(135deg,#4facfe,#00c6ff)'},
  {label: '相声评书', icon: 'music-o', bg: 'linear-gradient(135deg,#a18cd1,#fbc2eb)'},
  {label: '经典文学', icon: 'fire-o', bg: 'linear-gradient(135deg,#f093fb,#f5576c)'},
  {label: '人文历史', icon: 'label-o', bg: 'linear-gradient(135deg,#43e97b,#38f9d7)'},
];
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
