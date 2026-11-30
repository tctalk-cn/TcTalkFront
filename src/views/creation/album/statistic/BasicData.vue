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

    <!-- 指标卡片 -->
    <section class="stat-section">
      <header class="section-header">
        <span class="section-title">{{ dataTypeFilterSelected === 'traffic' ? '核心指标' : '订阅指标' }}</span>
        <span class="section-sub">{{ currentTimeLabel }}</span>
      </header>

      <div class="stat-grid">
        <div
            v-for="card in statsCards"
            :key="card.label"
            class="stat-card"
            :style="{ '--accent': card.accent }"
        >
          <div class="stat-card-head">
            <span class="stat-label">{{ card.label }}</span>
            <van-icon :name="card.icon" class="stat-icon"/>
          </div>
          <div class="stat-value" :title="card.rawTitle">
            {{ card.value }}<span v-if="card.unit" class="stat-unit">{{ card.unit }}</span>
          </div>
          <div v-if="card.hint" class="stat-hint">{{ card.hint }}</div>
        </div>
      </div>
    </section>

    <!-- 趋势图 -->
    <section class="chart-section">
      <header class="section-header">
        <span class="section-title">趋势变化</span>
        <span class="section-sub">{{ currentTimeLabel }}</span>
      </header>
      <div class="chart-wrap" v-show="!isLoading && hasChartData">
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

use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const route = useRoute();
const {latest7DayPlayStats, yesterdayPlayStats, latest30DayPlayStats, latestOneYearDayPlayStats} = useAlbumStore();

const albumId = route.query.albumId as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;

interface OptionItem {
  label: string;
  value: string;
}

