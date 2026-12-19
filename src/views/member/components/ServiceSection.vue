<template>
  <section class="spike">
    <div class="spike-header">
      <span class="spike-header-title">{{ title }}</span>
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
            <van-badge v-if="item.badge" :content="item.badge">
              <van-icon v-if="item.icon" :name="item.icon" class="grid-cell__icon"/>
            </van-badge>
            <van-icon v-else-if="item.icon" :name="item.icon" class="grid-cell__icon"/>
            <span class="grid-cell__text">{{ item.text }}</span>
          </div>
        </van-grid-item>
      </van-grid>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{ title: string; items: any[]; length: number }>();
defineEmits(["item-click"]);
</script>

<style lang="scss" scoped>
.spike {
  margin: 0.3rem 0.35rem 0;
  padding-bottom: 0.15rem;
  background: $surface;
  border-radius: 0.6rem;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
  overflow: hidden;

  &-header {
    padding: 0.55rem 0.55rem 0.1rem;
    display: block;

    &-title {
      display: inline-block;
      font-size: 0.74rem;
      font-weight: 700;
      color: $ink-900;
      letter-spacing: 0.01rem;
    }

    &-countdown {
      float: left;

      &-lt {
        margin-top: 1px;
        margin-left: 10px;
        font-size: 12px;
        border: 1px solid #d9432c;
        border-right: none;
        border-bottom-left-radius: 22px;
        border-top-left-radius: 22px;
        height: 18px;
        line-height: 18px;
        padding: 0 3px;
        color: #ffffff;
        background: #d9432c;
        float: left;
      }

      &-rt {
        margin-top: 1px;
        font-size: 12px;
        float: left;
        border: 1px solid #d9432c;
        border-bottom-right-radius: 22px;
        border-top-right-radius: 22px;
        height: 18px;
        line-height: 18px;
        padding: 0 3px;
      }
    }

    &-more {
      float: right;

      &-text {
        height: 20px;
        line-height: 15px;
        font-size: 10px;
      }

      .van-icon {
        margin-left: 2px;
        height: 10px;
        line-height: 10px;
        float: right;
      }
    }
  }

  &-content {
    height: auto;

    .grid-cell {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.24rem;
      padding: 0.5rem 0.1rem;
      cursor: pointer;

      &__icon {
        color: $ink-700;
        font-size: 1.15rem;
      }

      &__text {
        font-size: 0.62rem;
        color: $ink-600;
      }
    }

    .van-card-full {
      background-color: #f1f1f1;
    }
  }
}
</style>
