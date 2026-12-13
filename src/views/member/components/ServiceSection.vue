<template>
  <section class="spike">
    <div class="spike-header">
      <span class="spike-header-title">{{ title }}</span>
    </div>
    <div class="spike-content">
      <van-grid :column-num="length" :border="false" :square="false">
        <van-grid-item
            v-for="(item, idx) in items"
            :key="idx"
            :icon="item.icon"
            :text="item.text"
            :badge="item.badge"
            @click="$emit('item-click', item.to)"
        />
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

    :deep(.van-grid-item__content) {
      padding: 0.5rem 0.1rem;
      background: transparent;
    }

    :deep(.van-grid-item__icon) {
      color: $ink-700;
      font-size: 1.15rem;
    }

    :deep(.van-grid-item__text) {
      margin-top: 0.24rem;
      font-size: 0.62rem;
      color: $ink-600;
    }

    .van-card-full {
      background-color: #f1f1f1;
    }
  }
}
</style>
