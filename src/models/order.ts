export class CreateVipOrderParams {
    /**
     * 作品创建人
     */
    creatorMemberId: string;

    /**
     * 会员付费方案ID
     */
    planId: string;

    /**
     * 使用的券码，可空。
     * 券的归属/门槛/适用范围由服务端在下单时重判，前端只负责把选中的券传过去。
     */
    couponCode?: string;
}


export class OrderDiscountDTO {
    /**
     * 优惠类型：COUPON 优惠券 / PROMOTION 促销活动 / POINTS 积分抵扣 / MEMBER 会员权益 / BUNDLE 组合优惠
     */
    discountType: string;

    /**
     * 优惠类型展示名
     */
    discountTypeName: string;

    /**
     * 券编码 / 活动ID
     */
    discountCode: string;

    /**
     * 优惠金额
     */
    discountAmount: string;

    /**
     * 优惠说明
     */
    description: string;
}

export class OrderDTO {
    /**
     * 订单ID
     */
    id: string;

    /**
     * 唯一订单号
     */
    orderNo: string;

    /**
     * 图片链接
     */
    orderImgUrl: string;

    /**
     * SKU数量
     */
    skuCount: number;

    /**
     * 产品名称
     */
    productName: string;

    /**
     * 产品描述
     */
    productDesc: string;

    /**
     * 用户ID
     */
    memberId: string;

    /**
     * 订单类型：vip, album, reward等
     */
    orderType: string;

    /**
     * 订单总金额
     */
    amountTotal: string;

    /**
     * 优惠金额
     */
    amountDiscount: string;

    /**
     * 实际支付金额
     */
    amountPaid: string;

    /**
     * 优惠券抵扣
     */
    couponAmount: string;

    /**
     * 促销立减（平台补贴/活动折扣）
     */
    promotionAmount: string;

    /**
     * 最终应付金额
     */
    amountPayable: string;

    /**
     * 下单时间
     */
    createTime: string;

    /**
     * 订单参加的优惠明细
     */
    discounts?: OrderDiscountDTO[];

    /**
     * 订单状态：创建、待支付、支付中、支付成功、支付失败、取消
     */
    orderStatus: number;

    /**
     * 未支付订单过期时间（如15分钟）
     */
    expireTime: string;

    /**
     * 更新时间
     */
    updateTime: string;

    /**
     * 支付状态，对齐后端 PaymentStatusEnums：
     * 0 未支付 / 1 支付中 / 2 已支付 / 3 支付失败 / 4 已关闭
     * （是否有退款看 orderStatus=7 或售后单，不能拿本字段当退款状态）
     */
    paymentStatus: number;

    /**
     * 支付方式：wechat, alipay
     */
    paymentMethod: string;

    /**
     * 支付时间
     */
    paymentTime: string;

    /**
     * 币种类型
     */
    currencyType: string;


    /**
     * 版本号
     */
    version: string;

    /**
     * 订单评论状态：0=未评论, 1=已评论（可追评）, 2=追评完成或超时不可评论
     */
    commentStatus: number;

    /**
     * 订单累计评论次数（含追评）
     */
    commentCount: number;

    /**
     * 订单最后一次评论时间
     */
    lastCommentTime: string;

    /**
     * 评论截止时间（支付后或首次评论后计算）
     */
    commentDeadline: string;

    /**
     * 订单允许的最大评论次数（含追评）
     */
    maxCommentCount: number;

    /**
     * 退款是否禁止评论
     */
    refundBlock: boolean;

    /**
     * 退款状态：0无退款，1退款中，2已退款，3退款失败
     */
    refundStatus?: number;

    /**
     * 星数
     */
    userScore: number;
    /**
     * sku
     */
    items: Array<OrderItemDTO>;
}

export class OrderItemDTO {
    /**
     * 关联 oms_product_sku.id
     */
    skuId: string;

    /**
     * 快照SKU编码
     */
    skuCode: string;

    /**
     * 快照商品类型
     */
    productType: string;

    /**
     * 业务表ID，如album.id / vip_plan.id
     */
    bizId: string;

    /**
     * 购买数量
     */
    quantity: number;

    /**
     * 下单价格
     */
    price: string;


    /**
     * sku名称
     */
    skuName: string;

    /**
     * 原价（快照）
     */
    originalPrice: string;

    /**
     * 分摊优惠金额
     */
    discountAmount: string;

    /**
     * 分摊券抵扣金额
     */
    couponAmount: string;

    /**
     * 分摊促销金额
     */
    promotionAmount: string;

    /**
     * SKU 最终支付金额（已分摊）
     */
    payAmount: string;

    skuImgUrl: string;
}

export class MemberBenefit {
    benefitCode: string;
    benefitName: string;
    benefitType: string;
    benefitDesc: string;
}

export class OrderVipExtDTO {
    /**
     * 订单ID
     */
    orderId: string;

