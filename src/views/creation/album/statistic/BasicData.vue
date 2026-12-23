<template>
  <div class="basic-data-container">
    <!-- 筛选区 -->
    <div class="filter-area">
      <div class="segmented time-segmented">
        <button
            v-for="item in timeOptions"
            :key="item.value"
            type="button"
            class="seg-item"
            :class="{ active: selectedTimeRange === item.value }"
            @click="switchTimeRange(item.value)"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="segmented type-segmented">
        <button
            v-for="item in typeOptions"
            :key="item.value"
            type="button"
            class="seg-item"
            :class="{ active: dataTypeFilterSelected === item.value }"
            @click="switchDataType(item.value)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <!-- 概览条：指标口径随「流量/订阅」切换，避免订阅分析下仍挂着播放指标 -->
    <div class="overview-strip">
      <div class="overview-item">
        <span class="overview-label">统计周期</span>
        <span class="overview-value">{{ currentTimeLabel }}</span>
      </div>
      <div class="overview-divider"></div>
      <template v-if="dataTypeFilterSelected === 'traffic'">
        <div class="overview-item">
          <span class="overview-label">累计播放</span>
          <span class="overview-value">{{ formatCount(playTotal) }}</span>
        </div>
        <div class="overview-divider"></div>
        <div class="overview-item">
          <span class="overview-label">日均播放</span>
          <span class="overview-value">{{ formatCount(avgPlay) }}</span>
        </div>
      </template>
      <template v-else>
        <div class="overview-item">
          <span class="overview-label">累计订阅</span>
          <span class="overview-value">{{ formatCount(subscriptionTotal) }}</span>
        </div>
        <div class="overview-divider"></div>
        <div class="overview-item">
          <span class="overview-label">本期净增</span>
          <span class="overview-value">{{ netSubscriptionText }}</span>
        </div>
      </template>
    </div>

    <!-- 推广效果：仅在有推广记录时渲染；展示投放期引流漏斗与基线增量 -->
    <section v-if="promotionEffect" class="promotion-section">
      <header class="section-header">
        <span class="section-title">推广效果</span>
        <span class="section-sub">{{ promotionEffect.planName }} · {{ promotionEffect.status === 'running' ? '投放中' : '已结束' }}</span>
      </header>
      <div class="promotion-grid">
        <div class="promotion-cell">
          <span class="promotion-cell__value">{{ formatCount(promotionEffect.playCount) }}</span>
          <span class="promotion-cell__label">引流播放</span>
        </div>
        <div class="promotion-cell">
          <span class="promotion-cell__value">{{ formatCount(promotionEffect.uniqueUsers) }}</span>
          <span class="promotion-cell__label">累计触达</span>
        </div>
        <div class="promotion-cell">
          <span class="promotion-cell__value">{{ promotionEffect.finishRate }}%</span>
          <span class="promotion-cell__label">完播率</span>
        </div>
        <div class="promotion-cell">
          <span class="promotion-cell__value">{{ formatCount(promotionEffect.incSubscription) }}</span>
          <span class="promotion-cell__label">新增订阅</span>
        </div>
        <div class="promotion-cell">
          <span class="promotion-cell__value">{{ promotionEffect.subscribeRate }}%</span>
          <span class="promotion-cell__label">订阅转化</span>
        </div>
        <div class="promotion-cell">
          <span class="promotion-cell__value" :class="{'is-down': promotionEffect.subscriptionDelta < 0}">
            {{ promotionEffect.subscriptionDelta >= 0 ? '+' : '' }}{{ promotionEffect.subscriptionDelta }}
          </span>
          <span class="promotion-cell__label">订阅增量</span>
        </div>
      </div>
      <p class="promotion-baseline">
        较推广前等长窗口日均水平：播放 {{ promotionEffect.playDelta >= 0 ? '+' : '' }}{{ promotionEffect.playDelta }}
        · 订阅 {{ promotionEffect.subscriptionDelta >= 0 ? '+' : '' }}{{ promotionEffect.subscriptionDelta }}
      </p>
    </section>

    <!-- 指标卡片 -->
    <section class="stat-section">
      <header class="section-header">
        <span class="section-title">{{ dataTypeFilterSelected === 'traffic' ? '流量概览' : '订阅概览' }}</span>
        <span class="section-sub">{{ currentTimeLabel }} · 共 {{ chartDays }} 天</span>
      </header>

      <!-- 主指标 -->
      <div class="hero-card">
        <div class="hero-icon">
          <van-icon :name="heroCard.icon"/>
        </div>
        <div class="hero-body">
          <span class="hero-label">{{ heroCard.label }}</span>
          <div class="hero-value">
            {{ heroCard.value }}<span v-if="heroCard.unit" class="hero-unit">{{ heroCard.unit }}</span>
          </div>
        </div>
        <div v-if="heroCard.hint" class="hero-hint">{{ heroCard.hint }}</div>
      </div>

      <div class="stat-grid">
        <div
            v-for="card in gridCards"
            :key="card.label"
            class="stat-card"
            :style="{ '--accent': card.accent, '--accent-soft': card.accentSoft }"
        >
          <div class="stat-card-head">
            <span class="stat-dot"></span>
            <span class="stat-label">{{ card.label }}</span>
          </div>
          <div class="stat-value" :title="card.rawTitle">
            {{ card.value }}<span v-if="card.unit" class="stat-unit">{{ card.unit }}</span>
          </div>
          <div v-if="card.hint" class="stat-hint">{{ card.hint }}</div>
        </div>
      </div>
    </section>

    <!-- 互动数据：投票（数据来自 crms_media_vote，作者与用户中心同源） -->
    <section class="stat-section">
      <header class="section-header">
        <span class="section-title">互动数据 · 投票</span>
        <span class="section-sub">每人每天对本集可投 1 票</span>
      </header>

      <div class="overview-strip vote-strip">
        <div class="overview-item">
          <span class="overview-label">累计票数</span>
          <span class="overview-value">{{ formatCount(voteStat.totalCount) }}</span>
        </div>
        <div class="overview-divider"></div>
        <div class="overview-item">
          <span class="overview-label">今日票数</span>
          <span class="overview-value">{{ formatCount(voteStat.todayCount) }}</span>
        </div>
        <div class="overview-divider"></div>
        <div class="overview-item">
          <span class="overview-label">投票人数</span>
          <span class="overview-value">{{ formatCount(voteStat.voterCount) }}</span>
        </div>
      </div>

      <div class="vote-breakdown">
        <div v-for="option in voteStat.options" :key="option.optionKey" class="vote-row">
          <span class="vote-row__label">{{ option.label }}</span>
          <div class="vote-row__bar">
            <i :style="{width: `${Math.min(100, option.ratio || 0)}%`}"></i>
          </div>
          <span class="vote-row__value">{{ formatCount(option.count) }}票</span>
        </div>
      </div>
    </section>

    <!-- 趋势图 -->
    <section class="chart-section">
      <header class="section-header">
        <span class="section-title">趋势变化</span>
        <span class="section-sub">{{ chartSubLabel }}</span>
      </header>
      <!-- 用 v-if 而不是 v-show：v-show 的隐藏容器宽高为 0，ECharts init 会拿不到尺寸
           （Can't get DOM width or height）并画出空白，等有数据再挂载即可 -->
      <div v-if="!isLoading && hasChartData" class="chart-wrap">
        <v-chart :option="chartOption" autoresize class="chart"/>
      </div>
      <div class="chart-placeholder" v-if="isLoading">
        <van-loading size="20px" color="var(--primary)">加载中…</van-loading>
      </div>
      <van-empty v-else-if="!hasChartData" image-size="72" description="该时间段暂无数据"/>
    </section>
  </div>
