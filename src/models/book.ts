/**
 * 会员购中心（书籍商城）数据模型。
 *
 * 字段与后端 com.tc.talkoms.dto.BookSpuDTO / BookSkuDTO / BookEntitlementDTO 一一对应；
 * 金额字段后端返回 BigDecimal，序列化后可能是 number 或字符串，统一按「数字或字符串」声明，
 * 展示时一律走 money() 归一。
 */

/** 书籍品类（后端 /product/book/categories 下发，不在前端写死） */
export interface BookCategory {
    code: string;
    name: string;
}

/** 书籍形态：电子书 / 纸质书（后端 BookFormatEnums） */
export type BookFormat = 'EBOOK' | 'PAPER';

/** 一个可售规格：同一本书的电子书与纸质书各有自己的 skuId、价格、库存 */
export interface BookSku {
    skuId: number | string;
    productId?: number | string;
    skuCode?: string;
    skuName?: string;
    bookFormat?: BookFormat;
    bookFormatName?: string;
    price: number | string;
    originPrice: number | string;
    stock?: number;
    coverUrl?: string;
}

/** 书城卡片 / 书籍详情 */
export interface BookSpu {
    /** SPU ID，用于详情路由 */
    productId: number | string;
    /** 书名 */
    productName: string;
    /** 作者或主讲人 */
    author?: string;
    /** 出版方 */
    publisher?: string;
    /** 品类编码：NOVEL/HUMANITY/BUSINESS/CHILDREN/AUDIO */
    category?: string;
    /** 品类中文名 */
    categoryName?: string;
    /** 简介 */
    description?: string;
    /** 默认展示（最低价）规格，列表卡片用 */
    skuId: number | string;
    skuName?: string;
    skuCode?: string;
    /** 封面图，可能为空串（前端按品类渲染统一书封模板） */
    coverUrl?: string;
    /** 会员价（元） */
    price: number | string;
    /** 定价（元） */
    originPrice: number | string;
    /** 可售库存 */
    stock?: number;
    /** 默认规格形态 */
    bookFormat?: BookFormat;
    /** 全部可售形态编码，逗号分隔，如 "EBOOK,PAPER" */
    bookFormats?: string;
    /** 全部可售规格（详情页切换形态用） */
    skus?: BookSku[];
    /** 当前会员是否已购买 */
    purchased?: boolean;
    /** 图文详情画像（仅详情接口返回） */
    profile?: BookProfile | null;
}

/** 我的书架条目（已购权益 + 纸质书发货进度） */
export interface BookEntitlement {
    id: number | string;
    productId: number | string;
    productName: string;
    author?: string;
    coverUrl?: string;
    category?: string;
    skuId: number | string;
    skuName?: string;
    bookFormat?: BookFormat;
    bookFormatName?: string;
    orderId: number | string;
    orderNo: string;
    createTime?: string;
    /** 发货状态：0待发货 1已发货 2已签收；电子书无值 */
    deliveryStatus?: number;
    logisticsCompany?: string;
    logisticsNo?: string;
}

/** 书籍详情画像（详情页图文区；运营未配置时后端返回 null） */
export interface BookProfile {
    /** 图集，第一张为主图 */
    gallery?: string[];
    /** 卖点短语 */
    highlights?: string[];
    /** 长简介（\n 分段） */
    introLong?: string;
    authorIntro?: string;
    /** 目录，一条一行 */
    catalog?: string[];
    isbn?: string;
    /** 页数，有声/电子书为 0 */
    pages?: number;
    binding?: string;
    publishDate?: string;
}

/** 书友评价 */
export interface BookReview {
    id: number | string;
    /** 展示名：真实昵称；匿名或查不到时为"书友XXXX"/"匿名书友" */
    memberLabel: string;
    /** 头像，可能为空（前端用昵称首字生成字母头像） */
    avatarUrl?: string;
    score: number;
    content?: string;
    images?: string[];
    replyContent?: string;
    createTime?: string;
}

/** 评价分页 + 汇总（详情页评价区） */
export interface BookReviewPage {
    total: number;
    avgScore: number | string;
    goodRate: number;
    pageNum: number;
    pageSize: number;
    totalPage: number;
    list: BookReview[];
}

/** 收货地址（talk-user ums_member_receive_address） */
export interface MemberAddress {
    id: number | string;
    name: string;
    phoneNumber: string;
    defaultStatus?: number;
    province?: string;
    city?: string;
    region?: string;
    detailAddress: string;
}
