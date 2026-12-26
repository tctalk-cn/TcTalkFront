<template>
  <van-pull-refresh v-model="refreshing" @refresh="onRefresh" class="order-list-page">
    <!-- 搜索 + 状态筛选 -->
    <div class="filter-panel">
      <van-search
          v-model="keywordInput"
          shape="round"
          placeholder="搜索订单号 / 商品名称"
          class="filter-search"
          @search="applyKeyword"
          @clear="applyKeyword"
      />

      <div class="filter-row">
        <div class="status-chips">
          <button
              v-for="chip in statusChips"
              :key="chip.key"
              class="chip"
              :class="{active: statusKey === chip.key}"
              @click="changeStatus(chip.key)"
          >
            {{ chip.label }}
            <em v-if="chip.count > 0">{{ chip.count }}</em>
          </button>
        </div>
        <button class="chip time-chip" :class="{active: timeRange !== 'all'}" @click="showFilter = true">
          <van-icon name="filter-o"/>
          筛选
        </button>
      </div>

      <div v-if="appliedKeyword || timeRange !== 'all'" class="active-filters">
        <span class="active-text">
          已筛选：{{ activeFilterText }}
        </span>
        <span class="reset" @click="resetFilters">清空</span>
      </div>
    </div>

    <!-- 订单列表：van-list 常驻，骨架作为其内部占位，避免 list 被 v-if/v-else 卸载重挂载导致重复请求与加载态残留 -->
    <van-list
        v-model:loading="loading"
        :finished="finished"
        :finished-text="orderList.length ? '没有更多订单了' : ''"
        @load="loadOrderData('load')"
    >
      <!-- 首屏骨架 -->
      <div v-if="firstLoading" class="skeleton-list">
        <div v-for="i in 3" :key="i" class="skeleton-card">
          <div class="skeleton-line w50"></div>
          <div class="skeleton-main">
            <div class="skeleton-thumb"></div>
            <div class="skeleton-body">
              <div class="skeleton-line w80"></div>
              <div class="skeleton-line w40"></div>
            </div>
          </div>
          <div class="skeleton-line w30 right"></div>
        </div>
      </div>

      <OrderItem
          v-for="order in orderList"
          :key="order.id"
          :order="order"
          :show-detail="true"
          :show-refund="true"
          :show-after-sale="true"
          @pay="handlePay(order)"
          @comment="handleComment(order)"
          @detail="handleDetail(order)"
          @refund="handleRefund(order)"
          @aftersale="handleAfterSale(order)"
          @cancel="handleCancel(order)"
          @expired="handleExpired(order)"
      />

      <van-empty
          v-if="!loading && orderList.length === 0"
          :description="hasFilter ? '没有符合筛选条件的订单' : '暂无订单'"
      >
        <van-button
            v-if="hasFilter"
            round
            size="small"
            class="empty-btn"
            @click="resetFilters"
        >清空筛选条件
        </van-button>
        <van-button
            v-else
            round
            type="primary"
            size="small"
            color="#ee5b3f"
            class="empty-btn"
            @click="router.push('/')"
        >去逛逛
        </van-button>
      </van-empty>
    </van-list>

    <!-- 时间筛选 -->
    <van-popup v-model:show="showFilter" position="bottom" round class="filter-popup">
      <div class="popup-head">
        <span>筛选</span>
        <van-icon name="cross" @click="showFilter = false"/>
      </div>
      <div class="popup-section">
        <div class="popup-title">下单时间</div>
        <div class="range-list">
          <button
              v-for="item in timeRanges"
              :key="item.key"
              class="range-item"
              :class="{active: draftTimeRange === item.key}"
              @click="draftTimeRange = item.key"
          >{{ item.label }}
          </button>
        </div>
      </div>
      <div class="popup-footer">
        <van-button block round plain class="btn-reset" @click="resetFilters">重置</van-button>
        <van-button block round color="#ee5b3f" @click="confirmFilter">确定</van-button>
      </div>
    </van-popup>

    <!-- 申请退款弹窗 -->
    <RefundApplyPopup
        v-model:show="refundPopupVisible"
        :order="refundOrder"
        :submit-loading="refundLoading"
        @submit="handleRefundSubmit"
    />
  </van-pull-refresh>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {useOrderStore} from "@/stores/order_store.ts";
import {OrderDTO} from "@/models/order.ts";
import {showConfirmDialog, showToast} from "vant";
import OrderItem from "@/views/order/components/OrderItem.vue";
import RefundApplyPopup from "@/views/order/components/RefundApplyPopup.vue";
import {markAppealed} from "@/utils/reward_appeal.ts";

const router = useRouter();
const {loadOrders, applyRefund, closeOrderBy, loadOrderStatusSummary} = useOrderStore();

