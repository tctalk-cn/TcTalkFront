import http from "@/utils/http.ts";
import {ApplyRefundParams, RefundRecordDTO} from "@/models/refund.ts";

/**
 * 申请退款
 */
export async function useApplyRefund(orderId: string, orderNo: string, params: ApplyRefundParams) {
    return await http.post<{
        code: string,
        message: string,
        data: RefundRecordDTO
    }>("/oms_api/order/applyRefund/" + orderId + "/" + orderNo, params);
}

/**
 * 查询售后详情（最新一条退款记录）
 */
export async function useFindRefundDetail(orderNo: string) {
    return await http.post<{
        code: string,
        message: string,
        data: RefundRecordDTO
    }>("/oms_api/order/findRefundDetail/" + orderNo);
}
