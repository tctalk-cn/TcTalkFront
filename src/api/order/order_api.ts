import http from "@/utils/http.ts";
import {CreateVipOrderParams, OrderDTO,VipOrderDTO} from "@/models/order.ts";


/**
 * 创建VIP订单
 */
export async function useCreateVipOrder(params: CreateVipOrderParams) {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO
    }>("/oms_api/order/createVip/", params);
}

/**
 * 查询订单明细
 */
export async function useFindPendingVipOrderDetail(orderId: string, orderNo: string) {
    return await http.post<{
        code: string,
        message: string,
        data: VipOrderDTO
    }>("/oms_api/order/findPendingVipOrderDetail/" + orderId + "/" + orderNo);
}

/**
 * 订单列表附加筛选条件
 */
export interface OrderQueryOptions {
    /** 关键字：订单号 / 商品名称 */
    keyword?: string;
    /** 下单时间起（时间戳，毫秒） */
    startTime?: number;
    /** 下单时间止（时间戳，毫秒） */
    endTime?: number;
}

/**
 * 查询用户订单
 */
export async function useLoadOrders(beginOrderId: string, pageSize: number, orderStatuses: number[], options: OrderQueryOptions = {}) {
    return await http.get<{
        code: string,
        message: string,
        data: OrderDTO[],
    }>("/oms_api/order/loadOrders", {
        beginOrderId,
        pageSize,
        orderStatuses,
        keyword: options.keyword || undefined,
        startTime: options.startTime,
        endTime: options.endTime,
    });
}

/**
 * 订单中心顶部状态数量
 */
export async function useOrderStatusSummary() {
    return await http.get<{
        code: string,
        message: string,
        data: {
            waitPayCount: number,
            paidCount: number,
            closedCount: number,
            totalCount: number,
        },
    }>("/oms_api/order/statusSummary", {});
}

/**
 * 查询VIP订单信息
 */
export async function useFindVipOrderDetail(orderId: string, orderNo: string) {
    return await http.post<{
        code: string,
        message: string,
        data: VipOrderDTO
    }>("/oms_api/order/findVipOrderDetail/" + orderId + "/" + orderNo);
}

/**
 * 关闭订单信息
 */
export async function useCloseOrderBy(orderId: string, orderNo: string) {
    return await http.post<{
        code: string,
        message: string,
        data: Boolean
    }>("/oms_api/order/closeOrderBy/" + orderId + "/" + orderNo);
}

/**
 * 加载待评论订单
 */
export async function useLoadCommentOrders(beginOrderId: string, pageSize: number) {
    return await http.get<{
        code: string,
        message: string,
        data: OrderDTO[],
    }>("/oms_api/order/loadCommentOrders", {beginOrderId, pageSize});
}

/**
 * 查询（必要时初始化）专辑单张购买的 SKU
 * 价格由后端按专辑收费配置返回，前端不传价
 */
export async function useAlbumSku(albumId: string | number, creatorMemberId: string | number, albumName?: string) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            albumId: string,
            creatorMemberId: string,
            skuId: string,
            productId: string,
            productName: string,
            skuName: string,
            originPrice: number,
            price: number,
            feeType: string,
        }
    }>("/oms_api/order/album/sku", {albumId, creatorMemberId, albumName});
}

/**
 * 创建专辑购买订单
 */
export async function useCreateAlbumOrder(params: { orderType: string, skuId: string, orderSource?: string }) {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO,
    }>("/oms_api/order/create/", params);
}

/**
 * 课程购买：取（必要时初始化）learn bizSku 对应的 OMS SKU（价格以 talk-learn 为准）
 */
export interface LearnSkuResp {
    bizSkuId: number | string;
    productId: number | string;
    skuId: number | string;
    productName: string;
    skuName: string;
    originPrice: number;
    price: number;
    periodDays?: number;
    trialDays?: number;
}

export async function useLearnSku(bizSkuId: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: LearnSkuResp,
    }>("/oms_api/order/learn/sku", {bizSkuId});
}

/**
 * 创建课程购买订单（走会员同一套下单）
 */
export async function useCreateLearnOrder(params: { skuId: string, orderSource?: string }) {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO,
    }>("/oms_api/order/create/", {orderType: 'LEARN', ...params});
}



