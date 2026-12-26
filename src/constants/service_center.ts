/**
 * 服务中心文案配置（运营配置）
 *
 * FAQ 与客服联系方式属于运营侧内容，后端暂无对应接口，先作为常量维护，
 * 后续可替换为 CMS 配置接口。
 */

export interface ServiceFaq {
    id: number;
    /** 分类标识 */
    category: string;
    question: string;
    answer: string;
}

export const SERVICE_FAQ_CATEGORIES = [
    {name: '常见问题', value: 'common'},
    {name: '账号与安全', value: 'account'},
    {name: '会员与权益', value: 'vip'},
    {name: '支付与退款', value: 'pay'},
    {name: '创作与审核', value: 'creation'},
];

export const SERVICE_FAQ: ServiceFaq[] = [
    {
        id: 1,
        category: 'common',
        question: '如何修改我的头像和昵称？',
        answer: '进入「我的 - 个人信息」，点击头像即可上传新头像；昵称在个人信息页点击「昵称」修改，保存后立即生效。',
    },
    {
        id: 2,
        category: 'common',
        question: '播放没有声音怎么办？',
        answer: '请先检查手机或电脑音量与静音开关；若使用蓝牙耳机，可在系统设置中切换音频输出设备后重试。',
    },
    {
        id: 3,
        category: 'common',
        question: '如何清理缓存释放存储空间？',
        answer: '在「我的 - 设置 - 清理缓存」可清除本地临时数据；已下载的离线音频不会被删除，可在「我的 - 离线缓存」中单独管理。',
    },
    {
        id: 4,
        category: 'account',
        question: '忘记密码如何找回？',
        answer: '在登录页点击「忘记密码」，通过绑定手机号接收验证码后即可重置密码。若手机号已停用，请联系人工客服处理。',
    },
    {
        id: 5,
        category: 'account',
        question: '如何更换绑定的手机号？',
        answer: '进入「我的 - 个人信息 - 手机号」，通过原手机号验证后绑定新号码。原号码不可用时需提交实名信息由客服协助换绑。',
    },
    {
        id: 6,
        category: 'account',
        question: '账号出现异常登录提醒怎么办？',
        answer: '建议立即修改密码并在「账号安全」中退出全部设备；如仍有异常，请通过在线客服提交账号申诉。',
    },
    {
        id: 7,
        category: 'vip',
        question: '会员权益包含哪些内容？',
        answer: '会员可享受会员曲库畅听、免广告、专属音质、会员购折扣等权益，具体以「会员中心」展示的权益说明为准。',
    },
    {
        id: 8,
        category: 'vip',
        question: '会员可以多设备同时使用吗？',
        answer: '同一账号最多支持 2 台设备同时在线，超出后最早登录的设备会被挤下线。',
    },
    {
        id: 9,
        category: 'vip',
        question: '开通自动续费后如何关闭？',
        answer: '进入「我的 - 我的订阅」，在对应订阅上关闭自动续费开关即可；关闭后当前会员周期结束不再扣费，已生效权益不受影响。也可通过在线客服协助关闭。',
    },
    {
        id: 10,
        category: 'pay',
        question: '支付成功但会员没有到账？',
        answer: '会员权益一般在支付成功后 1 分钟内到账，若超时未到账请勿重复支付，可凭订单号联系客服补单。',
    },
    {
        id: 11,
        category: 'pay',
        question: '如何申请退款？',
        answer: '未消费的订单可在「我的订单」中提交退款申请，虚拟内容一经使用不支持退款，具体以购买页说明为准。',
    },
    {
        id: 12,
        category: 'pay',
        question: '支持哪些支付方式？',
        answer: '目前支持微信支付、支付宝及 Apple Pay，部分渠道活动仅限指定支付方式参与。',
    },
    {
        id: 16,
        category: 'pay',
        question: '打赏的钱可以退吗？',
        answer: '打赏属于已完成的自愿消费，默认不支持退款。仅在未成年人误消费、主播诱导欺诈、误操作重复打赏、低俗违规内容等情形可提交申诉，需上传监护关系证明或扣款记录等材料；打赏满 24 小时后可在「服务中心 - 打赏申诉」或订单页提交，平台将在 1-3 个工作日内审核。',
    },
    {
        id: 13,
        category: 'creation',
        question: '稿件审核一般需要多久？',
        answer: '普通稿件审核时效为 1 个工作日内，高峰期可能延长至 24 小时，审核结果会在「稿件管理」中更新。',
    },
    {
        id: 14,
        category: 'creation',
        question: '稿件未通过审核的常见原因？',
        answer: '常见原因包括封面含违规内容、音频/视频音质不达标、标题与内容不符、涉嫌搬运他人作品等。',
    },
    {
        id: 15,
        category: 'creation',
        question: '已发布的稿件可以修改吗？',
        answer: '已发布稿件支持修改标题、简介与封面，音视频文件本身不支持替换，如需替换请删除后重新上传。',
    },
];

/** 客服信息（运营配置） */
export const SERVICE_CONTACT = {
    hotline: '400-820-8820',
    workTime: '每日 9:00 - 21:00',
    email: 'support@tctalk.com',
    replyTip: '在线客服平均响应时间 30 秒',
};