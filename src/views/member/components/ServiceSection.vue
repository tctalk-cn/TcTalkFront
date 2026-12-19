<template>
  <!-- tint 由父页面按分组传入，用 CSS 变量往下传，避免每个图标单独写一套颜色 -->
  <section class="spike" :style="{ '--tint': tint }">
    <div class="spike-header">
      <span class="spike-header-title">{{ title }}</span>
      <!-- 分组右侧的「全部服务」入口：入口太多时把次要项收进弹层，主页才不会一屏全是图标 -->
      <span v-if="more" class="spike-header-more" role="button" @click="$emit('more')">
        {{ more }}<van-icon name="arrow"/>
      </span>
    </div>
    <div class="spike-content">
      <!--
        点击事件绑定在原生 div 上，再向外 emit item-click。
        注意：不能把 @click 写在 <van-grid-item> 上——Vant GridItem 内部把点击绑定在
        它自己的 content 节点、不会对外 emit click 事件，组件级 @click 根本收不到，
        表现为整组菜单点了没有任何反应。
      -->
      <van-grid :column-num="length" :border="false" :square="false">
        <van-grid-item v-for="(item, idx) in items" :key="idx">
          <div class="grid-cell" role="button" @click="$emit('item-click', item.to)">
            <span class="grid-cell__icon-wrap">
              <van-badge v-if="item.badge" :content="item.badge">
                <van-icon v-if="item.icon" :name="item.icon" class="grid-cell__icon"/>
              </van-badge>
              <van-icon v-else-if="item.icon" :name="item.icon" class="grid-cell__icon"/>
            </span>
            <span class="grid-cell__text">{{ item.text }}</span>
          </div>
        </van-grid-item>
      </van-grid>
    </div>
  </section>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    items: any[];
    length: number;
    tint?: string;
    more?: string;
  }>(),
  { tint: '#ee5b3f', more: '' },
);
defineEmits(["item-click", "more"]);
</script>

<style lang="scss" scoped>
.spike {
  margin: 0.12rem 0.35rem 0;
  padding-bottom: 0.02rem;
  background: $surface;
  border-radius: 0.5rem;
  /* 用极细描边代替重投影：一屏五个卡片堆叠时，投影会互相叠加显脏 */
  border: 1px solid #f0f1f3;
  box-shadow: 0 1px 2px rgba(20, 40, 70, 0.03);
  overflow: hidden;

  &-header {
    padding: 0.18rem 0.5rem 0;
    display: flex;
    align-items: center;

    &-title {
      position: relative;
      padding-left: 0.28rem;
      font-size: 0.62rem;
      font-weight: 700;
      color: $ink-900;
      letter-spacing: 0.01rem;

      /* 用分组主色做一根小竖条，比纯文字标题更有层级，也不会把卡片撑花 */
      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 0.09rem;
        height: 0.46rem;
        border-radius: 0.05rem;
        background: linear-gradient(180deg, color-mix(in srgb, var(--tint) 45%, #fff), var(--tint));
      }
    }

    &-more {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 0.04rem;
      font-size: 0.58rem;
      color: $ink-500;

      .van-icon {
        font-size: 0.54rem;
      }
    }
  }

  &-content {
    height: auto;

    /* 让 4 列占满整行、左右不留空档；之前限了 max-width 导致宽屏下两侧空出一截 */
    :deep(.van-grid) {
      max-width: none;
      width: 100%;
      margin: 0;
    }

    .grid-cell {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.1rem;
      padding: 0.02rem 0.02rem 0.1rem;
      cursor: pointer;

      /* 底托尺寸按列宽的 45% 左右给：4 列各占 25% 宽度，
         底托太小就会被大片留白稀释，看着「空」又不精致 */
      &__icon-wrap {
        width: 2.2rem;
        height: 2.2rem;
        border-radius: 0.58rem;
        display: flex;
        align-items: center;
        justify-content: center;
        background: color-mix(in srgb, var(--tint) 9%, #fff);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tint) 12%, transparent);
        transition: background 0.15s ease;
      }

      &__icon {
        color: var(--tint);
        font-size: 1.15rem;
      }

      &__text {
        font-size: 0.6rem;
        color: $ink-600;
        line-height: 1.1;
      }

      /* 按下时底托加深一点：不能写 `&:active &__icon-wrap`，
         & 会把祖先选择器整段展开，生成 `.x .grid-cell:active .x .grid-cell__icon-wrap` 这种无效选择器 */
      &:active {
        .grid-cell__icon-wrap {
          background: color-mix(in srgb, var(--tint) 18%, #fff);
        }
      }
    }

    .van-card-full {
      background-color: #f1f1f1;
    }
  }
}
</style>