</template>

<script setup lang="ts">
import {ref, computed, onMounted} from "vue";
import {use} from "echarts/core";
import {LineChart} from "echarts/charts";
import {GridComponent, TooltipComponent, LegendComponent} from "echarts/components";
import {CanvasRenderer} from "echarts/renderers";
import VChart from "vue-echarts";
import {useAlbumStore} from "@/stores/album_store.js";
import {useRoute} from "vue-router";
import {MediaSummary} from "@/models/media_summary.ts";
import {useAlbumVoteStat} from "@/api/creation/vote_api.ts";
import {usePromotionEffect, type PromotionEffectResp} from "@/api/creation/promotion_api.ts";

use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const route = useRoute();
const {latest7DayPlayStats, yesterdayPlayStats, latest30DayPlayStats, latestOneYearDayPlayStats} = useAlbumStore();

const albumId = route.query.albumId as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;

// 互动数据（投票）：与声音详情页、用户中心「我的投票」同源，实时聚合
const voteStat = ref<{
  totalCount: number,
  todayCount: number,
  voterCount: number,
  options: Array<{ optionKey: string, label: string, count: number, ratio: number }>,
}>({totalCount: 0, todayCount: 0, voterCount: 0, options: []})

// 推广效果：与时间/类型筛选无关，单独拉取；无推广记录时为 null，页面不渲染效果卡片
const promotionEffect = ref<PromotionEffectResp | null>(null);

