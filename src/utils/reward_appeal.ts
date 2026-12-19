/**
 * 打赏申诉的「入口阻尼」规则。
 *
 * 为什么不直接把入口摆在订单列表上：打赏是已完成的自愿消费，默认不支持退款，
 * 但按钮一旦"零成本可达"，用户打赏完后悔就会顺手点申诉，工单量与入口曝光量线性挂钩，
 * 运营还得逐单审核举证。行业通行做法是「能力保留、入口下沉、举证加码、频次限流」，
 * 这里实现后两条：打赏后冷静期 + 单笔一次 + 月度上限。
 *
 * 注意：前端限制只解决"别轻易点到"。同样的「单笔一次 + 30 天 3 次」在服务端也有一份
 * （talk-order AfterSaleServiceImpl.validateCompliance），改前端/清缓存/直接调接口都绕不过去；
 * 这里保留一份是为了不让用户"点进去才被拒"，两边的阈值必须保持一致。
 */

/** 冷静期：打赏后多少小时内不展示申诉入口 */
export const REWARD_APPEAL_COOLDOWN_HOURS = 24;

/** 每个会员 30 天内最多提交多少次打赏申诉，与服务端 MAX_APPEAL_PER_MEMBER 对齐 */
export const REWARD_APPEAL_MONTH_LIMIT = 3;

/** 单笔订单是否已申诉过（按订单号记，避免刷新页面后又能重复提交） */
const APPEALED_ORDER_KEY = 'tctalk:reward_appeal:orders';

/** 全部申诉提交时间戳（毫秒），用于月度频次统计 */
const APPEAL_LOG_KEY = 'tctalk:reward_appeal:log';

const HOUR_MS = 60 * 60 * 1000;
const MONTH_MS = 30 * 24 * HOUR_MS;

/** localStorage 在隐私模式/存储写满时会抛异常，这里统一吞掉，退化成"不做前端限制" */
const readJson = <T>(key: string, fallback: T): T => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : fallback;
    } catch (e) {
        return fallback;
    }
};

const writeJson = (key: string, value: unknown) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        // 写不进去不影响流程，服务端仍会按自己的规则校验
    }
};

/** 解析后端时间字符串（后端给的是 'yyyy-MM-dd HH:mm:ss'，Safari 不认空格，统一换成 T） */
const parseTime = (value?: string): number => {
    if (!value) return 0;
    const ts = new Date(value.replace(' ', 'T')).getTime();
    return isNaN(ts) ? 0 : ts;
};

/** 距离下单（打赏）已经过去多少小时；时间缺失或非法按"已过冷静期"处理，避免误挡合规申诉 */
export const hoursSinceCreated = (createTime?: string): number => {
    const ts = parseTime(createTime);
    if (!ts) return Number.MAX_SAFE_INTEGER;
    return (Date.now() - ts) / HOUR_MS;
};

/** 该订单是否已经提交过打赏申诉 */
export const hasAppealedOrder = (orderNo?: string): boolean => {
    if (!orderNo) return false;
    return readJson<string[]>(APPEALED_ORDER_KEY, []).includes(orderNo);
};

/** 近 30 天已提交的打赏申诉次数 */
export const recentAppealCount = (): number => {
    const now = Date.now();
    return readJson<number[]>(APPEAL_LOG_KEY, []).filter((ts) => now - ts < MONTH_MS).length;
};

/**
 * 记录一次申诉提交：单笔去重 + 追加月度计数。
 * 只记录"已成功提交"的那一次，失败重试不应该占用额度。
 */
export const markAppealed = (orderNo?: string) => {
    if (orderNo) {
        const orders = readJson<string[]>(APPEALED_ORDER_KEY, []);
        if (!orders.includes(orderNo)) {
            orders.push(orderNo);
            writeJson(APPEALED_ORDER_KEY, orders);
        }
    }
    const now = Date.now();
    const log = readJson<number[]>(APPEAL_LOG_KEY, []).filter((ts) => now - ts < MONTH_MS);
    log.push(now);
    writeJson(APPEAL_LOG_KEY, log);
};

export interface RewardAppealCheck {
    /** 是否允许展示/发起打赏申诉 */
    allowed: boolean;
    /** 不允许时的原因文案，便于入口直接提示而不是静默消失 */
    tip?: string;
}

/**
 * 判断一笔打赏订单是否还能发起申诉。
 *
 * 只做"是否值得展示入口"的判断，不看支付状态：支付态过滤由调用方按订单状态做，
 * 这样订单列表、服务中心两处入口可以共用同一套冷却/频次口径。
 */
export const checkRewardAppeal = (order?: { createTime?: string; orderNo?: string } | null): RewardAppealCheck => {
    if (!order) return {allowed: false, tip: '订单信息缺失'};

    if (hasAppealedOrder(order.orderNo)) {
        return {allowed: false, tip: '该笔打赏已提交申诉，请在售后详情查看进度'};
    }

    const hours = hoursSinceCreated(order.createTime);
    if (hours < REWARD_APPEAL_COOLDOWN_HOURS) {
        const rest = Math.max(1, Math.ceil(REWARD_APPEAL_COOLDOWN_HOURS - hours));
        return {allowed: false, tip: `打赏后 ${REWARD_APPEAL_COOLDOWN_HOURS} 小时内暂不支持申诉，约 ${rest} 小时后可提交`};
    }

    if (recentAppealCount() >= REWARD_APPEAL_MONTH_LIMIT) {
        return {allowed: false, tip: '近期申诉次数已达上限，请通过在线客服人工处理'};
    }

    return {allowed: true};
};