interface StatCard {
  label: string;
  icon: string;
  value: string;
  unit?: string;
  hint?: string;
  rawTitle?: string;
  accent: string;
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

const sum = (list?: number[]): number => (list || []).reduce((total, item) => total + (item || 0), 0);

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
const uniqueUserTotal = computed(() => sum(mediaSummaryData.value.uniqueUsers));

const trafficCards = computed<StatCard[]>(() => {
  const play = playTotal.value;
  return [
    {
      label: "播放量",
      icon: "play-circle-o",
      value: formatCount(play),
      rawTitle: `${play}`,
      accent: "var(--primary)",
    },
    {
      label: "点赞量",
      icon: "like-o",
      value: formatCount(sum(mediaSummaryData.value.praisedCounts)),
      accent: "#f7a072",
    },
    {
      label: "评论量",
      icon: "comment-o",
      value: formatCount(sum(mediaSummaryData.value.commentCounts)),
      accent: "#6c8ffd",
    },
    {
      label: "收藏量",
      icon: "star-o",
      value: formatCount(sum(mediaSummaryData.value.favoritesCounts)),
      accent: "#f6c445",
    },
    {
      label: "分享量",
      icon: "share-o",
      value: formatCount(sum(mediaSummaryData.value.shareCounts)),
      accent: "#52b788",
    },
    {
      label: "完播率",
      icon: "clock-o",
      value: formatRate(sum(mediaSummaryData.value.finishPlayCount), play),
      unit: "%",
      accent: "var(--primary)",
    },
  ];
});

const subscriptionCards = computed<StatCard[]>(() => {
  const unique = uniqueUserTotal.value;
  const play = playTotal.value;
  const incFans = sum(mediaSummaryData.value.incFansCounts);
  const decFans = sum(mediaSummaryData.value.decFansCounts);
  const noInterested = sum(mediaSummaryData.value.noInterestedCounts);

  return [
    {
      label: "吸粉量",
      icon: "friends-o",
      value: formatCount(incFans),
      rawTitle: `${incFans}`,
      accent: "#52b788",
    },
    {
      label: "吸粉率",
      icon: "arrow-up",
      value: formatRate(incFans, unique),
      unit: "%",
      hint: "吸粉量 / 触达用户",
      accent: "#52b788",
    },
    {
      label: "脱粉量",
      icon: "arrow-down",
      value: formatCount(decFans),
      rawTitle: `${decFans}`,
      accent: "#f7a072",
    },
    {
      label: "脱粉率",
      icon: "arrow-down",
      value: formatRate(decFans, unique),
      unit: "%",
      hint: "脱粉量 / 触达用户",
      accent: "#f7a072",
    },
    {
      label: "不感兴趣量",
      icon: "close",
      value: formatCount(noInterested),
      rawTitle: `${noInterested}`,
      accent: "#a0a6b1",
    },
    {
      label: "不感兴趣率",
      icon: "question-o",
      value: formatRate(noInterested, play),
      unit: "%",
      hint: "不感兴趣量 / 播放量",
      accent: "#a0a6b1",
    },
  ];
});

const statsCards = computed<StatCard[]>(() => {
  return dataTypeFilterSelected.value === "traffic" ? trafficCards.value : subscriptionCards.value;
});

const hasChartData = computed(() => {
  return (mediaSummaryData.value.playDate || []).length > 0;
});

const shortenAxisLabel = (value: string): string => {
  if (!value) {
    return "";
  }
  return String(value).replace(/^\d{4}[-/]/, "");
};

const chartOption = computed(() => {
  const primary = "#d23931";
  const orange = "#f5a623";
  const gray = "#9aa0a6";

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
              {offset: 0, color: "rgba(210, 57, 49, 0.22)"},
              {offset: 1, color: "rgba(210, 57, 49, 0.02)"},
            ],
          },
        },
      },
    ];
  } else {
    seriesData = [
      {
        ...baseSeries,
        name: "订阅量",
        data: mediaSummaryData.value.subscriptionCount || [],
        itemStyle: {color: primary},
      },
      {
        ...baseSeries,
        name: "新增订阅",
        data: mediaSummaryData.value.incSubscriptionCount || [],
        itemStyle: {color: orange},
      },
      {
        ...baseSeries,
        name: "取消订阅",
        data: mediaSummaryData.value.decSubscriptionCount || [],
        itemStyle: {color: gray},
      },
    ];
  }

  return {
    color: [primary, orange, gray],
    grid: {left: 6, right: 12, top: 26, bottom: 30, containLabel: true},
    tooltip: {
      trigger: "axis",
      backgroundColor: "rgba(23, 26, 32, 0.92)",
      borderWidth: 0,
      padding: [8, 12],
      textStyle: {color: "#fff", fontSize: 11},
      axisPointer: {
        type: "line",
        lineStyle: {color: "rgba(210, 57, 49, 0.35)", width: 1, type: "dashed"},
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

async function loadData() {
  isLoading.value = true;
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
  gap: 0.8rem;

  .filter-area {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .segmented {
    display: inline-flex;
    align-items: center;
    padding: 0.18rem;
    border-radius: 999px;
    background-color: var(--body-bg, #f2f3f5);

    .seg-item {
      border: 0;
      outline: none;
      background: transparent;
      padding: 0.32rem 0.68rem;
      border-radius: 999px;
      font-size: 0.68rem;
      line-height: 1.1;
      color: var(--text-secondary, #8b909a);
      white-space: nowrap;
      transition: all 0.2s ease;
      cursor: pointer;

      &.active {
        color: var(--primary, #d23931);
        font-weight: 600;
        background-color: var(--module-bg, #fff);
        box-shadow: 0 0.08rem 0.24rem rgba(0, 0, 0, 0.08);
      }
    }
  }

  .stat-section,
  .chart-section {
    background-color: var(--module-bg, #fff);
    border: 1px solid var(--border, #eceef2);
    border-radius: 0.6rem;
    padding: 0.7rem 0.7rem 0.8rem;
  }

  .section-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: 0.5rem;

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
        width: 0.12rem;
        height: 0.62rem;
        border-radius: 0.06rem;
        background-color: var(--primary, #d23931);
      }
    }

    .section-sub {
      font-size: 0.62rem;
      color: var(--text-secondary, #9aa0a6);
    }
  }

  .stat-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.45rem;
  }

  .stat-card {
    position: relative;
    overflow: hidden;
    padding: 0.55rem 0.5rem 0.5rem;
    border-radius: 0.45rem;
    background-color: var(--body-bg, #f6f7f9);
    transition: transform 0.18s ease;

    &::after {
      content: "";
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
      height: 0.06rem;
      background: linear-gradient(90deg, var(--accent), transparent);
      opacity: 0.85;
    }

    .stat-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;

      .stat-label {
        font-size: 0.62rem;
        color: var(--text-secondary, #8b909a);
        letter-spacing: 0.01rem;
      }

      .stat-icon {
        font-size: 0.62rem;
        color: var(--accent);
        opacity: 0.7;
      }
    }

    .stat-value {
      margin-top: 0.28rem;
      font-size: 1.06rem;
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
      margin-top: 0.2rem;
      font-size: 0.52rem;
      line-height: 1.2;
      color: var(--text-secondary, #b0b5bf);
      transform: scale(0.94);
      transform-origin: left top;
    }
  }

  .chart-section {
    .chart-wrap {
      margin-top: 0.2rem;
    }

    .chart {
      width: 100%;
      height: 260px;
    }

    .chart-placeholder,
    .van-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 230px;
    }
  }
}
</style>
