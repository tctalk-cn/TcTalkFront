import http from "@/utils/http.ts";
import {CreateVipOrderParams, OrderDTO,VipOrderDTO} from "@/models/order.ts";


/**
 * 余额充值下单：按金额生成一笔 TOPUP 交易订单，供钱包充值走真实支付链路。
 * 金额由服务端校验（0.01~50000 元），前端不传价格/优惠等字段。
 */
export async function useCreateTopupOrder(amount: number, orderSource = 'DIRECT') {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO,
    }>("/oms_api/order/createTopup", {amount, orderSource});
}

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
 * 按业务单号反查订单（余额流水 → 订单详情跳转用）。
 *
 * 余额流水里只有 biz_no：消费/退款是支付流水号（TCP_），充值到账是订单号（TCO_）。
 * 后端两种都认，查不到时 data 为 null，前端不跳转。
 */
export async function useLookupOrderByBizNo(bizNo: string) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            orderId: string | number,
            orderNo: string,
            orderType?: string,
        } | null,
    }>("/oms_api/order/lookupByBizNo", {bizNo});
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

/** 漫画付费话解锁：SKU 信息（价格由创作中心章节配置决定） */
export interface ComicSkuResp {
    chapterId: string;
    bookId: string;
    bookTitle: string;
    chapterNo: number;
    chapterTitle: string;
    productId: string;
    skuId: string;
    productName: string;
    authorMemberId?: string;
    /** 元 */
    price: number;
    /** 分 */
    priceCent: number;
}

/**
 * 取漫画章节解锁的 SKU（必要时由订单域初始化商品）
 */
export async function useComicSku(chapterId: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: ComicSkuResp,
    }>("/oms_api/order/comic/sku", {chapterId});
}

/**
 * 创建漫画付费话订单
 *
 * <p>订单类型用 CONTENT_BUY：漫画属"内容付费"，这样支付成功后的作者/平台分账
 * 与专辑走同一套结算策略，不会出现"卖了却没人分账"。</p>
 */
export async function useCreateComicOrder(params: { skuId: string, orderSource?: string }) {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO,
    }>("/oms_api/order/create/", {orderType: 'CONTENT_BUY', ...params});
}