const loadVoteStat = async () => {
  if (!albumId) return
  try {
    const res = await useAlbumVoteStat(albumId)
    if (String(res?.code) === '200' && res.data) {
      voteStat.value = {
        totalCount: res.data.totalCount || 0,
        todayCount: res.data.todayCount || 0,
        voterCount: res.data.voterCount || 0,
        options: res.data.options || [],
      }
    }
  } catch (e) {
    // 投票数据拉取失败不影响播放数据展示
  }
}

interface OptionItem {
  label: string;
  value: string;
}

interface StatCard {
  label: string;
  icon?: string;
  value: string;
  unit?: string;
  hint?: string;
  rawTitle?: string;
  accent: string;
  accentSoft: string;
}

const timeOptions: OptionItem[] = [
  {label: "昨天", value: "yesterday"},
  {label: "近7日", value: "7days"},
  {label: "近30日", value: "30days"},
  {label: "近一年", value: "1year"},
];

const typeOptions: OptionItem[] = [
  {label: "流量分析", value: "traffic"},
  {label: "订阅分析", value: "subscription"},
];

const selectedTimeRange = ref("7days");
const dataTypeFilterSelected = ref("traffic");
const isLoading = ref(false);
const mediaSummaryData = ref({} as MediaSummary);

const sum = (list?: number[]): number => (list || []).reduce((total, item) => total + (Number(item) || 0), 0);

/** 期末值：订阅总数是每日累计快照，取最后一天，不能求和 */
const lastValue = (list?: number[]): number => {
  if (!list || !list.length) return 0;
  return Number(list[list.length - 1]) || 0;
};