    /**
     * 唯一订单号
     */
    orderNo: string;

    /**
     * VIP计划ID
     */
    vipId: string;

    /**
     * 购买时长（月）
     */
    duration: number;

    /**
     * 开始时间
     */
    startTime: string;

    /**
     * 结束时间
     */
    endTime: string;

    /**
     * 优惠标签，用于在类型层级展示，如 双11限时优惠
     */
    promotionLabel: string;

    /**
     * 优惠标签描述，前端可以展示多条促销信息
     */
    promotionLabelDesc: string;

    /**
     * 计费模式：ONCE一次性/RECURRING自动续费/TRIAL试用/INTRO首月优惠
     */
    billingMode: string;

    /**
     * 订阅须知/自动续费说明等 JSON 数组
     */
    noticesJson: string;

    /**
     * 会员权益JSON
     */
    benefits: MemberBenefit[];

    /**
     * 续费价
     */
    renewPrice: string;

    /**
     * 自动续费状态
     */
    autoRenewStatus: boolean;
}

export class VipOrderDTO {
    /**
     * 订单ID
     */
    id: string;

    /**
     * 唯一订单号
     */
    orderNo: string;

    /**
     * 产品名称
     */
    productName: string;

    /**
     * 主单商品图（oms_order.order_img_url：下单时写入的 SPU/SKU 封面快照）
     * 历史订单明细 skuImgUrl 可能是空串，展示时用它兜底
     */
    orderImgUrl?: string;

    /**
     * 产品描述
     */
    productDesc: string;

    /**
     * 用户ID
     */
    memberId: string;

    /**
     * 购买账号展示（脱敏）
     * 如：137****5678
     */
    accountDisplay: string;

    /**
     * 订单类型：vip, album, reward等
     */
    orderType: string;

    /**
     * 订单总金额
     */
    amountTotal: string;

    /**
     * 优惠金额
     */
    amountDiscount: string;

    /**
     * 实际待支付金额（最终价）
     */
    amountPayable: string;

    /**
     * 优惠券抵扣
     */
    couponAmount: string;

    /**
     * 促销立减（平台补贴/活动折扣）
     */
    promotionAmount: string;

    /**
     * 订单参加的优惠明细
     */
    discounts?: OrderDiscountDTO[];

    /**
     * 订单状态：创建、待支付、支付中、支付成功、支付失败、取消
     */
    orderStatus: number;

    /**
     * 下单时间（时间戳）
     */
    createTime: string;

    /**
     * 更新时间
     */
    updateTime: string;

    /**
     * 未支付订单过期时间（如15分钟）
     */
    expireTime: string;

    /**
     * 展示倒计时（精确秒）
     */
    expireSeconds: number;

    /**
     * 支付状态，对齐后端 PaymentStatusEnums：
     * 0 未支付 / 1 支付中 / 2 已支付 / 3 支付失败 / 4 已关闭
     * （是否有退款看 orderStatus=7 或售后单，不能拿本字段当退款状态）
     */
    paymentStatus: number;

    /**
     * 支付方式：wechat, alipay
     */
    paymentMethod: string;

    /**
     * 支付时间
     */
    paymentTime: string;

    /**
     * 支付单号（oms_payment_record.trade_no），客服查账/对账凭据
     */
    paymentTradeNo?: string;

    /**
     * 支付渠道编码：WECHAT / ALIPAY / BANK / BALANCE / BALANCE_WECHAT
     */
    paymentChannel?: string;

    /**
     * 支付渠道中文名（微信支付/支付宝/银行卡/余额支付），由后端下发，前端不再自己维护映射
     */
    paymentChannelName?: string;

    /**
     * 银行卡支付时的具体银行名（如"招商银行"）
     */
    paymentBankName?: string;

    /**
     * 付款卡号尾号脱敏（如"****8866"）
     */
    paymentAccountMask?: string;

    /**
     * 渠道交易号/回执号（渠道账单里能对到同一笔）
     */
    paymentChannelNo?: string;

    /**
     * 币种类型
     */
    currencyType: string;


    /**
     * 版本号
     */
    version: string;

    /**
     * sku
     */
    orderItemDTO: OrderItemDTO;

    /**
     * vip信息
     */
    orderVipExtDTO: OrderVipExtDTO;

    /**
     * 书籍形态：EBOOK 电子书 / PAPER 纸质书；非书籍订单为空
     */
    bookFormat?: string;

    /**
     * 收货人（仅纸质书）
     */
    receiverName?: string;

    /**
     * 收货手机号（仅纸质书）
     */
    receiverPhone?: string;

    /**
     * 收货地址全文（仅纸质书）
     */
    receiverAddress?: string;

    /**
     * 发货状态：0待发货 1已发货 2已签收
     */
    deliveryStatus?: number;

    /**
     * 物流公司
     */
    logisticsCompany?: string;

    /**
     * 运单号
     */
    logisticsNo?: string;
}