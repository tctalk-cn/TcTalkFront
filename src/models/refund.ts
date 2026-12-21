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

    /**
     * 申请原因分类：MINOR 未成年 / INDUCE 诱导欺诈 / MISTAKE 误操作 / VULGAR 低俗违规 / OTHER 其他
     * 打赏订单必填
     */
    reasonCode?: string;

    /**
     * 是否未成年人（法定代理人）申请：1 是
     */
    minorFlag?: number;

    /**
     * 监护人姓名
     */
    guardianName?: string;

    /**
     * 监护关系：FATHER / MOTHER / GUARDIAN
     */
    guardianRelation?: string;

    /**
     * 监护人联系电话
     */
    guardianContact?: string;

    /**
     * 举证材料，逗号分隔的图片地址
     */
    evidenceUrls?: string;
}

/**
 * 售后轨迹节点
 */
export class AfterSaleAuditLog {
    action: string;
    actionText: string;
    approve?: number;
    refundAmount?: string;
    opinion?: string;
    operator?: string;
    createTime: string;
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

    /**
     * 申请原因分类编码
     */
    refundReasonCode?: string;

    /**
     * 申请原因分类文案
     */
    refundReasonCodeText?: string;

    /**
     * 审核意见 / 驳回理由
     */
    auditRemark?: string;

    /**
     * 审核时间
     */
    auditTime?: string;

    /**
     * 举证材料（逗号分隔）
     */
    evidenceUrls?: string;

    /**
     * 售后轨迹，时间正序
     */
    auditLogs?: AfterSaleAuditLog[];

    /**
     * 售后单号
     */
    afterSaleNo?: string;

    /**
     * 是否打赏订单
     */
    rewardOrder?: boolean;

    /**
     * 订单业务类型（VIP / MEMBERSHIP_OPEN / MEMBERSHIP_RENEW / CONTENT_BUY ...）
     * 会员单退款成功即终止会员权益，售后详情要按这个字段切换解释口径
     */
    orderType?: string;
}