const formatCount = (num: number): string => {
  if (!Number.isFinite(num) || num <= 0) {
    return "0";
  }
  if (num >= 100000000) {
    return `${(num / 100000000).toFixed(1).replace(/\.0$/, "")}亿`;
  }
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1).replace(/\.0$/, "")}万`;
  }
  return num.toLocaleString("zh-CN");
};

const formatRate = (part: number, total: number): string => {
  if (!total || total <= 0) {
    return "0.0";
  }
  return ((part / total) * 100).toFixed(1);
};

const currentTimeLabel = computed(() => {
  return timeOptions.find((item) => item.value === selectedTimeRange.value)?.label ?? "";
});

const playTotal = computed(() => sum(mediaSummaryData.value.playCount));
const chartDays = computed(() => (mediaSummaryData.value.playDate || []).length);
const avgPlay = computed(() => (chartDays.value ? Math.round(playTotal.value / chartDays.value) : 0));

const uniqueTotal = computed(() => sum(mediaSummaryData.value.uniqueUsers));
const subscriptionTotal = computed(() => lastValue(mediaSummaryData.value.subscriptionCount));
const incSubscription = computed(() => sum(mediaSummaryData.value.incSubscriptionCount));
const decSubscription = computed(() => sum(mediaSummaryData.value.decSubscriptionCount));
const netSubscription = computed(() => incSubscription.value - decSubscription.value);

/** 本期净增展示：正数补「+」、负数带「-」，概览条与订阅主卡提示共用同一口径 */
const netSubscriptionText = computed(() => {
  const net = netSubscription.value;
  return `${net >= 0 ? "+" : "-"}${formatCount(Math.abs(net))}`;
});

const palette = {
  primary: {accent: "var(--primary)", accentSoft: "rgba(238, 91, 63, 0.10)"},
  orange: {accent: "#f5a623", accentSoft: "rgba(245, 166, 35, 0.10)"},
  blue: {accent: "#5b8def", accentSoft: "rgba(91, 141, 239, 0.10)"},
  green: {accent: "#2fb88a", accentSoft: "rgba(47, 184, 138, 0.10)"},
  purple: {accent: "#8b6fe8", accentSoft: "rgba(139, 111, 232, 0.10)"},
  gray: {accent: "#9aa3af", accentSoft: "rgba(154, 163, 175, 0.10)"},
};

const heroCard = computed<StatCard>(() => {
  if (dataTypeFilterSelected.value === "traffic") {
    const play = playTotal.value;
    return {
      // 口径为所选周期内的播放求和，不是历史总量，故不叫「总播放量」，与趋势图系列名保持一致
      label: "播放量",
      icon: "play-circle-o",
      value: formatCount(play),
      rawTitle: `${play}`,
      hint: `触达 ${formatCount(uniqueTotal.value)} 人`,
      ...palette.primary,
    };
  }
  const total = subscriptionTotal.value;
  return {
    label: "订阅总数",
    icon: "friends-o",
    value: formatCount(total),
    rawTitle: `${total}`,
    hint: `本期净增 ${netSubscriptionText.value}`,
    ...palette.green,
  };
});

const trafficCards = computed<StatCard[]>(() => {
  const play = playTotal.value;
  const finish = sum(mediaSummaryData.value.finishPlayCount);
  return [
    {
      label: "完播率",
      value: formatRate(finish, play),
      unit: "%",
      hint: `完播 ${formatCount(finish)} 次`,
      ...palette.primary,
    },
    {
      label: "点赞量",
      value: formatCount(sum(mediaSummaryData.value.praisedCounts)),
      ...palette.orange,
    },
    {
      label: "评论量",
      value: formatCount(sum(mediaSummaryData.value.commentCounts)),
      ...palette.blue,
    },
    {
      label: "收藏量",
      value: formatCount(sum(mediaSummaryData.value.favoritesCounts)),
      ...palette.purple,
    },
    {
      label: "分享量",
      value: formatCount(sum(mediaSummaryData.value.shareCounts)),
      ...palette.green,
    },
    {
      label: "曝光量",
      value: formatCount(sum(mediaSummaryData.value.exposureCounts)),
      hint: "内容曝光次数",
      ...palette.gray,
    },
  ];
});

const subscriptionCards = computed<StatCard[]>(() => {
  const unique = uniqueTotal.value;
  const incFans = sum(mediaSummaryData.value.incFansCounts);
  const decFans = sum(mediaSummaryData.value.decFansCounts);
  const returning = sum(mediaSummaryData.value.returningListenUsers);
  return [
    {
      label: "新增订阅",
      value: formatCount(incSubscription.value),
      ...palette.green,
    },
    {
      label: "取消订阅",
      value: formatCount(decSubscription.value),
      ...palette.orange,
    },
    {
      label: "净增订阅",
      value: `${netSubscription.value >= 0 ? "+" : "-"}${formatCount(Math.abs(netSubscription.value))}`,
      hint: "新增 − 取消",
      ...palette.primary,
    },
    {
      label: "新增粉丝",
      value: formatCount(incFans),
      ...palette.blue,
    },
    {
      label: "复听用户",
      value: formatCount(returning),
      hint: `触达 ${formatCount(unique)} 人`,
      ...palette.purple,
    },
    {
      label: "脱粉量",
      value: formatCount(decFans),
      ...palette.gray,
    },
  ];
});

const gridCards = computed<StatCard[]>(() => {
  return dataTypeFilterSelected.value === "traffic" ? trafficCards.value : subscriptionCards.value;
});

const hasChartData = computed(() => {
  return (mediaSummaryData.value.playDate || []).length > 0;
});

const chartSubLabel = computed(() => {
  return dataTypeFilterSelected.value === "traffic"
      ? `${currentTimeLabel.value} · 播放 / 完播趋势`
      : `${currentTimeLabel.value} · 订阅趋势`;
});

const shortenAxisLabel = (value: string): string => {
  if (!value) return "";
  return String(value).replace(/^\d{4}[-/]/, "");
};

const chartOption = computed(() => {
  const primary = "#ee5b3f";
  const orange = "#f5a623";
  const gray = "#9aa3af";

  const baseSeries = {
    type: "line",
    smooth: 0.35,
    symbol: "circle",
    symbolSize: 6,
    showSymbol: false,
    lineStyle: {width: 2.4},
  };

  let seriesData: Record<string, any>[] = [];

  if (dataTypeFilterSelected.value === "traffic") {
    seriesData = [
      {
        ...baseSeries,
        name: "播放量",
        data: mediaSummaryData.value.playCount || [],
        itemStyle: {color: primary},
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              {offset: 0, color: "rgba(238, 91, 63, 0.24)"},
              {offset: 1, color: "rgba(238, 91, 63, 0.01)"},
            ],
          },
        },
      },
      {
        ...baseSeries,
        name: "完播量",
        data: mediaSummaryData.value.finishPlayCount || [],
        itemStyle: {color: orange},
        lineStyle: {width: 2, type: "dashed"},
      },
    ];
  } else {
    seriesData = [
      {
        ...baseSeries,
        name: "订阅总数",
        data: mediaSummaryData.value.subscriptionCount || [],
        itemStyle: {color: primary},
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              {offset: 0, color: "rgba(238, 91, 63, 0.20)"},
              {offset: 1, color: "rgba(238, 91, 63, 0.01)"},
            ],
          },
        },
      },
      {
        ...baseSeries,
        name: "新增订阅",
        data: mediaSummaryData.value.incSubscriptionCount || [],
        itemStyle: {color: "#2fb88a"},
      },
      {
        ...baseSeries,
        name: "取消订阅",
        data: mediaSummaryData.value.decSubscriptionCount || [],
        itemStyle: {color: gray},
        lineStyle: {width: 2, type: "dashed"},
      },
    ];
  }

  return {
    color: [primary, orange, gray],
    grid: {left: 4, right: 10, top: 28, bottom: 30, containLabel: true},
    tooltip: {
      trigger: "axis",
      backgroundColor: "rgba(23, 26, 32, 0.92)",
      borderWidth: 0,
      padding: [8, 12],
      textStyle: {color: "#fff", fontSize: 11},
      axisPointer: {
        type: "line",
        lineStyle: {color: "rgba(238, 91, 63, 0.35)", width: 1, type: "dashed"},
      },
    },
    legend: {
      data: seriesData.map((item) => item.name),
      orient: "horizontal",
      bottom: 0,
      icon: "roundRect",
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 14,
      textStyle: {color: "#8b909a", fontSize: 10},
    },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: mediaSummaryData.value.playDate || [],
      axisLine: {show: false},
      axisTick: {show: false},
      axisLabel: {
        color: "#9aa0a6",
        fontSize: 10,
        margin: 10,
        formatter: shortenAxisLabel,
      },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      axisLine: {show: false},
      axisTick: {show: false},
      splitLine: {lineStyle: {color: "rgba(140, 146, 158, 0.14)", type: "dashed"}},
      axisLabel: {
        color: "#9aa0a6",
        fontSize: 10,
        formatter: (value: number) => formatCount(value),
      },
    },
    series: seriesData,
  };
});

async function loadPromotionEffect() {
  if (!albumId) return;
  try {
    const res = await usePromotionEffect(albumId);
    promotionEffect.value = res.code === 200 && res.data ? res.data : null;
  } catch (e) {
    // 旁路数据：拉取失败不影响播放/订阅主数据
    promotionEffect.value = null;
  }
}

async function loadData() {
  isLoading.value = true;
  // 投票、推广效果均为累计口径，与时间/类型筛选无关，单独拉取
  loadVoteStat();
  loadPromotionEffect();
  try {
    if (selectedTimeRange.value === "yesterday") {
      mediaSummaryData.value = await yesterdayPlayStats(albumCreatorMemberId, albumId);
    } else if (selectedTimeRange.value === "7days") {
      mediaSummaryData.value = await latest7DayPlayStats(albumCreatorMemberId, albumId);
    } else if (selectedTimeRange.value === "30days") {
      mediaSummaryData.value = await latest30DayPlayStats(albumCreatorMemberId, albumId);
    } else if (selectedTimeRange.value === "1year") {
      mediaSummaryData.value = await latestOneYearDayPlayStats(albumCreatorMemberId, albumId);
    }
  } catch (e: any) {
    mediaSummaryData.value = {} as MediaSummary;
  } finally {
    isLoading.value = false;
  }
}

const switchTimeRange = (value: string) => {
  if (selectedTimeRange.value === value) {
    return;
  }
  selectedTimeRange.value = value;
  loadData();
};

const switchDataType = (value: string) => {
  dataTypeFilterSelected.value = value;
};

onMounted(() => {
  loadData();
});
</script>

<style scoped lang="scss">
.basic-data-container {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;

  .filter-area {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .segmented {
    display: inline-flex;
    align-items: center;
    padding: 0.16rem;
    border-radius: 999px;
    background-color: var(--body-bg, #f2f3f5);

    .seg-item {
      border: 0;
      outline: none;
      background: transparent;
      padding: 0.34rem 0.62rem;
      border-radius: 999px;
      font-size: 0.66rem;
      line-height: 1.1;
      color: var(--text-secondary, #8b909a);
      white-space: nowrap;
      transition: all 0.2s ease;
      cursor: pointer;

      &.active {
        color: var(--primary, #ee5b3f);
        font-weight: 600;
        background-color: #fff;
        box-shadow: 0 0.08rem 0.2rem rgba(0, 0, 0, 0.08);
      }
    }
  }

  .type-segmented {
    background-color: rgba(238, 91, 63, 0.08);

    .seg-item.active {
      color: #fff;
      background-color: var(--primary, #ee5b3f);
      box-shadow: 0 0.1rem 0.24rem rgba(238, 91, 63, 0.28);
    }
  }

  .overview-strip {
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding: 0.6rem 0.5rem;
    border-radius: 0.6rem;
    background: linear-gradient(135deg, #fff 0%, #fff8f6 100%);
    border: 1px solid rgba(238, 91, 63, 0.08);

    .overview-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.18rem;
      flex: 1;

      .overview-label {
        font-size: 0.56rem;
        color: var(--text-secondary, #9aa0a6);
      }

      .overview-value {
        font-size: 0.86rem;
        font-weight: 700;
        color: var(--text, #1f2329);
        font-variant-numeric: tabular-nums;
      }
    }

    .overview-divider {
      width: 1px;
      height: 1.5rem;
      background-color: rgba(0, 0, 0, 0.06);
    }
  }

  .stat-section,
  .chart-section,
  .promotion-section {
    background-color: #fff;
    border-radius: 0.7rem;
    padding: 0.8rem 0.75rem 0.9rem;
    box-shadow: 0 0.12rem 0.4rem rgba(0, 0, 0, 0.04);
  }

  .section-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: 0.6rem;

    .section-title {
      position: relative;
      padding-left: 0.42rem;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--text, #1f2329);

      &::before {
        content: "";
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 0.14rem;
        height: 0.62rem;
        border-radius: 0.07rem;
        background-color: var(--primary, #ee5b3f);
      }
    }

    .section-sub {
      font-size: 0.58rem;
      color: var(--text-secondary, #9aa0a6);
    }
  }

  .promotion-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.55rem 0.5rem;
  }

  .promotion-cell {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;

    &__value { font-size: 0.82rem; font-weight: 600; color: var(--text, #1f2329); }
    &__label { font-size: 0.56rem; color: var(--text-secondary, #9aa0a6); }
    &__value.is-down { color: var(--text-secondary, #9aa0a6); }
  }

  .promotion-baseline {
    margin: 0.55rem 0 0;
    padding-top: 0.45rem;
    border-top: 1px dashed #ebedf0;
    font-size: 0.56rem;
    color: var(--text-secondary, #9aa0a6);
  }

  .hero-card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.7rem 0.75rem;
    margin-bottom: 0.55rem;
    border-radius: 0.6rem;
    overflow: hidden;
    background: linear-gradient(120deg, #ee5b3f 0%, #f5855f 100%);
    color: #fff;

    &::after {
      content: "";
      position: absolute;
      right: -1.2rem;
      top: -1.2rem;
      width: 5rem;
      height: 5rem;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.1);
    }

    .hero-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 2rem;
      width: 2rem;
      height: 2rem;
      border-radius: 0.55rem;
      background: rgba(255, 255, 255, 0.18);
      font-size: 1rem;
    }

    .hero-body {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      flex: 1;
      min-width: 0;

      .hero-label {
        font-size: 0.62rem;
        opacity: 0.9;
      }

      .hero-value {
        font-size: 1.5rem;
        font-weight: 700;
        line-height: 1.15;
        font-variant-numeric: tabular-nums;

        .hero-unit {
          margin-left: 0.1rem;
          font-size: 0.7rem;
          font-weight: 500;
          opacity: 0.9;
        }
      }
    }

    .hero-hint {
      position: relative;
      z-index: 1;
      align-self: flex-end;
      font-size: 0.56rem;
      opacity: 0.9;
      white-space: nowrap;
    }
  }

  .stat-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
  }

  .stat-card {
    position: relative;
    padding: 0.55rem 0.6rem 0.5rem;
    border-radius: 0.5rem;
    background-color: var(--body-bg, #f7f8fa);
    border: 1px solid rgba(0, 0, 0, 0.02);

    .stat-card-head {
      display: flex;
      align-items: center;
      gap: 0.28rem;

      .stat-dot {
        width: 0.3rem;
        height: 0.3rem;
        border-radius: 50%;
        background-color: var(--accent);
      }

      .stat-label {
        font-size: 0.62rem;
        color: var(--text-secondary, #8b909a);
      }
    }

    .stat-value {
      margin-top: 0.3rem;
      font-size: 1.02rem;
      font-weight: 700;
      line-height: 1.1;
      color: var(--text, #1f2329);
      font-variant-numeric: tabular-nums;
      word-break: break-all;

      .stat-unit {
        margin-left: 0.06rem;
        font-size: 0.56rem;
        font-weight: 500;
        color: var(--text-secondary, #9aa0a6);
      }
    }

    .stat-hint {
      margin-top: 0.22rem;
      font-size: 0.52rem;
      line-height: 1.2;
      color: var(--text-secondary, #a8aeb8);
    }
  }

  .chart-section {
    .chart-wrap {
      margin-top: 0.1rem;
    }

    .chart {
      width: 100%;
      height: 240px;
    }

    .chart-placeholder,
    .van-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 220px;
    }
  }

  /* 互动数据：投票 */
  .vote-strip {
    margin-top: 0.2rem;
  }

  .vote-breakdown {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin-top: 0.55rem;
    padding: 0.6rem 0.7rem;
    border-radius: 0.7rem;
    background: #fff;
    border: 1px solid rgba(31, 35, 41, 0.05);
  }

  .vote-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;

    &__label {
      width: 4.2rem;
      flex-shrink: 0;
      font-size: 0.62rem;
      color: #5a6072;
    }

    &__bar {
      flex: 1;
      height: 0.32rem;
      border-radius: 0.16rem;
      background: #f0f2f5;
      overflow: hidden;

      i {
        display: block;
        height: 100%;
        border-radius: 0.16rem;
        background: linear-gradient(90deg, #ffb066, #ff7a45);
        transition: width 0.3s ease;
      }
    }

    &__value {
      width: 3.2rem;
      text-align: right;
      font-size: 0.62rem;
      color: #5a6072;
    }
  }
}
</style>
