import {defineStore} from "pinia";
import {CreateVipOrderParams} from "@/models/order.ts";
import {ApplyRefundParams} from "@/models/refund.ts";
import {
    useCreateVipOrder,
    useFindPendingVipOrderDetail,
    useLoadOrders,
    useFindVipOrderDetail,
    useCloseOrderBy,
    useLoadCommentOrders,
    useOrderStatusSummary
} from "@/api/order/order_api.ts";
import {useApplyRefund, useFindRefundDetail} from "@/api/order/refund_api.ts";

export const useOrderStore = defineStore(
    "orderStore",
    {
        state: () => ({
        }),
        getters: {},
        actions: {

            // 创建会员类型订单
            async createVipOrder(params: CreateVipOrderParams) {
                return await useCreateVipOrder(params);
            },

            // 查询订单
            async findPendingVipOrderDetail(orderId: string, orderNo: string) {
                return await useFindPendingVipOrderDetail(orderId, orderNo);
            },

            // 分页查询用户订单
            async loadOrders(beginOrderId: string, pageSize: number, orderStatuses: number[], options?: { keyword?: string; startTime?: number; endTime?: number }) {
                return await useLoadOrders(beginOrderId, pageSize, orderStatuses, options);
            },

            // 订单中心状态数量统计
            async loadOrderStatusSummary() {
                return await useOrderStatusSummary();
            },

            // 分页查询用户订单
            async loadCommentOrders(beginOrderId: string, pageSize: number) {
                return await useLoadCommentOrders(beginOrderId, pageSize);
            },

            // 查询用户订单基础信息
            async findVipOrderDetail(orderId: string, orderNo: string) {
                return await useFindVipOrderDetail(orderId, orderNo);
            },

            // 关闭订单
            async closeOrderBy(orderId: string, orderNo: string) {
                return await useCloseOrderBy(orderId, orderNo);
            },

            // 申请退款
            async applyRefund(orderId: string, orderNo: string, params: ApplyRefundParams) {
                return await useApplyRefund(orderId, orderNo, params);
            },

            // 查询售后详情
            async findRefundDetail(orderNo: string) {
                return await useFindRefundDetail(orderNo);
            },
        },
    }
);