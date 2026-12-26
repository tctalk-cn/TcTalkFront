import http from "@/utils/http.ts";

/**
 * 发票记录（对应后端 com.tc.talkoms.model.OmsInvoice）
 */
export interface InvoiceRecord {
    id?: number | string;
    orderId?: number | string;
    /** 发票抬头 */
    title?: string;
    /** 税号（公司抬头必填） */
    taxNo?: string;
    /** 发票类型：1电子普票 */
    invoiceType?: number;
    /** 接收邮箱 */
    email?: string;
    /** 状态：0待开 1已开 */
    status?: number;
    /** 发票下载地址，已开票时才有 */
    invoiceUrl?: string;
    createTime?: string;
    updateTime?: string;
}

/**
 * 申请开票（电子普票）。
 * 幂等：同一订单重复申请直接返回已有发票（后端一单一票），前端不拦截，以后端为准。
 */
export async function useApplyInvoice(params: {
    orderId: number | string;
    invoiceType?: number;
    title: string;
    taxNo?: string;
    email: string;
}) {
    return await http.post<{
        code: number,
        message: string,
        data: InvoiceRecord
    }>("/oms_api/invoice/apply", {invoiceType: 1, ...params});
}

/**
 * 按订单查询发票（无发票时 data 为 null）。
 * 用于「我的订阅」/订单详情判断"这个订单开过票没"，避免用户重复提交。
 */
export async function useInvoiceByOrder(orderId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: InvoiceRecord | null
    }>("/oms_api/invoice/byOrder", {orderId});
}