const PAGE_SIZE = 10;
const DAY = 24 * 60 * 60 * 1000;

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const firstLoading = ref(true);

const keywordInput = ref("");
const appliedKeyword = ref("");

type StatusKey = "all" | "waitPay" | "paid" | "closed";
const statusKey = ref<StatusKey>("all");

type TimeRangeKey = "all" | "7d" | "30d" | "90d";
const timeRange = ref<TimeRangeKey>("all");
const draftTimeRange = ref<TimeRangeKey>("all");
const showFilter = ref(false);

const timeRanges: { key: TimeRangeKey; label: string }[] = [
  {key: "all", label: "全部时间"},
  {key: "7d", label: "近 7 天"},
  {key: "30d", label: "近 30 天"},
  {key: "90d", label: "近 90 天"},
];

const summary = ref({waitPayCount: 0, paidCount: 0, closedCount: 0, totalCount: 0});

const orderList = ref<OrderDTO[]>([]);
const searchParam = {beginOrderId: "0"};

// ================== 筛选条件 ===================
const STATUS_QUERY: Record<StatusKey, number[]> = {
  all: [],
  waitPay: [0, 1, 2],
  paid: [3, 8],
  closed: [5, 6, 7],
};

const statusChips = computed(() => [
  {key: "all" as StatusKey, label: "全部", count: summary.value.totalCount},
  {key: "waitPay" as StatusKey, label: "待支付", count: summary.value.waitPayCount},
  {key: "paid" as StatusKey, label: "已完成", count: summary.value.paidCount},
  {key: "closed" as StatusKey, label: "已关闭", count: summary.value.closedCount},
]);

const timeRangeLabel = computed(() => {
  const hit = timeRanges.find(item => item.key === timeRange.value);
  return hit && hit.key !== "all" ? hit.label : "筛选";
});

const hasFilter = computed(() => !!appliedKeyword.value || timeRange.value !== "all" || statusKey.value !== "all");

const activeFilterText = computed(() => {
  const parts: string[] = [];
  if (statusKey.value !== "all") {
    parts.push(statusChips.value.find(c => c.key === statusKey.value)?.label || "");
  }
  if (appliedKeyword.value) {
    parts.push(`「${appliedKeyword.value}」`);
  }
  if (timeRange.value !== "all") {
    parts.push(timeRangeLabel.value);
  }
  return parts.filter(Boolean).join(" · ");
});

const buildTimeParams = () => {
  if (timeRange.value === "all") {
    return {};
  }
  const days = timeRange.value === "7d" ? 7 : timeRange.value === "30d" ? 30 : 90;
  return {startTime: Date.now() - days * DAY};
};

// ================== 数据加载 ===================
const refreshSummary = async () => {
  try {
    const res = await loadOrderStatusSummary();
    if (res?.code && String(res.code) === "200" && res.data) {
      summary.value = {
        waitPayCount: Number(res.data.waitPayCount || 0),
        paidCount: Number(res.data.paidCount || 0),
        closedCount: Number(res.data.closedCount || 0),
        totalCount: Number(res.data.totalCount || 0),
      };
    }
  } catch (e) {
    // 统计失败不影响列表
  }
};

const loadOrderData = async (type: "refresh" | "load" = "refresh") => {
  // 列表为空时兜底按首屏刷新，避免自动首屏 @load 误走 concat 分支
  if (type === "load" && orderList.value.length === 0) {
    type = "refresh";
  }
  if (type === "refresh") {
    searchParam.beginOrderId = "0";
    finished.value = false;
  }

  loading.value = true;
  try {
    const res = await loadOrders(
        searchParam.beginOrderId,
        PAGE_SIZE,
        STATUS_QUERY[statusKey.value],
        {keyword: appliedKeyword.value || undefined, ...buildTimeParams()}
    );

    // 兼容后端 code 为数字或字符串两种序列化形态
    if (!res?.code || String(res.code) !== "200") {
      showToast(res?.message || "获取订单列表失败");
      finished.value = true;
      return;
    }

    const data = (res.data || []) as OrderDTO[];
    if (type === "refresh") {
      orderList.value = data;
    } else {
      orderList.value = orderList.value.concat(data);
    }

    if (!data.length) {
      finished.value = true;
    } else {
      searchParam.beginOrderId = data[data.length - 1].id;
      if (data.length < PAGE_SIZE) {
        finished.value = true;
      }
    }
  } catch (e) {
    showToast("获取订单列表失败，请稍后重试");
    finished.value = true;
  } finally {
    loading.value = false;
    refreshing.value = false;
    firstLoading.value = false;
  }
};

/**
 * 首屏列表由 van-list @load 自动触发；这里只先拉取顶部状态统计
 */
