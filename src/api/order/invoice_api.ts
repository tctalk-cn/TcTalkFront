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
    /** 价税合计（元） */
    amountTotal?: number | string;
    /** 不含税金额（元） */
    amountExclTax?: number | string;
    /** 税额（元） */
    taxAmount?: number | string;
    /** 税率（小数比率，0.06 表示 6%） */
    taxRate?: number | string;
    createTime?: string;
    updateTime?: string;
}

/**
 * 申请/保存开票（电子普票）。
 * 幂等：同一订单已存在待开记录时后端更新抬头/税号/邮箱，已开记录只读；不会开出第二张票。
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
 * 按订单重发发票邮件（待开发受理通知，已开发已开具邮件；不改变开票状态）。
 */
export async function useResendInvoice(orderId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean
    }>("/oms_api/invoice/resend", {}, {params: {orderId}});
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
