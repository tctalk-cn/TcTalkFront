<template>
  <div class="comment-statistic-card">
    <div class="stat-top">
      <div class="stat-score">
        <div class="stat-score__num">
          {{ recommendPercentValue }}<span>%</span>
        </div>
        <div class="stat-score__label">推荐值 · {{ totalComments }} 人点评</div>
      </div>
      <div class="stat-bars">
        <div v-for="row in rows" :key="row.label" class="stat-bar">
          <span class="stat-bar__label">{{ row.label }}</span>
          <div class="stat-bar__track">
            <i :style="{width: row.value + '%', background: row.color}"/>
          </div>
          <span class="stat-bar__value">{{ row.value }}%</span>
        </div>
      </div>
    </div>

    <!-- 自己的专辑只读：不展示推荐入口，避免作者自己给自己刷推荐率 -->
    <template v-if="!readonly">
      <div class="stat-tip">你愿意向其他听友推荐此专辑吗？</div>

      <div class="stat-actions">
        <button v-for="item in options"
                :key="item.type"
                class="stat-btn"
                :class="{'is-active': recommendedType === item.type}"
                :style="recommendedType === item.type ? {'--btn-color': item.color} : undefined"
                @click="handleFeedback(item.type)">
          <van-icon :name="item.icon"/>
          <span>{{ item.label }}</span>
        </button>
      </div>
    </template>
    <div v-else class="stat-tip stat-tip--readonly">
      <van-icon name="info-o"/>
      <span>自己的专辑，仅可查看听友评价</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed} from "vue";

const props = defineProps<{
  totalComments: string | number,
  recommendPercent: string | number,
  averagePercent: string | number,
  poorPercent: string | number,
  recommendedType?: number;
  // 只读模式：只看统计与评价列表，不提供「推荐 / 一般 / 不行」入口（作者查看自己的专辑时使用）
  readonly?: boolean;
}>();

const emits = defineEmits(["feedback-handler"]);

// 后端存的是 0-100 的百分比；兼容历史数据里 0-1 的小数写法
const toPercent = (value: string | number | undefined) => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num > 0 && num <= 1 ? num * 100 : num) * 100) / 100;
};

const recommendPercentValue = computed(() => toPercent(props.recommendPercent));
const averagePercentValue = computed(() => toPercent(props.averagePercent));
const poorPercentValue = computed(() => toPercent(props.poorPercent));

const rows = computed(() => [
  {label: '推荐', value: recommendPercentValue.value, color: '#ee5b3f'},
  {label: '一般', value: averagePercentValue.value, color: '#f0b429'},
  {label: '不行', value: poorPercentValue.value, color: '#c9ced6'},
]);

const options = [
  {type: 1, label: '推荐', icon: 'good-job-o', color: '#ee5b3f'},
  {type: 2, label: '一般', icon: 'smile-o', color: '#f0b429'},
  {type: 3, label: '不行', icon: 'warning-o', color: '#8a9099'},
];

const handleFeedback = (type: number) => {
  emits("feedback-handler", type);
};
</script>

<style lang="scss" scoped>
.comment-statistic-card {
  background: #fff;
  border-radius: 0.7rem;
  padding: 0.85rem 0.8rem 0.75rem;
  margin-bottom: 0.6rem;
  box-shadow: 0 0.15rem 0.6rem rgba(31, 45, 61, 0.05);
}

.stat-top {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.stat-score {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;

  &__num {
    color: #ee5b3f;
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;

    span {
      font-size: 0.65rem;
      font-weight: 600;
      margin-left: 0.05rem;
    }
  }

  &__label {
    color: #9aa0a8;
    font-size: 0.56rem;
  }
}

.stat-bars {
  display: flex;
  flex-direction: column;
  gap: 0.34rem;
}

.stat-bar {
  display: flex;
  align-items: center;
  gap: 0.3rem;

  &__label {
    flex: none;
    width: 1.3rem;
    color: #5b6270;
    font-size: 0.56rem;
  }

  &__track {
    flex: 1;
    height: 0.3rem;
    border-radius: 0.15rem;
    background: #f1f3f6;
    overflow: hidden;

    i {
      display: block;
      min-width: 2px;
      height: 100%;
      border-radius: 0.15rem;
      transition: width 0.3s;
    }
  }

  &__value {
    flex: none;
    width: 2.1rem;
    text-align: right;
    color: #9aa0a8;
    font-size: 0.55rem;
    font-variant-numeric: tabular-nums;
  }
}

.stat-tip {
  margin: 0.75rem 0 0.5rem;
  padding-top: 0.6rem;
  border-top: 1px solid #f4f5f7;
  text-align: center;
  color: #9aa0a8;
  font-size: 0.58rem;

  // 只读提示：图标与文案垂直居中，不占按钮位
  &--readonly {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.16rem;
    margin-bottom: 0;

    .van-icon {
      font-size: 0.62rem;
    }
  }
}

.stat-actions {
  display: flex;
  gap: 0.4rem;
}

.stat-btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  height: 1.55rem;
  padding: 0;
  border: 1px solid #eceef2;
  border-radius: 0.78rem;
  background: #f7f8fa;
  color: #5b6270;
  font-size: 0.62rem;
  cursor: pointer;
  transition: all 0.15s;

  .van-icon {
    font-size: 0.72rem;
  }

  &:active {
    transform: scale(0.98);
  }

  &.is-active {
    border-color: var(--btn-color);
    background: color-mix(in srgb, var(--btn-color) 10%, #fff);
    color: var(--btn-color);
    font-weight: 600;
  }
}
</style>
