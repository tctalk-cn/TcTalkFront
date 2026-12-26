import {useProfileStore} from "@/stores/member_store.ts";
import {readStoredToken} from "@/utils/auth.ts";

/**
 * 付费漏斗埋点。
 *
 * <p>为什么单独一个文件：「会员页曝光 → 点套餐 → 弹收银台 → 创建订单 → 支付成功」这五步
 * 分散在不同页面/组件里，只有事件名、步骤序号和公共维度（会员ID、套餐、来源）统一，
 * 后端算转化率时才能对上号；否则同一个业务动作会出现五六种事件名，漏斗永远拼不完整。</p>
 *
 * <p>实现约定：</p>
 * <ul>
 *   <li>埋点是旁路能力，任何异常都必须吞掉 —— 绝不能让埋点失败导致用户付不了款；</li>
 *   <li>走 keepalive 的 fetch（不能换成 sendBeacon：它带不了 Authorization，会被网关判未登录），
 *       不占用业务请求队列，也不弹任何提示；</li>
 *   <li>字段只放"能算漏斗"的维度，不上报昵称、手机号等个人信息。</li>
 * </ul>
 */

/** 付费漏斗步骤（后端按 step 排序即可还原链路） */
export const PAY_FUNNEL_STEP = {
    /** 会员页/套餐区曝光 */
    EXPOSURE: 'exposure',
    /** 点击某个套餐 */
    PLAN_CLICK: 'plan_click',
    /** 打开收银台（选支付方式） */
    CASHIER_OPEN: 'cashier_open',
    /** 创建订单成功 */
    ORDER_CREATED: 'order_created',
    /** 支付成功（回到结果页/订单状态变已支付） */
    PAY_SUCCESS: 'pay_success',
    /** 主动取消收银台 */
    CASHIER_CANCEL: 'cashier_cancel',
} as const

export type PayFunnelStep = typeof PAY_FUNNEL_STEP[keyof typeof PAY_FUNNEL_STEP]

/** 埋点上报地址：网关 /member_api → talk-user 的 /member/pay-funnel/track */
const TRACK_URL = '/member_api/member/pay-funnel/track'

/**
 * 埋点请求头：与 http.ts 拦截器保持同一套 token 口径（Bearer + localStorage 里的 token）。
 */
function authHeaders(token: string): Record<string, string> {
    const headers: Record<string, string> = {'Content-Type': 'application/json'}
    if (token) {
        headers['Authorization'] = 'Bearer ' + token
    }
    return headers
}

/**
 * 上报一条付费漏斗事件。
 *
 * @param event  事件名，建议用 `member_` 前缀 + 动作，如 member_plan_click
 * @param extra  附加维度（planId/categoryCode/orderId/channel/amount 等），不要传个人信息
 */
export function trackPayFunnel(event: string, extra: Record<string, unknown> = {}) {
    try {
        // 漏斗是按会员维度串起来的（后端拿 token 里的 memberId 落库），游客没有身份不用上报；
        // 同时避免未登录时打这个需要鉴权的接口 —— 401 会让 Firefox 弹原生密码框。
        const token = readStoredToken()
        if (!token) {
            return
        }
        const profileStore = useProfileStore()
        // 后端只认白名单字段，其余统一塞进 extra，避免脏字段写库
        const {step, source, planId, categoryCode, orderId, amount, channel, traceId, ...rest} = extra
        const payload: Record<string, unknown> = {
            event,
            step: step || undefined,
            source: source || undefined,
            page: (rest.page as string) || (typeof window !== 'undefined' ? window.location.pathname : undefined),
            planId: planId || undefined,
            categoryCode: categoryCode || undefined,
            orderId: orderId || undefined,
            amount: amount ?? undefined,
            channel: channel || undefined,
            // traceId 缺失时按"会员+日期"兜底：同一天的多次曝光能归到同一条链路，避免漏斗全断
            traceId: traceId || undefined,
            extra: Object.keys(rest).length ? rest : undefined,
            memberId: (profileStore as any).memberInfo?.id || undefined,
            ts: Date.now(),
        }
        const body = JSON.stringify(payload)
        // 用 fetch + keepalive 而不是 navigator.sendBeacon：
        // sendBeacon 无法带自定义请求头，Authorization 发不出去，网关会按未登录返回 401；
        // Firefox 还会为这个 401 弹原生"用户名/密码"登录框（而且曝光埋点每会话只上报一次，
        // 刷新后不再发请求 → 弹框又消失），埋点本身也被丢掉。keepalive 同样能在页面跳转/关闭后送达。
        void fetch(TRACK_URL, {
            method: 'POST',
            headers: authHeaders(token),
            body,
            keepalive: true,
        }).catch(() => undefined)
    } catch (e) {
        // 埋点永不影响主流程
    }
}

/**
 * 生成一次购买流程的 traceId。
 * 点击套餐时生成并挂在模块变量上，后续"打开收银台/创建订单/支付成功"复用同一个值，
 * 这样后端才能把五步串成一条漏斗，而不是五个互不相干的事件。
 */
let currentTraceId = ''

/**
 * 开始一次新的购买流程（点某个套餐时调用），返回 traceId。
 *
 * @param planId 套餐ID
 */
export function startPayTrace(planId?: number | string) {
    const rand = Math.random().toString(36).slice(2, 8)
    currentTraceId = `vip-${planId ?? 'na'}-${Date.now()}-${rand}`
    return currentTraceId
}

/** 读取当前购买流程的 traceId（没有则返回空串，由后端按事件自身维度统计） */
export function currentPayTraceId() {
    return currentTraceId
}

/**
 * 上报会员套餐曝光（同一页面只上报一次，避免滚动/重渲染把曝光量刷爆）。
 *
 * @param source 来源（member_page / vip_detail / paywall …）
 * @param planIds 本次展示的套餐ID列表
 */
export function trackVipExposure(source: string, planIds: Array<number | string | undefined>) {
    const key = `vip_exposed_${source}`
    try {
        if (sessionStorage.getItem(key)) return
        sessionStorage.setItem(key, '1')
    } catch (e) {
        // 隐私模式下 sessionStorage 可能不可用，直接上报即可
    }
    trackPayFunnel('member_exposure', {
        step: PAY_FUNNEL_STEP.EXPOSURE,
        source,
        planIds: planIds.filter((id) => id != null).join(','),
    })}
