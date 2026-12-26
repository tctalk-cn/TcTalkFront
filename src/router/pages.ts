export const Pages = {
    index: 'index',
    dashboard: 'dashboard',
    home: 'home',
    hot: 'hot',
    live: 'live',
    forget: 'forget',
    recommend: 'recommend',
    search: 'search',
    hotSearch: 'hotSearch',
    hotspotSearch: 'hotspotSearch',
    childSearch: 'childSearch',
    audioBook: 'audioBook',
    historySearch: 'historySearch',
    discover: 'discover',
    subscriber: 'subscriber',
    quickUpload: 'quickUpload',
    quickCompose: 'quickCompose',
    aiStudio: 'aiStudio',
    voiceCreate: 'voiceCreate',
    audioDetail: 'audioDetail',
    login: 'login',
    // 第三方登录（微信/支付宝）授权回调落地页
    oauthCallback: 'oauthCallback',
    // 第三方首次登录：先验证邮箱再建号（首注必须邮箱验证）
    oauthBind: 'oauthBind',

    profile: 'profile',
    member: 'member',
    homeMember: 'homeMember',
    memberInfo: 'memberInfo',
    // 设置（清理临时缓存 / 版本号 / 账号与安全入口）
    settings: 'settings',
    // 实名认证（上传身份证 -> OCR 回填 -> 提交）
    realName: 'realName',
    myCourses: 'myCourses',
    // 离线缓存（本地 IndexedDB 缓存音频，无网可听）
    offlineCache: 'offlineCache',
    profileInfo: 'profileInfo',
    profileSetUsername: 'profileSetUsername',
    profileSetNickname: 'profileSetNickname',
    profileSetSignature: 'profileSetSignature',
    profileSetPhone: 'profileSetPhone',
    profileSetPassword: 'profileSetPassword',
    // 我的订阅（含历史订阅、自动续费开关、开票与退款入口）
    subscriptions: 'subscriptions',
    // 用户协议 / 隐私政策（docType=user|privacy）
    agreement: 'agreement',
    planCategory: 'planCategory',
    vipPlatinumDetail: 'vipPlatinumDetail',
    courseDetail: 'courseDetail',
    learnOrderConfirm: 'learnOrderConfirm',
    familyDetail: 'familyDetail',
    kidsDetail: 'kidsDetail',
    sVipDetail: 'sVipDetail',
    vipDetail: 'vipDetail',

    creativeCenter: 'creativeCenter',
    myIndex: 'myIndex',
    myAlbum: 'myAlbum',
    myAudio: 'myAudio',
    myVideo: 'myVideo',
    myDynamic: 'myDynamic',
    myFavorites: 'myFavorites',
    myNotes: 'myNotes',
    // 创作中心-一键成片
    myTemplate: 'myTemplate',
    templateApply: 'templateApply',
    templateWorks: 'templateWorks',
    albumCreativeDetail: 'albumCreativeDetail',
    albumCreativeVideoList: 'albumCreativeVideoList',
    albumCreativeCommentList: 'albumCreativeCommentList',
    albumCreativeShowList: "albumCreativeShowList",
    albumDetail: 'albumDetail',
    albumVideoList: 'albumVideoList',
    albumCommentList: 'albumCommentList',
    albumShowList: "albumShowList",
    albumTranscriptList: "albumTranscriptList",
    // 儿童学习
    learnHome: 'learnHome',
    learnCurriculum: 'learnCurriculum',
    learnReport: 'learnReport',
    learnRecords: 'learnRecords',
    learnEntitlements: 'learnEntitlements',
    learnChildForm: 'learnChildForm',
    // 主播主页
    streamerDetail: 'streamerDetail',
    // 游戏中心
    gameCenter: 'gameCenter',
    // 漫画书架（我的-漫画）
    comicStore: 'comicStore',
    comicDetail: 'comicDetail',
    comicReader: 'comicReader',
    comicPurchased: 'comicPurchased',
    myComic: 'myComic',
    comicAuthorEdit: 'comicAuthorEdit',
    albumSimilarRecommendList: 'albumSimilarRecommendList',

    albumVideoListForRecall: 'albumVideoListForRecall',
    albumCommentListForRecall: 'albumCommentListForRecall',
    albumShowListForRecall: "albumShowListForRecall",
    albumSimilarRecommendListForRecall: 'albumSimilarRecommendListForRecall',

    albumStatistic: 'albumStatistic',
    basicData: 'basicData',
    audienceAnalysis: 'audienceAnalysis',

    albumCreate: 'albumCreate',
    albumSetTitle: 'albumSetTitle',
    albumSetRemark: 'albumSetRemark',
    albumSetAttributes: 'albumSetAttributes',

    videoUpload: 'videoUpload',
    videoDescription: 'videoDescription',
    videoSetTitle: 'videoSetTitle',

    soundDetail: 'soundDetail',
    mediaComments: 'mediaComments',

    vipOrderConfirm: 'vipOrderConfirm',
    vipProtocol: 'vipProtocol',
    paymentResult: 'paymentResult',
    orderCenter:'orderCenter',
    allOrders:'allOrders',
    pendingPaymentOrders:'pendingPaymentOrders',
    commentOrders:'commentOrders',
    orderDetail:'orderDetail',
    afterSaleDetail:'afterSaleDetail',
    orderCommentWrite:'orderCommentWrite',

    // 我的-积分商城 / 服务中心 / 稿件管理 / 我的收藏
    pointsMall:'pointsMall',
    // 我的-会员购中心（书城首页 / 书籍详情 / 确认订单 / 我的书架）
    memberMall:'memberMall',
    bookDetail:'bookDetail',
    bookOrderConfirm:'bookOrderConfirm',
    bookShelf:'bookShelf',
    serviceCenter:'serviceCenter',
    manuscripts:'manuscripts',
    favorites:'favorites',
    myVotes:'myVotes',
    messageCenter:'messageCenter',
    messageDetail:'messageDetail',
    // 客服服务评价（从消息中心「评价问卷」进入，参数 sessionId）
    serviceEval:'serviceEval',
    teamInvitations:'teamInvitations',
    welfareCenter:'welfareCenter',
    // 领券中心（平台券墙：新人券/通用券/品类券/活动券，自助领取）
    couponCenter:'couponCenter',
    // 会员中心运营板块：能力加油站 / 同辰公益 / 社区中心
    capabilityStation:'capabilityStation',
    charityCenter:'charityCenter',
    communityCenter:'communityCenter',
    vipCard:'vipCard',
    download:'download',
    // 我的-个性装扮 / 必火推广
    dressUp:'dressUp',
    promotion:'promotion',
    // 首页分类页
    categoryHome:'categoryHome',
    // 频道分类全量页：左侧树 + 右侧题材网格（含三级分类）
    allCategory:'allCategory',
    // 频道题材落地页：宫格/全量页点题材进入，按 channelId+categoryId 展示作品
    categoryChannel:'categoryChannel',
    // 首页热门榜单-完整榜单页
    rankingBoard:'rankingBoard',
    // 我的-历史记录 / 积分 / 权益 / 余额
    readHistory:'readHistory',
    // 我的-稍后再看
    watchLater:'watchLater',
    points:'points',
    benefit:'benefit',
    benefitAlbums:'benefitAlbums',
    balance:'balance',
    // 我的-钱包（余额 + 积分聚合入口，下钻到 /balance、/points）
    wallet:'wallet',
    // 我的-创作收益
    creatorIncome:'creatorIncome',
    // 我的-收款账户（提现打款用的银行卡 / 微信 / 支付宝）
    payoutAccount:'payoutAccount',
    // 创作中心-账号数据明细（作品/获赞/关注/粉丝）
    myWorksList:'myWorksList',
    myLikesDetail:'myLikesDetail',
    myFollowingList:'myFollowingList',
    myFansList:'myFansList',
    // 创作中心-回收站（已删除的作品 / 专辑，7 天内可恢复）
    recycleBin:'recycleBin',
    // 招商入驻-我的入驻申请（未申请表单 / 审核中时间轴 / 已入驻权益卡）
    recruitApply:'recruitApply',
    // 招商入驻-达人专区（入驻创作者列表）
    recruitCreators:'recruitCreators',
}