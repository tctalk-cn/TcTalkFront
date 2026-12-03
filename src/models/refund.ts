/**
 * 申请退款参数
 */
export class ApplyRefundParams {
    /**
     * 退款原因
     */
    refundReason: string;

    /**
     * 补充说明
     */
    refundRemark?: string;
}

/**
 * 退款/售后记录
 */
export class RefundRecordDTO {
    /**
     * 订单ID
     */
    orderId: string;

    /**
     * 订单号
     */
    orderNo: string;

    /**
     * 产品名称
     */
    productName: string;

    /**
     * 产品图片
     */
    skuImgUrl: string;

    /**
     * 订单状态
     */
    orderStatus: number;

    /**
     * 支付状态
     */
    paymentStatus: number;

    /**
     * 支付方式
     */
    paymentMethod: string;

    /**
     * 实付金额
     */
    amountPaid: string;

    /**
     * 退款单号
     */
    refundNo: string;

    /**
     * 退款金额
     */
    refundAmount: string;

    /**
     * 退款原因
     */
    refundReason: string;

    /**
     * 退款状态：0无退款，1退款中，2已退款，3退款失败
     */
    refundStatus: number;

    /**
     * 退款状态描述
     */
    refundStatusDesc: string;

    /**
     * 退款类型：1用户申请，2系统退款
     */
    refundType: number;

    /**
     * 退款渠道：0内部，1微信，2支付宝
     */
    refundChannel: number;

    /**
     * 退款渠道描述
     */
    refundChannelDesc: string;

    /**
     * 原支付交易号
     */
    originalTradeNo: string;

    /**
     * 退款渠道交易号
     */
    refundChannelTradeNo: string;

    /**
     * 申请时间
     */
    applyTime: string;

    /**
     * 处理时间
     */
    finishTime: string;
}
