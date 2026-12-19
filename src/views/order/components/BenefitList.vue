<template>
  <div v-if="benefits?.length" class="benefit-section">
    <div class="section-title">会员权益</div>

    <div class="benefit-list">
      <div v-for="(b, index) in benefits" :key="index" class="benefit-item">
        <div class="benefit-header">
          <span class="benefit-name">{{ b.benefitName }}</span>
          <span v-if="b.benefitType" class="benefit-type">{{ b.benefitType }}</span>
        </div>
        <div v-if="b.benefitDesc" class="benefit-desc">{{ b.benefitDesc }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {PropType} from "vue";
import {MemberBenefit} from "@/models/order.ts";

const props = defineProps({
  benefits: {
    type: Array as PropType<MemberBenefit[]>,
    default: () => []
  }
});
</script>

<style scoped lang="scss">
.benefit-section {
  margin-bottom: 12px;

  .section-title {
    margin: 0 2px 8px;
    font-size: 14px;
    font-weight: 600;
    color: $ink-900;
  }
}

// 原来每条权益都是独立小白卡 + 各自投影，三五条叠在一起全是"盒子边"，
// 现在合并成一张卡、条目之间用细分割线，视觉更平、更干净
.benefit-list {
  padding: 2px 14px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;

  .benefit-item {
    padding: 11px 0;

    & + .benefit-item {
      border-top: 1px solid $line;
    }
  }

  .benefit-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .benefit-name {
    font-size: 13.5px;
    font-weight: 600;
    color: $ink-800;
  }

  // 会员权益统一用金色点缀（品牌色留给价格和主按钮，避免满屏橙红）
  .benefit-type {
    flex: none;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 11px;
    line-height: 1.7;
    color: $gold-600;
    background: $gold-100;
  }

  .benefit-desc {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.55;
    color: $ink-500;
  }
}
</style>
