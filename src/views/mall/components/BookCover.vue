<template>
  <div class="book-cover" :class="paletteClass">
    <img v-if="coverUrl" :src="coverUrl" :alt="title" class="cover-img"/>
    <template v-else>
      <!-- 没有真书封时不放默认图：默认图会让整页每本书长得一样，
           这里按品类渲染统一模板，书名可读、配色稳定，运营补图后自动切换 -->
      <span class="cover-bar"/>
      <span class="cover-title">{{ title }}</span>
      <span class="cover-brand">会员购</span>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  title: string
  category?: string
  coverUrl?: string
}>()

/** 品类 → 配色，与后台 BookCategoryEnums 的编码对应 */
const paletteClass = computed(() => {
  switch (props.category) {
    case 'NOVEL':
      return 'cover-novel'
    case 'HUMANITY':
      return 'cover-humanity'
    case 'BUSINESS':
      return 'cover-business'
    case 'CHILDREN':
      return 'cover-children'
    case 'AUDIO':
      return 'cover-audio'
    default:
      return 'cover-default'
  }
})
</script>

<style scoped lang="scss">
.book-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 12px 12px 12px 16px;
  box-sizing: border-box;

  .cover-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    // 真实书封多是 2:3 的竖版，卡片是 3:4；用 cover 会把书名裁掉（如"乡土中国"竖排标题贴边），
    // 所以改成 contain + 白底，宁可左右留一点白，也不让封面文字缺角
    object-fit: contain;
    background: #fff;
    display: block;
  }

  // 左侧书脊，让色块看起来像一本立起来的书而不是一张便签
  .cover-bar {
    position: absolute;
    left: 6px;
    top: 10%;
    bottom: 10%;
    width: 2px;
    border-radius: 2px;
    background: currentColor;
    opacity: 0.25;
  }

  .cover-title {
    position: relative;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: 0.3px;

    // 书名最多三行，超出截断，避免长短书名把卡片高度拉歪
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
  }

  .cover-brand {
    position: absolute;
    left: 16px;
    bottom: 10px;
    font-size: 9px;
    letter-spacing: 1px;
    opacity: 0.45;
  }

  &.cover-novel {
    background: linear-gradient(155deg, #fdefe9 0%, #f6d6c9 100%);
    color: #8c3c25;
  }

  &.cover-humanity {
    background: linear-gradient(155deg, #eef3fb 0%, #d5e2f4 100%);
    color: #2d4f7f;
  }

  &.cover-business {
    background: linear-gradient(155deg, #f2f0fc 0%, #ddd6f6 100%);
    color: #4a3b8a;
  }

  &.cover-children {
    background: linear-gradient(155deg, #fff8e5 0%, #ffe9b6 100%);
    color: #8a5a10;
  }

  &.cover-audio {
    background: linear-gradient(155deg, #ecfaf4 0%, #cfeee0 100%);
    color: #1d6b4d;
  }

  &.cover-default {
    background: linear-gradient(155deg, #f5f6f8 0%, #e7eaef 100%);
    color: #4e5461;
  }
}
</style>
