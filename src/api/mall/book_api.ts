import http from "@/utils/http.ts";
import type {BookCategory, BookEntitlement, BookReviewPage, BookSpu} from "@/models/book.ts";
import type {OrderDTO} from "@/models/order.ts";

/**
 * 会员购中心（书城）接口。
 *
 * 网关前缀 /oms_api → talk-order；商品只读，下单复用通用 /order/create（orderType=BOOK），
 * 支付沿用 /pay/generateRequestId + /pay/createAndPay，与会员/课程同一条链路。
 */

/** 书城品类（顶部 tab 数据源） */
export async function useBookCategories() {
    return await http.get<{
        code: string,
        message: string,
        data: BookCategory[],
    }>("/oms_api/product/book/categories");
}

/** 书城分页列表；category 为空表示全部品类 */
export async function useBookList(params: {
    category?: string,
    keyword?: string,
    pageNum?: number,
    pageSize?: number,
}) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            pageNum: number,
            pageSize: number,
            totalPage: number,
            total: number,
            list: BookSpu[],
        },
    }>("/oms_api/product/book/list", {
        category: params.category || undefined,
        keyword: params.keyword || undefined,
        pageNum: params.pageNum ?? 1,
        pageSize: params.pageSize ?? 10,
    });
}

/** 书籍详情（含全部可售形态；已登录时带 purchased 已购标记） */
export async function useBookDetail(productId: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: BookSpu,
    }>("/oms_api/product/book/" + productId);
}

/**
 * 创建书籍订单。
 *
 * <p>价格只认后端：前端只传 skuId，金额由 /order/create 按 SKU 重新计算；
 * 纸质书必须带 receiverAddressId，后端会再查一次地址归属，前端传的收货信息不参与落库。</p>
 */
export async function useCreateBookOrder(params: {
    skuId: string,
    receiverAddressId?: string | number,
    orderSource?: string,
}) {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO,
    }>("/oms_api/order/create/", {orderType: 'BOOK', ...params});
}

/** 我的书架：已购书籍权益（电子书可读 / 纸质书发货进度） */export async function useBookEntitlements(params: {
    format?: string,
    pageNum?: number,
    pageSize?: number,
}) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            pageNum: number,
            pageSize: number,
            totalPage: number,
            total: number,
            list: BookEntitlement[],
        },
    }>("/oms_api/product/book/entitlement/list", {
        format: params.format || undefined,
        pageNum: params.pageNum ?? 1,
        pageSize: params.pageSize ?? 20,
    });
}

/**
 * 书友评价分页（详情页评价区）。
 *
 * 只取已审核通过的首评，接口不要求登录：评价是公开内容，未登录也能看。
 */
export async function useBookReviews(params: {
    productId: string | number,
    pageNum?: number,
    pageSize?: number,
}) {
    return await http.get<{
        code: string,
        message: string,
        data: BookReviewPage,
    }>("/oms_api/product/book/" + params.productId + "/reviews", {
        pageNum: params.pageNum ?? 1,
        pageSize: params.pageSize ?? 10,
    });
}
