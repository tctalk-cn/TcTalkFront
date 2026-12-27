/**
 * 专辑对象
 */
export interface Album {
    id: string;
    /**
     * 专辑名称
     */
    name: string;
    remark: string;
    /**
     * 企业
     */
    company: string;
    /**
     * 封面地址链接
     */
    coverUrl: string;
    /**
     * 频道ID
     */
    channelId: string;
    channelName: string;
    /**
     * 一级分类ID
     */
    categoryLevel1Id: string;
    /**
     * 一级分类名称
     */
    categoryLevel1Name: string;
    /**
     * 二级分类ID
     */
    categoryLevel2Id: string;
    /**
     * 二级分类名称
     */
    categoryLevel2Name: string;
    /**
     * 三级分类ID
     */
    categoryLevel3Id: string;
    /**
     * 三级分类名称
     */
    categoryLevel3Name: string;
    /**
     * 四级分类ID
     */
    categoryLevel4Id: string;
    /**
     * 四级分类名称
     */
    categoryLevel4Name: string;
    /**
     * 版权
     */
    copyright: string;
    /**
     * 卖点
     */
    sellPoint: string;
    /**
     * 是否付费
     */
    paid: boolean;

    /**
     * 费用类型，枚举：付费、免费、VIP
     */
    feeType: string;
    /**
     * 是否在售
     */
    onSale: boolean;
    /**
     * 会员信息
     */
    creatorMemberId: string;
    /**
     * 用户名
     */
    creatorNickname: string;
    /**
     * 创作团队成员的ID集合
     */
    creatorTeamMemberIds: string;

    /**
     * 评论数
     */
    commentCount: number;

    /**
     * 分享数
     */
    shareCount: number;

    /**
     * 播放量
     */
    viewsCount: number;

    // /**
    //  * 点赞数量
    //  */
    // recommendCount: number;

    /**
     * 订阅数
     */
    subscriptionCount: number;

    /**
     * 专辑总集数（作品数）。album/query 会返回，老数据可能是 0/undefined，
     * 前端只在有值时展示「共 N 集」，不自行猜测。
     */
    worksCount?: number;

    /**
     * 权限,0-无限制；1-仅自己可见；2-仅好友可见；3-仅指定人群可见
     */
    permissions: number;

    /**
     * 审核状态
     */
    auditStatus: number;

    /**
     * 驳回原因（审核未通过时写入，作者端用来提示怎么改）
     */
    frozenReason?: string;

    /**
     * 审核人昵称
     */
    auditor?: string;

    /**
     * 审核时间
     */
    auditTime?: string;

    /**
     * 是否完结
     */
    finished: boolean;

    /**
     * 是否原创
     */
    original: boolean;

    /**
     * 描述，详细描述卖点
     */
    description: string;

    /**
     * 简介字体 key：system / song / hei / kai / yuan / fangsong
     */
    descriptionFont?: string;

    createTime: string;

    updateTime: string;

    /**
     * 专辑推荐中评估为好的统计数
     */
    recommendCount: number;

    /**
     * 专辑推荐中评估为一般的统计数
     */
    averageCount: number;

    /**
     * 专辑推荐中被评估为不好的统计数
     */
    poorCount: number;

    /**
     * 专辑被推荐占比
     */
    recommendPercent: number;

    /**
     * 专辑推荐中评估为一般的占比
     */
    averagePercent: number;

    /**
     * 专辑推荐中被评估为不好的占比
     */
    poorPercent: number;

    /**
     * 是否为最后选择的专辑
     */
    lastSelected: boolean;

    intellectualPromise: boolean;
    /**
     * 属性值列表
     */
    attributeValues: AlbumAlbumAttributeValueCreator[];
}

