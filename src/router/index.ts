import {createRouter, createWebHashHistory} from "vue-router";
import {Pages} from "@/router/pages"
import {useProfileStore} from "@/stores/member_store.ts";
import {clearAuthStorage, isTokenExpired} from "@/utils/auth.ts";

const router = createRouter({
        history: createWebHashHistory(import.meta.env.BASE_URL),
        routes: [
            // 登录注册页
            {
                path: '/login',
                name: Pages.login,
                component: () => import("@/views/login/Login.vue"),
            },
            // 第三方登录（微信/支付宝）回调落地页：此时还没有 token，守卫需放行
            {
                path: '/oauth/callback',
                name: Pages.oauthCallback,
                component: () => import("@/views/oauth/OAuthCallback.vue"),
            },
            // 第三方首次登录：验证邮箱后才建号，同样发生在拿到 token 之前
            {
                path: '/oauth/bind',
                name: Pages.oauthBind,
                component: () => import("@/views/oauth/BindEmail.vue"),
            },
            {
                path: '/sound/audioDetail',
                name: Pages.audioDetail,
                component: () => import("@/views/sound/AudioDetail.vue"),
            },
            // 儿童学习
            {
                path: '/learn',
                name: Pages.learnHome,
                component: () => import("@/views/learn/LearnHome.vue"),
            },
            {
                path: '/learn/curriculum/:id',
                name: Pages.learnCurriculum,
                component: () => import("@/views/learn/CurriculumDetail.vue"),
            },
            {
                // 课程订单确认页（复用会员 OMS 下单+支付链路）
                path: '/learn/order/confirm',
                name: Pages.learnOrderConfirm,
                component: () => import("@/views/learn/LearnOrderConfirm.vue"),
            },
            {
                path: '/learn/report',
                name: Pages.learnReport,
                component: () => import("@/views/learn/WeeklyReport.vue"),
            },
            {
                path: '/learn/records',
                name: Pages.learnRecords,
                component: () => import("@/views/learn/LearningRecords.vue"),
            },
            {
                path: '/learn/entitlements',
                name: Pages.learnEntitlements,
                component: () => import("@/views/learn/Entitlements.vue"),
            },
            {
                path: '/learn/child/:id',
                name: Pages.learnChildForm,
                component: () => import("@/views/learn/ChildForm.vue"),
            },
            // 作品明细
            {
                path: '/sound/soundDetail',
                name: Pages.soundDetail,
                component: () => import("@/views/sound/SoundDetail.vue"),
                children: [
                    {
                        path: 'mediaComments',
                        name: Pages.mediaComments,
                        component: () => import("@/views/sound/comment/CommentList.vue"),
                    }
                ],
            },
            {
                path: '/',
                name: Pages.index,
                component: () => import("@/views/Root.vue"),
                redirect: {name: Pages.home},
                children: [
                    // 主站首页
                    {
                        path: '/home',
                        name: Pages.home,
                        component: () => import("@/views/home/Home.vue"),
                        redirect: {name: Pages.recommend},
                        children: [
                            {
                                path: "recommend",
                                name: Pages.recommend,
                                component: () => import('@/views/recommend/Recommend.vue'),
                            },
                            {
                                path: "hot",
                                name: Pages.hot,
                                component: () => import('@/views/home/Hot.vue'),
                            },
                            {
                                path: "live",
                                name: Pages.live,
                                component: () => import('@/views/home/Live.vue'),
                            },
                            {
                                path: "member",
                                name: Pages.homeMember,
                                component: () => import('@/views/home/Member.vue'),
                            },
                        ]
                    },
                    // 发现页（底部 tabbar 入口）
                    {
                        path: '/discover',
                        name: Pages.discover,
                        component: () => import("@/views/home/Discover.vue"),
                    },
                    // 我的订阅（底部 tabbar 入口）
                    {
                        path: '/subscriber',
                        name: Pages.subscriber,
                        component: () => import("@/views/home/Subscriber.vue"),
                    },
                    // 招商入驻（首页招募 banner 进入；一页承载 未申请/审核中/已入驻/被拒 四态）
                    {
                        path: '/recruit/apply',
                        name: Pages.recruitApply,
                        component: () => import("@/views/recruit/Apply.vue"),
                        meta: {showTabBar: false},
                    },
                    // 招商达人专区（入驻创作者列表，供搜索/推荐页跳转）
                    {
                        path: '/recruit/creators',
                        name: Pages.recruitCreators,
                        component: () => import("@/views/recruit/Creators.vue"),
                        meta: {showTabBar: false},
                    },
                    // 快速上传（首页搜索框右侧「+」进入，支持视频/音频）
                    {
                        path: '/creative/quickUpload',
                        name: Pages.quickUpload,
                        component: () => import("@/views/creation/upload/QuickUpload.vue"),
                        meta: {showTabBar: false},
                    },
                    // 一键成片（多素材混剪 + 转场 + 背景音乐）
                    {
                        path: '/creative/quickCompose',
                        name: Pages.quickCompose,
                        component: () => import("@/views/creation/compose/QuickCompose.vue"),
                        meta: {showTabBar: false},
                    },
                    // AI 创作工作台（本地大模型：封面生成 / 智能剪辑 / 声音画像）
                    {
                        path: '/creative/aiStudio',
                        name: Pages.aiStudio,
                        component: () => import("@/views/creation/ai/AiStudio.vue"),
                        meta: {showTabBar: false},
                    },
                    // 声音创作（我要录音 / 读短文 / 声音小记）
                    {
                        path: '/creative/voiceCreate',
                        name: Pages.voiceCreate,
                        component: () => import("@/views/creation/voice/VoiceCreate.vue"),
                        meta: {showTabBar: false},
                    },
                    // 搜索页（热搜 / 热点 / 儿童 / 有声书 / 历史）
                    {
                        path: '/search',
                        name: Pages.search,
                        component: () => import("@/views/search/Index.vue"),
                        meta: {showTabBar: false},
                        redirect: (to) => ({name: Pages.hotSearch, query: to.query}),
                        children: [
                            {
                                path: 'hotSearch',
                                name: Pages.hotSearch,
                                component: () => import("@/views/search/components/HotSearch.vue"),
                                meta: {menu: Pages.hotSearch},
                            },
                            {
                                path: 'hotspotSearch',
                                name: Pages.hotspotSearch,
                                component: () => import("@/views/search/components/HotSearch.vue"),
                                meta: {menu: Pages.hotspotSearch},
                            },
                            {
                                path: 'childSearch',
                                name: Pages.childSearch,
                                component: () => import("@/views/search/components/HotSearch.vue"),
                                meta: {menu: Pages.childSearch},
                            },
                            {
                                path: 'audioBook',
                                name: Pages.audioBook,
                                component: () => import("@/views/search/components/HotSearch.vue"),
                                meta: {menu: Pages.audioBook},
                            },
                            {
                                path: 'historySearch',
                                name: Pages.historySearch,
                                component: () => import("@/views/search/components/HotSearch.vue"),
                                meta: {menu: Pages.historySearch},
                            },
                        ],
                    },
                    // 会员首页
                    {
                        path: '/member',
                        name: Pages.member,
                        component: () => import("@/views/member/Profile.vue"),
                        children: [
                            {
                                // 个人信息详情页
                                path: 'info',
                                name: Pages.memberInfo,
                                component: () => import("@/views/member/children/Info.vue"),
                            },
                            {
                                // 实名认证（身份证 OCR 识别 + 提交）
                                path: 'realName',
                                name: Pages.realName,
                                component: () => import("@/views/member/children/RealName.vue"),
                            },
                            {
                                // 我的课程
                                path: 'myCourses',
                                name: Pages.myCourses,
                                component: () => import("@/views/member/children/MyCourses.vue"),
                            },
                            {
                                // 离线缓存：查看/管理本地已缓存的音频
                                path: 'offlineCache',
                                name: Pages.offlineCache,
                                component: () => import("@/views/member/children/OfflineCache.vue"),
                            },
                            {
                                // 设置：清理临时缓存 / 版本号 / 账号与安全入口
                                path: 'settings',
                                name: Pages.settings,
                                component: () => import("@/views/member/children/Settings.vue"),
                            },
                            {
                                // 设置用户名称
                                path: 'setUsername',
                                name: Pages.profileSetUsername,
                                component: () => import("@/views/member/children/SetUsername.vue"),
                            },
                            {
                                // 设置昵称
                                path: 'setNickname',
                                name: Pages.profileSetNickname,
                                component: () => import("@/views/member/children/SetNickname.vue"),
                            },
                            {
                                // 设置电话
                                path: 'setPhone',
                                name: Pages.profileSetPhone,
                                component: () => import("@/views/member/children/SetPhone.vue"),
                            },
                            {
                                // 收款账户（提现打款用的银行卡/微信/支付宝）
                                path: 'payoutAccount',
                                name: Pages.payoutAccount,
                                component: () => import("@/views/member/children/PayoutAccount.vue"),
                            },
                            {
                                // 设置电话
                                path: 'setPassword',
                                name: Pages.profileSetPassword,
                                component: () => import("@/views/member/children/SetPassword.vue"),
                            },
                            {
                                // 我的订阅：历史订阅 + 自动续费开关 + 开票/退款入口
                                path: 'subscriptions',
                                name: Pages.subscriptions,
                                component: () => import("@/views/member/children/Subscriptions.vue"),
                            },
                            {
                                // 用户协议 / 隐私政策（docType=user|privacy）
                                path: 'agreement/:docType',
                                name: Pages.agreement,
                                component: () => import("@/views/member/children/Agreement.vue"),
                            },
                        ]
                    },
                    // 创作中心
                    {
                        path: '/creative/center',
                        name: Pages.creativeCenter,
                        component: () => import("@/views/creation/Center.vue"),
                        meta: {
                            keepAlive: true,
                            showTabBar: false
                        },
                        redirect: {name: Pages.myAlbum},
                        children: [
                            {
                                path: 'myAlbum',
                                name: Pages.myAlbum,
                                component: () => import("@/views/creation/album/Index.vue"),
                            },
                            {
                                path: 'myAudio',
                                name: Pages.myAudio,
                                component: () => import("@/views/creation/audio/Index.vue"),
                            },
                            {
                                path: 'myVideo',
                                name: Pages.myVideo,
                                component: () => import("@/views/creation/video/Index.vue"),
                            },
                            {
                                path: 'myDynamic',
                                name: Pages.myDynamic,
                                component: () => import("@/views/creation/dynamic/Index.vue"),
                            },
                            {
                                path: 'myFavorites',
                                name: Pages.myFavorites,
                                component: () => import("@/views/creation/favorites/Index.vue"),
                            },
                            {
                                path: 'myNotes',
                                name: Pages.myNotes,
                                component: () => import("@/views/creation/notes/Index.vue"),
                            },
                            {
                                path: 'myTemplate',
                                name: Pages.myTemplate,
                                component: () => import("@/views/creation/template/Square.vue"),
                            },
                            {
                                path: 'myComic',
                                name: Pages.myComic,
                                component: () => import("@/views/creation/comic/Index.vue"),
                            },
                        ]
                    },
                    // 创作中心-一键成片（填槽与成片记录是全屏页，不挂在中心 tab 下）
                    {
                        path: '/creative/templateApply',
                        name: Pages.templateApply,
                        component: () => import("@/views/creation/template/Apply.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    {
                        path: '/creative/templateWorks',
                        name: Pages.templateWorks,
                        component: () => import("@/views/creation/template/Works.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 创作中心-专辑明细
                    {
                        path: '/creative/albumCreativeDetail',
                        name: Pages.albumCreativeDetail,
                        component: () => import("@/views/creation/album/detail/AlbumDetail.vue"),
                        meta: {
                            showTabBar: false
                        },
                        // 用函数形式重定向，否则 query（albumId / albumCreatorMemberId）会被丢掉
                        redirect: (to) => ({name: Pages.albumCreativeShowList, query: to.query}),
                        children: [
                            {
                                path: 'albumCreativeVideoList',
                                name: Pages.albumCreativeVideoList,
                                component: () => import("@/views/creation/album/detail/children/MediaList.vue"),
                                meta: {menu: Pages.albumCreativeVideoList},
                            },
                            {
                                path: 'albumCreativeCommentList',
                                name: Pages.albumCreativeCommentList,
                                component: () => import("@/views/creation/album/detail/children/CommentList.vue"),
                                meta: {menu: Pages.albumCreativeCommentList},
                            },
                            {
                                path: 'albumCreativeShowList',
                                name: Pages.albumCreativeShowList,
                                component: () => import("@/views/creation/album/detail/children/ShowList.vue"),
                                meta: {menu: Pages.albumCreativeShowList},
                            },
                        ],
                    },
                    // 创作中心-专辑创作
                    {
                        path: '/creative/albumCreate',
                        name: Pages.albumCreate,
                        component: () => import("@/views/creation/album/Create.vue"),
                        meta: {
                            showTabBar: false
                        },
                        children: [
                            {
                                path: 'albumSetTitle',
                                name: Pages.albumSetTitle,
                                component: () => import("@/views/creation/album/children/SetTitle.vue"),
                            },
                            {
                                path: 'albumSetRemark',
                                name: Pages.albumSetRemark,
                                component: () => import("@/views/creation/album/children/SetRemark.vue"),
                            },
                            {
                                path: 'albumSetAttributes',
                                name: Pages.albumSetAttributes,
                                component: () => import("@/views/creation/album/children/SetAttributes.vue"),
                            },
                        ],
                    },
                    // 创作中心-专辑数据分析
                    {
                        path: '/creative/albumStatistic',
                        name: Pages.albumStatistic,
                        component: () => import("@/views/creation/album/Statistic.vue"),
                        redirect: {name: Pages.basicData},
                        children: [
                            {
                                path: 'basicData',
                                name: Pages.basicData,
                                component: () => import("@/views/creation/album/statistic/BasicData.vue"),
                            },
                            {
                                path: 'audienceAnalysis',
                                name: Pages.audienceAnalysis,
                                component: () => import("@/views/creation/album/statistic/AudienceData.vue"),
                            }
                        ],
                    },
                    // 创作中心-视频上传
                    {
                        path: '/creative/videoUpload',
                        name: Pages.videoUpload,
                        component: () => import("@/views/creation/video/upload/Upload.vue"),
                        children: [
                            {
                                path: 'videoDescription',
                                name: Pages.videoDescription,
                                component: () => import("@/views/creation/video/upload/children/VideoDescription.vue"),
                            },
                            {
                                path: 'setTitle',
                                name: Pages.videoSetTitle,
                                component: () => import("@/views/creation/video/upload/children/SetTitle.vue"),
                            },
                        ],
                    },
                    // 作品中心-专辑明细
                    {
                        path: '/album/albumDetail',
                        name: Pages.albumDetail,
                        component: () => import("@/views/album/AlbumDetail.vue"),
                        // 专辑默认落在「节目」：绝大多数专辑是音频，先落视频会看到一屏空态
                        redirect: {name: Pages.albumShowList},
                        children: [
                            {
                                path: 'albumVideoList',
                                name: Pages.albumVideoList,
                                component: () => import("@/views/album/detail/MediaList.vue"),
                                meta: {menu: Pages.albumVideoList},
                            },
                            {
                                path: 'albumCommentList',
                                name: Pages.albumCommentList,
                                component: () => import("@/views/album/detail/CommentList.vue"),
                                meta: {menu: Pages.albumCommentList},
                            },
                            {
                                path: 'albumSimilarRecommendListForRecall',
                                name: Pages.albumSimilarRecommendListForRecall,
                                component: () => import("@/views/album/detail/SimilarRecommendList.vue"),
                                meta: {menu: Pages.albumSimilarRecommendListForRecall},
                            },
                            {
                                path: 'albumShowList',
                                name: Pages.albumShowList,
                                component: () => import("@/views/album/detail/ShowList.vue"),
                                meta: {menu: Pages.albumShowList},
                            },
                            {
                                path: 'albumTranscriptList',
                                name: Pages.albumTranscriptList,
                                component: () => import("@/views/album/detail/TranscriptList.vue"),
                                meta: {menu: Pages.albumTranscriptList},
                            },
                        ],
                    },
                    // 游戏中心
                    {
                        path: '/game/center',
                        name: Pages.gameCenter,
                        component: () => import("@/views/game/GameCenter.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 漫画书架：书架 → 详情 → 阅读器（阅读器要整屏沉浸，不显示 tabbar）
                    {
                        path: '/comic',
                        name: Pages.comicStore,
                        component: () => import("@/views/comic/ComicStore.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    {
                        path: '/comic/detail/:bookId',
                        name: Pages.comicDetail,
                        component: () => import("@/views/comic/ComicDetail.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    {
                        path: '/comic/read/:bookId/:chapterId?',
                        name: Pages.comicReader,
                        component: () => import("@/views/comic/ComicReader.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 我的已购漫画：买过付费话的书
                    {
                        path: '/comic/purchased',
                        name: Pages.comicPurchased,
                        component: () => import("@/views/comic/ComicPurchased.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 作者端：漫画作品编辑（书籍信息 + 分话 + 页图），全屏页不挂 tab
                    {
                        path: '/creation/comic/edit/:bookId',
                        name: Pages.comicAuthorEdit,
                        component: () => import("@/views/creation/comic/Edit.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 主播主页（介绍 / 专辑 / 主播的伙伴）
                    {
                        path: '/streamer/streamerDetail',
                        name: Pages.streamerDetail,
                        component: () => import("@/views/streamer/StreamerDetail.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 我的-积分商城
                    {
                        path: '/shop',
                        name: Pages.pointsMall,
                        component: () => import("@/views/shop/PointsMall.vue"),
                    },
                    // 我的-会员购中心（书城首页）
                    {
                        path: '/msite',
                        name: Pages.memberMall,
                        component: () => import("@/views/mall/MemberMall.vue"),
                    },
                    // 会员购-书籍详情
                    // 详情页底部有常驻购买栏（position: fixed），若同时挂底部 tabbar 会互相压盖，
                    // 购买按钮被导航栏挡住点不到。电商详情页走"沉浸 + 返回"更合适，这里隐藏 tabbar。
                    {
                        path: '/msite/book/:productId',
                        name: Pages.bookDetail,
                        component: () => import("@/views/mall/BookDetail.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 会员购-确认订单（书籍下单，?productId=&skuId=）
                    // 同样是底部固定支付栏，理由同上
                    {
                        path: '/msite/confirm',
                        name: Pages.bookOrderConfirm,
                        component: () => import("@/views/mall/BookOrderConfirm.vue"),
                        meta: {
                            showTabBar: false
                        },
                    },
                    // 会员购-我的书架（已购书籍权益 / 纸质书物流）
                    {
                        path: '/msite/shelf',
                        name: Pages.bookShelf,
                        component: () => import("@/views/mall/BookShelf.vue"),
                    },
                    // 我的-服务中心：二级页带返回头，底部 tabbar 会压住客服/FAQ 内容，按全屏处理
                    {
                        path: '/service',
                        name: Pages.serviceCenter,
                        component: () => import("@/views/service/ServiceCenter.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-稿件管理
                    {
                        path: '/manuscripts',
                        name: Pages.manuscripts,
                        component: () => import("@/views/manuscript/ManuscriptList.vue"),
                    },
                    // 我的-我的收藏
                    {
                        path: '/favorites',
                        name: Pages.favorites,
                        component: () => import("@/views/favorites/FavoritesPage.vue"),
                    },
                    // 我的-我的投票（声音投票记录，数据来自 crms_media_vote）
                    {
                        path: '/member/myVotes',
                        name: Pages.myVotes,
                        component: () => import("@/views/member/MyVotes.vue"),
                    },
                    // 我的成长：等级/成长值概览 + 成长值流水 + 权益发放流水
                    {
                        path: '/member/growth',
                        name: 'memberGrowth',
                        component: () => import("@/views/member/Growth.vue"),
                        meta: {showTabBar: false, title: '我的成长'},
                    },
                    // 邀请好友裂变：邀请码、邀请链接与奖励记录
                    {
                        path: '/member/invite',
                        name: 'memberInvite',
                        component: () => import("@/views/member/Invite.vue"),
                        meta: {showTabBar: false, title: '邀请好友'},
                    },
                    // 会员二维码名片的落地页（二维码内容 = indexPre + memberId）
                    {
                        path: '/member/card/:memberId',
                        name: 'memberCard',
                        component: () => import("@/views/member/MemberCard.vue"),
                        meta: {showTabBar: false, title: '名片'},
                    },
                    // 我的银行卡：收银台选"银行卡"前需要先绑卡，未绑卡时由收银台带 returnUrl 跳到这里
                    {
                        path: '/member/bankCards',
                        name: 'memberBankCards',
                        component: () => import("@/views/member/BankCards.vue"),
                        meta: {showTabBar: false, title: '我的银行卡'},
                    },
                    // 消息中心（站内信）
                    {
                        path: '/messageCenter',
                        name: Pages.messageCenter,
                        component: () => import("@/views/member/MessageCenter.vue"),
                    },
                    // 消息详情（站内信正文；参数 id=消息ID）
                    {
                        path: '/messageDetail',
                        name: Pages.messageDetail,
                        component: () => import("@/views/member/MessageDetail.vue"),
                    },
                    // 客服服务评价（从消息中心评价问卷进入；参数 sessionId=会话ID）
                    {
                        path: '/serviceEval',
                        name: Pages.serviceEval,
                        component: () => import("@/views/member/ServiceEval.vue"),
                    },
                    // 团队邀请（待处理/全部）
                    {
                        path: '/teamInvitations',
                        name: Pages.teamInvitations,
                        component: () => import("@/views/member/TeamInvitations.vue"),
                    },
                    // 限时福利（签到 / 会员特惠 / 积分好礼 / 限时免费）
                    {
                        path: '/welfare',
                        name: Pages.welfareCenter,
                        component: () => import("@/views/welfare/WelfareCenter.vue"),
                    },
                    // 领券中心（平台券墙，数据来自 talk-order /coupon/center/claimable）
                    {
                        path: '/welfare/coupons',
                        name: Pages.couponCenter,
                        component: () => import("@/views/welfare/CouponCenter.vue"),
                    },
                    // 能力加油站（课程学习 / 能力任务打卡 / 我的学习记录）
                    {
                        path: '/capability',
                        name: Pages.capabilityStation,
                        component: () => import("@/views/member/zone/CapabilityStation.vue"),
                    },
                    // 同辰公益（公益项目 / 志愿活动报名 / 积分助力）
                    {
                        path: '/charity',
                        name: Pages.charityCenter,
                        component: () => import("@/views/member/zone/CharityCenter.vue"),
                    },
                    // 社区中心（网点 / 中心活动报名 / 社区动态）
                    {
                        path: '/community',
                        name: Pages.communityCenter,
                        component: () => import("@/views/member/zone/CommunityCenter.vue"),
                    },
                    // 我的-会员卡
                    {
                        path: '/vipcard',
                        name: Pages.vipCard,
                        component: () => import("@/views/member/vip/VipCard.vue"),
                    },
                    // 我的-下载同辰APP
                    {
                        path: '/download',
                        name: Pages.download,
                        component: () => import("@/views/download/AppDownload.vue"),
                    },
                    // 我的-个性装扮
                    {
                        path: '/dress',
                        name: Pages.dressUp,
                        component: () => import("@/views/dress/DressUp.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-必火推广
                    {
                        path: '/promotion',
                        name: Pages.promotion,
                        component: () => import("@/views/promotion/Promotion.vue"),
                        meta: {showTabBar: false},
                    },
                    // 频道分类全量页：左侧一级分类树 + 右侧题材网格（含三级分类）
                    {
                        path: '/category-all/:channelId',
                        name: Pages.allCategory,
                        component: () => import("@/views/category/AllCategory.vue"),
                        meta: {showTabBar: false},
                    },
                    // 频道题材落地页：?channelId=&categoryId=&name=，独立页面展示该分类作品（点击题材不就地过滤）
                    {
                        path: '/category-channel',
                        name: Pages.categoryChannel,
                        component: () => import("@/views/category/Index.vue"),
                        meta: {showTabBar: false},
                    },
                    // 首页分类页（有声小说/儿童故事等，路由只带英文 code）
                    {
                        path: '/category/:code',
                        name: Pages.categoryHome,
                        component: () => import("@/views/category/Index.vue"),
                        meta: {showTabBar: false},
                    },
                    // 首页热门榜单「更多」：单个榜单的完整列表（推荐/儿童/音乐/人气/最新/好评/免费）
                    {
                        path: '/ranking/:type',
                        name: Pages.rankingBoard,
                        component: () => import("@/views/recommend/RankingBoard.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-历史记录（收听历史）
                    {
                        path: '/readHistory',
                        name: Pages.readHistory,
                        component: () => import("@/views/history/ReadHistory.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-稍后再看（会员页「稍后再看」入口落地页）
                    {
                        path: '/watchLater',
                        name: Pages.watchLater,
                        component: () => import("@/views/history/WatchLater.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-积分
                    {
                        path: '/points',
                        name: Pages.points,
                        component: () => import("@/views/points/MyPoints.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-权益
                    {
                        path: '/benefit',
                        name: Pages.benefit,
                        component: () => import("@/views/benefit/MyBenefit.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-权益-会员免费听明细
                    {
                        path: '/benefit/albums',
                        name: Pages.benefitAlbums,
                        component: () => import("@/views/benefit/BenefitAlbums.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-余额
                    {
                        path: '/balance',
                        name: Pages.balance,
                        component: () => import("@/views/balance/MyBalance.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-钱包（余额/积分的聚合总览，明细下钻到 /balance、/points）
                    {
                        path: '/wallet',
                        name: Pages.wallet,
                        component: () => import("@/views/wallet/MyWallet.vue"),
                        meta: {showTabBar: false},
                    },
                    // 我的-创作收益
                    {
                        path: '/creation/income',
                        name: Pages.creatorIncome,
                        component: () => import("@/views/member/income/CreatorIncome.vue"),
                        meta: {showTabBar: false},
                    },
                    // 创作中心-我的作品（统计数字「作品」入口）
                    {
                        path: '/creativeWorks',
                        name: Pages.myWorksList,
                        component: () => import("@/views/creation/account/MyWorks.vue"),
                        meta: {showTabBar: false},
                    },
                    // 创作中心-回收站（已删除的作品/专辑，7 天内可恢复）
                    {
                        path: '/creativeRecycle',
                        name: Pages.recycleBin,
                        component: () => import("@/views/creation/account/RecycleBin.vue"),
                        meta: {showTabBar: false},
                    },
                    // 创作中心-获赞明细（统计数字「获赞」入口）
                    {
                        path: '/creativeLikes',
                        name: Pages.myLikesDetail,
                        component: () => import("@/views/creation/account/MyLikes.vue"),
                        meta: {showTabBar: false},
                    },
                    // 创作中心-我的关注（统计数字「关注」入口）
                    {
                        path: '/creativeFollowing',
                        name: Pages.myFollowingList,
                        component: () => import("@/views/creation/account/MyFollowing.vue"),
                        meta: {showTabBar: false},
                    },
                    // 创作中心-我的粉丝（统计数字「粉丝」入口）
                    {
                        path: '/creativeFans',
                        name: Pages.myFansList,
                        component: () => import("@/views/creation/account/MyFans.vue"),
                        meta: {showTabBar: false},
                    },
                ]

            },
            //会员付费产品方案
            {
                path: '/member/planCategory/:id',
                name: Pages.planCategory,
                component: () => import("@/views/member/plans/PlanCategory.vue"),
                redirect: {name: Pages.vipPlatinumDetail},
                children: [
                    {
                        path: 'vipPlatinumDetail',
                        name: Pages.vipPlatinumDetail,
                        component: () => import("@/views/member/plans/VipPlatinumDetail.vue"),
                        meta: {menu: Pages.planCategory},
                    },
                    {
                        path: 'vipDetail',
                        name: Pages.vipDetail,
                        component: () => import("@/views/member/plans/VipDetail.vue"),
                        meta: {menu: Pages.planCategory},
                    },
                    {
                        path: 'sVipDetail',
                        name: Pages.sVipDetail,
                        component: () => import("@/views/member/plans/SVipDetail.vue"),
                        meta: {menu: Pages.planCategory},
                    },
                    {
                        path: 'courseDetail',
                        name: Pages.courseDetail,
                        component: () => import("@/views/member/plans/CourseDetail.vue"),
                        meta: {menu: Pages.planCategory},
                    },
                    {
                        path: 'familyDetail',
                        name: Pages.familyDetail,
                        component: () => import("@/views/member/plans/FamilyDetail.vue"),
                        meta: {menu: Pages.planCategory},
                    },
                    {
                        path: 'kidsDetail',
                        name: Pages.kidsDetail,
                        component: () => import("@/views/member/plans/KidsDetail.vue"),
                        meta: {menu: Pages.planCategory},
                    },

                ],
            },
            // VIP订单中心
            {
                path: '/vipOrder/confirm',
                name: Pages.vipOrderConfirm,
                component: () => import("@/views/order/VipOrderConfirm.vue"),
                children: [],
            },
            // 会员协议
            {
                path: '/vipOrder/protocol',
                name: Pages.vipProtocol,
                component: () => import("@/views/order/components/MemberProtocol.vue"),
                children: [],
            },
            // 支付结果查看页
            {
                path: '/pay/paymentResult',
                name: Pages.paymentResult,
                component: () => import("@/views/order/OrderPayResult.vue"),
                children: [],
            },
            // 历史链接兼容：早期内部支付成功跳的是 /order/paySuccess?recordId=xx，
            // 这个路由从未注册过（浏览器里只有一条 No match found 警告）。
            // 保留一条重定向，老链接、用户收藏、已打开的标签页仍能落到结果页。
            {
                path: '/order/paySuccess',
                redirect: (to) => ({
                    path: '/pay/paymentResult',
                    query: {paymentRecordId: (to.query.recordId || to.query.paymentRecordId) as string},
                }),
            },

            // 订单列表
            {
                path: '/orderCenter/orders',
                name: Pages.orderCenter,
                component: () => import("@/views/order/Orders.vue"),
                redirect: {name: Pages.allOrders},
                children: [
                    {
                        path: 'allOrders',
                        name: Pages.allOrders,
                        component: () => import("@/views/order/children/AllOrders.vue"),
                        meta: {menu: Pages.orderCenter},
                    },
                    {
                        path: 'pendingPaymentOrders',
                        name: Pages.pendingPaymentOrders,
                        component: () => import("@/views/order/children/PendingPaymentOrders.vue"),
                        meta: {menu: Pages.orderCenter},
                    },
                    {
                        path: 'commentOrders',
                        name: Pages.commentOrders,
                        component: () => import("@/views/order/children/CommentOrders.vue"),
                        meta: {menu: Pages.orderCenter},
                    },
                ],
            },
            // 订单列表
            {
                path: '/orderCenter/orderDetail',
                name: Pages.orderDetail,
                component: () => import("@/views/order/OrderDetail.vue"),
            },
            // 售后详情
            {
                path: '/orderCenter/afterSaleDetail',
                name: Pages.afterSaleDetail,
                component: () => import("@/views/order/AfterSaleDetail.vue"),
            },
            // 订单评论
            {
                path: '/orderComment/write',
                name: Pages.orderCommentWrite,
                component: () => import('@/views/order/OrderCommentWrite.vue'),
                props: (route) => ({
                    orderId: route.query.orderId,
                    ownerMemberId: route.query.ownerMemberId,
                }),
            }

        ]
    }
)
// 路由守卫
router.beforeEach((to, from, next) => {
    const profileStore = useProfileStore();
    const token = profileStore.token;

    // 登录页、第三方登录回调页与"首登验证邮箱"页都发生在拿到 token 之前，必须放行
    if (to.name === Pages.login || to.name === Pages.oauthCallback || to.name === Pages.oauthBind) {
        return next();
    }
    // 会员名片是「别人扫码打开」的落地页，未登录也要能看，否则分享出去就是一张登录墙
    if (to.name === 'memberCard') {
        return next();
    }
    // token 已过期（JWT exp 到点）时不只是拦截，还要清掉本地登录态，避免页面空白/接口全 401
    if (!token || isTokenExpired(token)) {
        const expired = Boolean(token);
        if (expired) {
            console.warn('登录已过期，清理本地登录态并跳转登录页');
            profileStore.clearToken();
            clearAuthStorage();
        }
        // 从未登录过（冷启动直接进首页）不提示「已过期」，只有真的掉登录态才提示
        return next({name: Pages.login, query: expired ? {redirect: to.fullPath, reason: 'expired'} : {redirect: to.fullPath}});
    }
    next();
});
export default router;
