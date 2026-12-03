<template>
  <van-pull-refresh v-model="refreshing" @refresh="onRefresh" class="order-list-page">
    <van-list
        v-model:loading="loading"
        :finished="finished"
        :finished-text="orderList.length ? '没有更多了' : ''"
        @load="loadOrderData('load')"
    >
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
          @update-status=""
      />
      <van-empty v-if="orderList.length === 0 && !loading" description="暂无订单">
        <van-button round type="primary" size="small" color="#ff4444" class="empty-btn" @click="router.push('/')">
          去逛逛
        </van-button>
      </van-empty>
    </van-list>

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
import {ref} from "vue";
import {useRouter} from "vue-router";
import {useOrderStore} from "@/stores/order_store.ts";
import {OrderDTO} from "@/models/order.ts";
import {showToast} from "vant";
import OrderItem from "@/views/order/components/OrderItem.vue";
import RefundApplyPopup from "@/views/order/components/RefundApplyPopup.vue";

const router = useRouter();
const {loadOrders, applyRefund} = useOrderStore();

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const searchParam = {
  beginOrderId: "0",
  pageSize: 6,
};
const orderList = ref<OrderDTO[]>([]);
// 加载专辑数据
const loadOrderData = async (type = 'refresh') => {
  if (type === 'refresh') {
    searchParam.beginOrderId = "0";
    refreshing.value = false;
    finished.value = false;
  }
  const res = await loadOrders(searchParam.beginOrderId, searchParam.pageSize,null);
  if (!res?.code || res?.code !== "200") {
    showToast(res?.message || "获取订单列表失败");
    return;
  }

  if (!res.data || res.data.length === 0) {
    // 确保没有数据时停止加载
    finished.value = true;
    loading.value = false;
    return;
  }

  if (type === 'refresh') {
    orderList.value = res.data;
  } else {
    orderList.value = orderList.value.concat(res.data);
  }

  searchParam.beginOrderId = res.data[res.data.length - 1].id;
  if (res.data.length < searchParam.pageSize) {
    finished.value = true;
  }
  loading.value = false;
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadOrderData();
}

// 处理支付接口
const handlePay = (order: OrderDTO) => {
  if (order.orderType === 'VIP') {
    // 跳转到订单确认/支付页
    router.push({
      path: "/vipOrder/confirm",
      query: {
        orderId: order.id,
        orderNo: order.orderNo,
      },
    });
  }
}

// 处理评价
const handleComment = (order: OrderDTO) => {
  router.push({
    path: "/orderComment/write",
    query: {
      orderId: order.id,
      ownerMemberId: order.memberId,
    },
  });
};

// 处理明细
const handleDetail = (order: OrderDTO) => {
  // 跳转到订单明细页面
  router.push({
    path: "/orderCenter/orderDetail",
    query: {
      orderId: order.id,
      orderNo: order.orderNo,
    },
  });
}

// ================== 申请退款 ===================
const refundPopupVisible = ref(false);
const refundLoading = ref(false);
const refundOrder = ref<OrderDTO | null>(null);

// 打开申请退款弹窗
const handleRefund = (order: OrderDTO) => {
  refundOrder.value = order;
  refundPopupVisible.value = true;
}

// 提交退款申请
const handleRefundSubmit = async (payload: { refundReason: string; refundRemark?: string }) => {
  if (!refundOrder.value) {
    return;
  }
  refundLoading.value = true;
  try {
    const res = await applyRefund(refundOrder.value.id, refundOrder.value.orderNo, payload);
    if (!res?.code || res.code !== "200") {
      showToast(res?.message || "退款申请提交失败");
      return;
    }
    showToast("退款申请已提交，等待商家处理");
    // 本地更新退款状态，避免整页刷新丢失滚动位置
    const target = orderList.value.find(item => item.id === refundOrder.value?.id);
    if (target) {
      target.refundStatus = res.data?.refundStatus ?? 1;
    }
    refundPopupVisible.value = false;
  } catch (e) {
    showToast("退款申请提交失败，请稍后重试");
  } finally {
    refundLoading.value = false;
  }
}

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
}


</script>
