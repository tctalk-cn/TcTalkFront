/**
 * 客服会话相关数据模型，与 talk-customer 模块返回结构保持一致
 */

export class EnterSessionParams {
    /**
     * 订单ID
     */
    orderId?: string;

    /**
     * 订单号
     */
    orderNo?: string;

    /**
     * 订单类型
     */
    orderType?: string;

    /**
     * 商品名称
     */
    productName?: string;

    /**
     * 商品图片
     */
    productImgUrl?: string;

    /**
     * 入口来源，默认 order_detail
     */
    entrySource?: string;

    /**
     * 会员昵称
     */
    nickname?: string;

    /**
     * 会员头像
     */
    avatar?: string;
}

export class CsAgent {
    id: string;
    agentNo: string;
    agentName: string;
    nickname?: string;
    avatar?: string;
    onlineStatus: number;
    maxSessions: number;
    currentSessions: number;
}

export class CsSession {
    id: string;
    sessionNo: string;
    memberId: string;
    memberNickname?: string;
    memberAvatar?: string;
    orderId?: string;
    orderNo?: string;
    orderType?: string;
    productName?: string;
    productImgUrl?: string;
    /**
     * 0排队中 1接待中 2已结束
     */
    status: number;
    /**
     * 0人工接待 1AI托管
     */
    aiMode?: number;
    /**
     * 0 否 1 是：AI 兜底排队等待坐席跟进（坐席接入后清零）
     */
    handoffPending?: number;
    /**
     * AI 已自动回复轮次
     */
    aiRounds?: number;
    agentId?: string;
    agentName?: string;
    agentAvatar?: string;
    lastMessage?: string;
    lastMessageType?: string;
    lastMessageTime?: string;
    memberUnread?: number;
    agentUnread?: number;
    createTime?: string;
}

export class CsMessage {
    id: string;
    sessionId: string;
    clientMsgId?: string;
    /**
     * MEMBER / AGENT / SYSTEM
     */
    senderType: string;
    senderId?: string;
    senderName?: string;
    senderAvatar?: string;
    /**
     * TEXT / IMAGE / ORDER / ALBUM / REFUND / SYSTEM
     */
    msgType: string;
    content: string;
    extJson?: string;
    readStatus?: number;
    createTime?: string;
    /**
     * 仅前端使用：发送中状态
     */
    sending?: boolean;
    /**
     * 仅前端使用：发送失败
     */
    failed?: boolean;
    /**
     * 仅前端使用：本地兜底提示，不参与服务端消息合并与去重
     */
    local?: boolean;
    /**
     * 仅前端使用：兜底提示附带的常见问题快捷入口
     */
    quickReplies?: string[];
    /**
     * 仅前端使用：AI 流式答复占位气泡，内容随 WS 增量追加，收尾时被正式消息替换
     */
    streaming?: boolean;
}

export class CustomerSessionDetail {
    session: CsSession;
    messages: CsMessage[];
    agent?: CsAgent;
    memberOnline?: boolean;
    websocketUrl?: string;
    /**
     * 人工客服服务时间文案，如「09:30~18:30」
     */
    humanWorkText?: string;
    /**
     * 当前是否处于人工服务时段内
     */
    humanOnline?: boolean;
    /**
     * 排队位次，未计算时为 undefined
     */
    queuePosition?: number;
}

/**
 * C 端 FAQ 条目（数据源复用后台知识库，仅返回已发布生效条目）
 */
export interface FaqItem {
    id: number;
    category?: string;
    question: string;
    answer?: string;
    keywords?: string;
    priority?: number;
    hitCount?: number;
}

/**
 * 会员意见反馈记录
 */
export interface FeedbackItem {
    id: number;
    type?: string;
    content: string;
    contact?: string;
    images?: string;
    sessionId?: number;
    /**
     * 0待处理 1处理中 2已回复 3已关闭
     */
    status: number;
    replyContent?: string;
    replyTime?: string;
    createTime?: string;
}

/**
 * 订单卡片消息扩展信息，msgType=ORDER 时写入 extJson
 */
export interface CsOrderCardExt {
    /**
     * 订单ID
     */
    orderId?: string;

    /**
     * 订单号
     */
    orderNo?: string;

    /**
     * 订单类型，如 vip
     */
    orderType?: string;

    /**
     * 商品名称
     */
    productName?: string;

    /**
     * 商品图片
     */
    productImgUrl?: string;

    /**
     * 实付金额
     */
    payAmount?: string;

    /**
     * 订单状态
     */
    orderStatus?: number;

    /**
     * 退款状态：0未申请 1退款中 2已退款 3退款失败
     */
    refundStatus?: number;
}

/**
 * 评价卡消息扩展信息，msgType=SYSTEM 且 extJson.evalCard=true 时渲染为评价卡
 * （会话关闭时由客服服务写入 cs_message.ext_json）
 */
export interface CsEvalCardExt {
    /**
     * 是否评价卡：前端据此决定渲染卡片还是普通系统文本
     */
    evalCard?: boolean;

    /**
     * 评价类型：MEMBER 会员评价 / QA 质检
     */
    evalType?: string;

    /**
     * 建议标签，逗号分隔（当前卡片只做提示，不直接使用）
     */
    tags?: string;
}

/**
 * 专辑卡片消息扩展信息，msgType=ALBUM 时写入 extJson
 */
export interface CsAlbumCardExt {
    /**
     * 专辑ID
     */
    albumId?: number;

    /**
     * 专辑名称
     */
    albumName?: string;

    /**
     * 是否付费专辑
     */
    paid?: boolean;

    /**
     * 售价，两位小数字符串
     */
    price?: string;

    /**
     * 计价单位：ALBUM 整张 / 其它按单期
     */
    priceUnit?: string;

    /**
     * 付费类型，如 VIP
     */
    feeType?: string;

    /**
     * 可试听集数
     */
    trialEpisodeCount?: number;

    /**
     * 是否已上架
     */
    onSale?: boolean;

    /**
     * 审核状态：0待审核 1通过 2未通过
     */
    auditStatus?: number;

    /**
     * 审核状态文案
     */
    auditText?: string;

    /**
     * 是否被冻结
     */
    frozen?: boolean;

    /**
     * 冻结原因
     */
    frozenReason?: string;

    /**
     * 累计播放量
     */
    viewsCount?: number;

    /**
     * 订阅人数
     */
    subscriptionCount?: number;

    /**
     * 作品数
     */
    worksCount?: number;

    /**
     * 一级分类名称
     */
    categoryName?: string;

    /**
     * 创作者昵称
     */
    creatorNickname?: string;

    /**
     * 创作者会员ID
     */
    creatorMemberId?: number;

    /**
     * 最近更新时间
     */
    updateTime?: string;
}

/**
 * 退款卡片消息扩展信息，msgType=REFUND 时写入 extJson。
 * 政策评估为可自助退款后由客服系统下发，退款申请由会员在卡片上自行点击提交，AI 不代客提交。
 */
export interface CsRefundCardExt {
    /**
     * 订单号，回查订单与提交申请都以它为准
     */
    orderNo?: string;

    /**
     * 订单类型文案（会员/打赏/电子书等）
     */
    orderTypeText?: string;

    /**
     * 商品/作品名，取不到留空
     */
    productName?: string;

    /**
     * 可退金额（元，两位小数字符串）
     */
    refundableAmount?: string;

    /**
     * 政策编码：FAST_REFUND / CONFIRM_REQUIRED，前端据此区分按钮文案
     */
    policyCode?: string;
}