onMounted(async () => {
  await refreshSummary();
});

// 下拉刷新
const onRefresh = async () => {
  finished.value = false;
  await Promise.all([refreshSummary(), loadOrderData("refresh")]);
  refreshing.value = false;
};

// ================== 筛选交互 ===================
const applyKeyword = () => {
  appliedKeyword.value = keywordInput.value.trim();
  loadOrderData("refresh");
};

const changeStatus = (key: StatusKey) => {
  if (statusKey.value === key) {
    return;
  }
  statusKey.value = key;
  loadOrderData("refresh");
};

const confirmFilter = () => {
  timeRange.value = draftTimeRange.value;
  showFilter.value = false;
  loadOrderData("refresh");
};

const resetFilters = () => {
  statusKey.value = "all";
  appliedKeyword.value = "";
  keywordInput.value = "";
  timeRange.value = "all";
  draftTimeRange.value = "all";
  showFilter.value = false;
  loadOrderData("refresh");
};

// ================== 订单操作 ===================
const handlePay = (order: OrderDTO) => {
  if (order.orderType === "VIP") {
    router.push({
      path: "/vipOrder/confirm",
      query: {orderId: order.id, orderNo: order.orderNo},
    });
  }
};

const handleComment = (order: OrderDTO) => {
  router.push({
    path: "/orderComment/write",
    query: {orderId: order.id, ownerMemberId: order.memberId},
  });
};

const handleDetail = (order: OrderDTO) => {
  router.push({
    path: "/orderCenter/orderDetail",
    query: {orderId: order.id, orderNo: order.orderNo},
  });
};

/**
 * 主动取消待支付订单：立即释放优惠名额
 */
const handleCancel = async (order: OrderDTO) => {
  try {
    await showConfirmDialog({
      title: "取消订单",
      message: "取消后本单占用的优惠将释放，确定取消吗？",
      confirmButtonText: "确定取消",
      confirmButtonColor: "#ee5b3f",
    });
  } catch (e) {
    return;
  }
  const res = await closeOrderBy(order.id, order.orderNo);
  if (!res?.code || String(res.code) !== "200" || res.data === false) {
    showToast(res?.message || "取消失败，请稍后重试");
    return;
  }
  order.orderStatus = 5;
  order.paymentStatus = 4;
  showToast("订单已取消");
  refreshSummary();
};

/**
 * 待支付订单倒计时结束：本地置为已关闭并同步服务端关单
 */
const handleExpired = async (order: OrderDTO) => {
  try {
    await closeOrderBy(order.id, order.orderNo);
  } catch (e) {
    // 服务端定时任务会兜底关闭，这里忽略异常
  }
  order.orderStatus = 5;
  order.paymentStatus = 4;
  refreshSummary();
};

// ================== 申请退款 ===================
const refundPopupVisible = ref(false);
const refundLoading = ref(false);
const refundOrder = ref<OrderDTO | null>(null);

const handleRefund = (order: OrderDTO) => {
  refundOrder.value = order;
  refundPopupVisible.value = true;
};

const handleRefundSubmit = async (payload: {
  refundReason: string;
  refundRemark?: string;
  reasonCode?: string;
  minorFlag?: number;
  guardianName?: string;
  guardianRelation?: string;
  guardianContact?: string;
  evidenceUrls?: string;
}) => {
  if (!refundOrder.value) {
    return;
  }
  const isReward = refundOrder.value.orderType === "CONTENT_REWARD";
  // 会员单没有商家，退款由平台客服处理，且审核通过后会员权益立即失效
  const isVip = ['VIP', 'MEMBERSHIP_OPEN', 'MEMBERSHIP_RENEW']
      .includes(String(refundOrder.value.orderType || "").toUpperCase());
  refundLoading.value = true;
  try {
    const res = await applyRefund(refundOrder.value.id, refundOrder.value.orderNo, payload);
    if (!res?.code || String(res.code) !== "200") {
      showToast(res?.message || (isReward ? "申诉提交失败" : "退款申请提交失败"));
      return;
    }
    // 打赏申诉只是提交材料，审核结论以售后详情为准，文案不能承诺"等待商家处理"
    // 会员同样没有商家：平台客服审核通过后订阅立即终止，提示要说清后果
    showToast(isReward
        ? "申诉已提交，平台将在 1-3 个工作日内审核"
        : isVip
            ? "退款申请已提交，平台客服审核通过后会员权益立即失效"
            : "退款申请已提交，平台客服处理中");
    // 打赏申诉：记一笔，单笔不允许重复申诉，同时占用月度额度（规则见 utils/reward_appeal.ts）
    if (isReward) {
      markAppealed(refundOrder.value.orderNo);
    }
    const target = orderList.value.find(item => item.id === refundOrder.value?.id);
    if (target) {
      target.refundStatus = res.data?.refundStatus ?? 1;
    }
    refundPopupVisible.value = false;
    refreshSummary();
  } catch (e: any) {
    showToast(e?.message || "提交失败，请稍后重试");
  } finally {
    refundLoading.value = false;
  }
};