export class AlbumCreator {
    /**
     * 专辑名称
     */
    name: string;
    /**
     * 企业
     */
    company: string;
    /**
     * 封面地址链接
     */
    coverUrl: string;
    /**
     * 频道ID
     */
    channelId: string;
    /**
     * 一级分类ID
     */
    categoryLevel1Id: string;
    /**
     * 一级分类名称
     */
    categoryLevel1Name: string;
    /**
     * 二级分类ID
     */
    categoryLevel2Id: string;
    /**
     * 二级分类名称
     */
    categoryLevel2Name: string;
    /**
     * 三级分类ID
     */
    categoryLevel3Id: string;
    /**
     * 三级分类名称
     */
    categoryLevel3Name: string;
    /**
     * 四级分类ID
     */
    categoryLevel4Id: string;
    /**
     * 四级分类名称
     */
    categoryLevel4Name: string;
    /**
     * 版权
     */
    copyright: string;
    /**
     * 卖点
     */
    sellPoint: string;
    /**
     *描述
     */
    description: string;
    /**
     * 简介字体 key：system / song / hei / kai / yuan / fangsong
     */
    descriptionFont?: string;
    /**
     * 是否付费
     */
    paid: boolean;
    /**
     * 是否在售
     */
    onSale: boolean;
    /**
     * 费用类型，枚举：付费、免费、VIP
     */
    feeType: string;
    /**
     * 创作团队成员的ID集合
     */
    creatorTeamMemberIds: string;
    /**
     * 是否原创
     */
    original: boolean;
    /**
     * 权限,0-无限制；1-仅自己可见；
     */
    permissions: number;

    /**
     * 是否填了知识产权
     */
    intellectualPromise: boolean;

    /**
     * 声音类型（男声, 女声, 童声, 磁性, 温柔）
     */
    voiceType: string;

    /**
     * 时长类型(短篇, 中篇, 长篇)
     */
    durationType: string;

    /**
     * 更新频率(连载, 完结, 每日更新)
     */
    updateFrequencyType: string;

    /**
     * 内容类型(有声书, 播客, 新闻, 相声)
     */
    contentType: string;

    /**
     * 内容类型-文本
     */
    contentTypeText: string;

    /**
     * 播讲形式：single单人/duet双人/multi多人
     */
    speechType: string;

    /**
     * 播讲形式-文本
     */
    speechTypeText: string;

    /**
     * 是否限免：true=收费专辑参与限时免费活动
     */
    isFreeLimit: boolean;

    /**
     * 属性值列表
     */
    attributeValues: AlbumAlbumAttributeValueCreator[];

    /**
     * 付费价格
     */
    price?: number;

    /**
     * 计价单位：ALBUM-整张；EPISODE-单集
     */
    priceUnit?: string;

    /**
     * 试听方式：NONE/EPISODE/TIME
     */
    trialType?: string;

    /**
     * 前N集免费
     */
    trialEpisodeCount?: number;

    /**
     * 单集试听秒数
     */
    trialSeconds?: number;

    /**
     * 试听引流策略 JSON：NONE / FIRST_N / RANGE / WEEKLY
     */
    trialRule?: string;

    /**
     * 标签ID，逗号分隔；自定义标签没有ID，占空位，与 tagNames 按位置对齐
     */
    tagIds?: string;

    /**
     * 标签名称，逗号分隔，最多6个
     */
    tagNames?: string;
}

export class AlbumAlbumAttributeValueCreator {
    /**
     * 属性ID
     */
    attributeId: string;

    /**
     * 属性名称
     */
    attributeName: string;

    /**
     * 值ID
     */
    attributeValueId: string;

    /**
     * 值名称
     */
    attributeValueName: string;

    /**
     * 值顺序
     */
    attributeValueOrder: number;
}

/**
 * 专辑对象
 */
export interface Album {
    id: string;
    /**
     * 专辑名称
     */
    name: string;
    remark: string;
    /**
     * 企业
     */
    company: string;
    /**
     * 封面地址链接
     */
    coverUrl: string;
    /**
     * 频道ID
     */
    channelId: string;
    channelName: string;
    /**
     * 一级分类ID
     */
    categoryLevel1Id: string;
    /**
     * 一级分类名称
     */
    categoryLevel1Name: string;
    /**
     * 二级分类ID
     */
    categoryLevel2Id: string;
    /**
     * 二级分类名称
     */
    categoryLevel2Name: string;
    /**
     * 三级分类ID
     */
    categoryLevel3Id: string;
    /**
     * 三级分类名称
     */
    categoryLevel3Name: string;
    /**
     * 四级分类ID
     */
    categoryLevel4Id: string;
    /**
     * 四级分类名称
     */
    categoryLevel4Name: string;
    /**
     * 版权
     */
    copyright: string;
    /**
     * 卖点
     */
    sellPoint: string;
    /**
     * 是否付费
     */
    paid: boolean;

