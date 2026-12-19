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
 * 查询订单最新售后单（不含是否已出退款单）
 * <p>
 * 打赏申诉只生成售后工单（待审核），审核通过后才发起渠道退款，
 * 因此「是否有售后」不能只看退款记录，必须查售后单本身。
 */
export async function useFindLatestAfterSale(orderNo: string) {
    return await http.get<{
        code: string,
        message: string,
        data: any
    }>("/oms_api/afterSale/latest", {orderNo});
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