// 查看售后详情
const handleAfterSale = (order: OrderDTO) => {
  const refundStatus = order.refundStatus ?? (order.orderStatus === 7 ? 2 : 0);
  router.push({
    path: "/orderCenter/afterSaleDetail",
    query: {
      orderId: order.id,
      orderNo: order.orderNo,
      orderStatus: String(order.orderStatus),
      refundStatus: String(refundStatus),
    },
  });
};
</script>

<style scoped lang="scss">
.order-list-page {
  min-height: 100%;

  .filter-panel {
    position: sticky;
    top: 0;
    z-index: 20;
    margin: -12px -12px 10px;
    padding: 8px 8px 10px;
    background: #f5f6f8;

    .filter-search {
      padding: 0;
      background: transparent;

      :deep(.van-search__content) {
        background: #fff;
        box-shadow: 0 1px 4px rgba(17, 17, 17, 0.04);
      }
    }

    .filter-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }

    .status-chips {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      overflow-x: auto;
      padding: 0 0 2px;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    .chip {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 5px 12px;
      font-size: 12px;
      line-height: 18px;
      color: #61666d;
      background: #fff;
      border: 1px solid #eef0f3;
      border-radius: 999px;
      transition: all 0.15s ease;

      em {
        font-style: normal;
        font-size: 11px;
        font-weight: 600;
        color: #ee5b3f;
      }

      &.active {
        color: #fff;
        background: #ee5b3f;
        border-color: #ee5b3f;
        box-shadow: 0 4px 10px rgba(238, 91, 63, 0.24);

        em {
          color: #fff;
        }
      }

      &.time-chip {
        flex: none;
        padding: 5px 10px;
        color: #61666d;

        &.active {
          color: #ee5b3f;
          background: rgba(238, 91, 63, 0.08);
          border-color: rgba(238, 91, 63, 0.3);
          box-shadow: none;
        }
      }
    }

    .active-filters {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 8px 4px 0;
      padding: 6px 10px;
      font-size: 11px;
      color: #8a8f99;
      background: rgba(255, 255, 255, 0.9);
      border-radius: 8px;

      .reset {
        color: #ee5b3f;
      }
    }
  }

  .skeleton-list {
    .skeleton-card {
      padding: 16px;
      margin-bottom: 12px;
      background: #fff;
      border-radius: 16px;

      .skeleton-main {
        display: flex;
        gap: 12px;
        margin: 12px 0;
      }

      .skeleton-thumb {
        width: 56px;
        height: 56px;
        border-radius: 10px;
        background: #f2f3f5;
      }

      .skeleton-body {
        flex: 1;
      }
    }

    .skeleton-line {
      height: 12px;
      margin-bottom: 8px;
      border-radius: 6px;
      background: linear-gradient(90deg, #f2f3f5 25%, #e9eaee 37%, #f2f3f5 63%);
      background-size: 400% 100%;
      animation: shimmer 1.4s ease infinite;

      &.w30 {
        width: 30%;
      }

      &.w40 {
        width: 40%;
      }

      &.w50 {
        width: 50%;
      }

      &.w80 {
        width: 80%;
      }

      &.right {
        margin-left: auto;
      }
    }

    @keyframes shimmer {
      0% {
        background-position: 100% 50%;
      }
      100% {
        background-position: 0 50%;
      }
    }
  }

  .empty-btn {
    margin-top: 12px;
    padding: 0 16px;
  }

  .filter-popup {
    .popup-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px;
      font-size: 16px;
      font-weight: 600;
      color: #1a1a1a;
      border-bottom: 1px solid #f2f3f5;
    }

    .popup-section {
      padding: 16px;

      .popup-title {
        margin-bottom: 10px;
        font-size: 13px;
        color: #8a8f99;
      }

      .range-list {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;

        .range-item {
          padding: 10px 0;
          font-size: 13px;
          color: #4e5969;
          background: #f7f8fa;
          border: 1px solid transparent;
          border-radius: 10px;

          &.active {
            color: #ee5b3f;
            background: rgba(238, 91, 63, 0.08);
            border-color: rgba(255, 68, 68, 0.4);
            font-weight: 600;
          }
        }
      }
    }

    .popup-footer {
      display: flex;
      gap: 12px;
      padding: 0 16px calc(16px + env(safe-area-inset-bottom));

      .btn-reset {
        flex: 1;
        color: #61666d;
        border-color: #e5e6eb;
      }
    }
  }
}
</style>