    /**
     * 费用类型，枚举：付费、免费、VIP
     */
    feeType: string;
    /**
     * 是否在售
     */
    onSale: boolean;
    /**
     * 会员信息
     */
    creatorMemberId: string;
    /**
     * 用户名
     */
    creatorNickname: string;
    /**
     * 创作团队成员的ID集合
     */
    creatorTeamMemberIds: string;

    /**
     * 评论数
     */
    commentCount: number;

    /**
     * 分享数
     */
    shareCount: number;

    /**
     * 播放量
     */
    viewsCount: number;

    // /**
    //  * 点赞数量
    //  */
    // recommendCount: number;

    /**
     * 订阅数
     */
    subscriptionCount: number;

    /**
     * 权限,0-无限制；1-仅自己可见；2-仅好友可见；3-仅指定人群可见
     */
    permissions: number;

    /**
     * 审核状态
     */
    auditStatus: number;

    /**
     * 驳回原因（审核未通过时写入，作者端用来提示怎么改）
     */
    frozenReason?: string;

    /**
     * 审核人昵称
     */
    auditor?: string;

    /**
     * 审核时间
     */
    auditTime?: string;

    /**
     * 是否完结
     */
    finished: boolean;

    /**
     * 是否原创
     */
    original: boolean;

    /**
     * 描述，详细描述卖点
     */
    description: string;

    /**
     * 简介字体 key：system / song / hei / kai / yuan / fangsong
     */
    descriptionFont?: string;

    createTime: string;

    updateTime: string;

    /**
     * 专辑推荐中评估为好的统计数
     */
    recommendCount: number;

    /**
     * 专辑推荐中评估为一般的统计数
     */
    averageCount: number;

    /**
     * 专辑推荐中被评估为不好的统计数
     */
    poorCount: number;

    /**
     * 专辑被推荐占比
     */
    recommendPercent: number;

    /**
     * 专辑推荐中评估为一般的占比
     */
    averagePercent: number;

    /**
     * 专辑推荐中被评估为不好的占比
     */
    poorPercent: number;

    /**
     * 是否为最后选择的专辑
     */
    lastSelected: boolean;

    intellectualPromise: boolean;

    /**
     * 声音类型（男声, 女声, 童声, 磁性, 温柔）
     */
    voiceType: string;

    /**
     * 声音类型-文本（男声, 女声, 童声, 磁性, 温柔）
     */
    voiceTypeText: string;

    /**
     * 时长类型(短篇, 中篇, 长篇)
     */
    durationType: string;

    /**
     * 时长类型-文本(短篇, 中篇, 长篇)
     */
    durationTypeText: string;

    /**
     * 更新频率(连载, 完结, 每日更新)
     */
    updateFrequencyType: string;

    /**
     * 文本信息
     */
    updateFrequencyTypeText:string;
    /**
     * 内容类型(有声书, 播客, 新闻, 相声)
     */
    contentType: string;

    /**
     * 内容类型-文本
     */
    contentTypeText: string;

    /**
     * 播讲形式：single单人/duet双人/multi多人
     */
    speechType: string;

    /**
     * 播讲形式-文本
     */
    speechTypeText: string;

    /**
     * 是否限免：true=收费专辑参与限时免费活动
     */
    isFreeLimit: boolean;

    /**
     * 属性值列表
     */
    attributeValues: AlbumAlbumAttributeValueCreator[];

    /**
     * 付费价格
     */
    price?: number;

    /**
     * 计价单位：ALBUM-整张；EPISODE-单集
     */
    priceUnit?: string;

    /**
     * 试听方式：NONE/EPISODE/TIME
     */
    trialType?: string;

    /**
     * 前N集免费
     */
    trialEpisodeCount?: number;

