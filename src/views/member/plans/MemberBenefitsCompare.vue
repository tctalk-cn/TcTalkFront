<template>
  <div class="benefit-compare">
    <!-- 标题 -->
    <div class="benefit-title">
      <span>会员权益对比</span>
      <span class="benefit-tip">勾选为该方案可享权益</span>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
        <tr>
          <th class="col-name">权益</th>
          <th v-for="(plan, index) in memberPlans" :key="index"
              :class="{ 'active-column': index === activeIndex }">
            {{ plan.memberPlan.planName }}
          </th>
        </tr>
        </thead>
        <tbody>
        <tr v-for="benefit in allBenefits" :key="benefit.benefitCode">
          <td class="col-name">{{ benefit.benefitName }}</td>
          <td v-for="(plan, index) in memberPlans" :key="index"
              :class="{ 'active-column': index === activeIndex }">
            <span v-if="planHasBenefit(plan, benefit)" class="check">✓</span>
          </td>
        </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, defineProps} from 'vue';

interface Benefit {
  benefitCode: string;
  benefitName: string;
}

interface Plan {
  memberPlan: any;
  benefits: Benefit[];
}

const props = defineProps<{
  memberPlans: Plan[];
  activeIndex: number;
}>();

// 生成所有可能的权益集合
const allBenefits = computed(() => {
  const benefitMap = new Map<string, Benefit>();
  props.memberPlans.forEach(plan => {
    plan.benefits.forEach(b => {
      if (!benefitMap.has(b.benefitCode)) {
        benefitMap.set(b.benefitCode, b);
      }
    });
  });
  return Array.from(benefitMap.values());
});

// 判断某个 plan 是否包含某个权益
const planHasBenefit = (plan: Plan, benefit: Benefit) => {
  return plan.benefits.some(b => b.benefitCode === benefit.benefitCode);
};
</script>

<style scoped lang="scss">
.benefit-compare {
  margin-top: 12px;
  padding: 12px 10px 8px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  .benefit-title {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-bottom: 8px;
    font-size: 15px;
    font-weight: 700;
    color: #1f2937;

    .benefit-tip {
      font-size: 10px;
      font-weight: 400;
      color: #9aa4b2;
    }
  }

  .table-wrap {
    overflow-x: auto;
    -ms-overflow-style: none;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  table {
    width: 100%;
    min-width: 340px;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 12px;
  }

  thead th {
    padding: 8px 6px;
    text-align: center;
    white-space: nowrap;
    font-weight: 600;
    color: #4a525f;
    background: #f7f9fc;
    border-bottom: 1px solid #e8edf4;

    &.col-name {
      text-align: left;
      border-top-left-radius: 8px;
    }

    &:last-child {
      border-top-right-radius: 8px;
    }
  }

  tbody td {
    padding: 8px 6px;
    text-align: center;
    color: #6b7480;
    border-bottom: 1px solid #f1f4f8;

    &.col-name {
      text-align: left;
      white-space: nowrap;
      font-weight: 500;
      color: #39424f;
    }

    &.active-column {
      background: #f6f9ff;
    }

    .check {
      font-weight: 700;
      color: #2f6fd0;
    }
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr:last-child td.col-name {
    border-bottom-left-radius: 8px;
  }
}
</style>