    /**
     * 单集试听秒数
     */
    trialSeconds?: number;

    /**
     * 试听引流策略 JSON：NONE / FIRST_N / RANGE / WEEKLY
     */
    trialRule?: string;

    /**
     * 标签ID，逗号分隔；自定义标签没有ID，占空位，与 tagNames 按位置对齐
     */
    tagIds?: string;

    /**
     * 标签名称，逗号分隔，最多6个
     */
    tagNames?: string;
}

export class AlbumForRecallResp {
    /**
     * 专辑ID
     */
    albumId: string;
    /**
     * 专辑名称
     */
    albumTitle: string;

    /**
     * 专辑描述
     */
    albumDesc: string;
    /**
     * 企业
     */
    company: string;
    /**
     * 封面地址链接
     */
    coverUrl: string;
    /**
     * 一级分类名称
     */
    categoryLevel1Name: string;
    /**
     * 是否付费
     */
    paid: boolean;
    /**
     * 是否在售
     */
    onSale: boolean;
    /**
     * 费用类型，枚举：付费、免费、VIP
     */
    feeType: string;
    /**
     * 创作团队成员的ID集合
     */
    creatorTeamMemberIds: string;
    /**
     * 是否原创
     */
    original: boolean;
    /**
     * 浏览数
     */
    viewsCount: string;
    /**
     * 订阅数
     */
    subscriptionCount: string;

    /**
     * 字幕数
     */
    barrageCount: string;

    /**
     * 喜欢数
     */
    likeCount: string;

    /**
     * 评论数
     */
    commentCount: string;

    /**
     * 发布时间
     */
    publishTime: string;
    /**
     * 作品创建人
     */
    creatorMemberId: string;
    /**
     * 创建人昵称
     */
    creatorNickname: string;
    /**
     * 声音类型（男声, 女声, 童声, 磁性, 温柔）
     */
    voiceTypes: string;
    /**
     * 时长类型(短篇, 中篇, 长篇)
     */
    durationType: string;
    /**
     * 更新频率(连载, 完结, 每日更新)
     */
    updateFrequencyType: string;

    /**
     * 专辑地区（创作者所在城市，如「杭州」）。
     * 只有首页「同城热门」这一路召回会带值，其它召回为 undefined。
     */
    regionName?: string;

    /**
     * 是否付费推广（作者买了曝光）。后端在 recall 投放位里置为 true，
     * 前端据此显示「推广」标识，与运营推荐位（isRecommend）区分。
     */
    promoted?: boolean;

    /**
     * 推广有效权重（0~100，已含时间/预算衰减），仅调试与运营对账用，不参与前端排序。
     */
    promotionWeight?: number;

    /** 专辑总集数（作品数），卡片展示「共 N 集」；后端未透出时为 undefined */
    worksCount?: number;

    /** 好评率（后端口径 0~100，兼容历史 0~1 小数），卡片展示「好评 xx%」；后端未透出时为 undefined */
    recommendPercent?: number;

    /** 是否完结（true=已完结，false/空=连载中）；后端未透出时为 undefined，卡片不展示完结角标 */
    finished?: boolean;

    /**
     * 付费推广投放记录 ID（crms_promotion_record.id）。
     * 只有付费投放位上的专辑有值，是推广结算与转化归因的唯一凭据。
     */
    promoId?: string;

    /**
     * 付费钩子类型：FREE_FIRST_N / TRIAL_SECONDS / VIP / NONE。
     * 后端下发，前端只透传上报，不自行推导。
     */
    hookType?: string;

    /** 专辑价格（分）。埋点与商业指标统一用分，避免元/分混用 */
    priceCents?: number;

    /** 这条结果命中的召回场景（home_personal/home_city/search 等），埋点直接透传 */
    scene?: string;

    /** 该结果在本次列表中的位置，从 1 开始 */
    position?: number;

    /** 排序时的预估点击率，仅调试与效果核对用，不参与前端展示 */
    pctr?: number;

    /** 排序时的预估付费转化率，仅调试与效果核对用，不参与前端展示 */
    pcvr?: number;

}





