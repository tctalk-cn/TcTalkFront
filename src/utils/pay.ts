import {useFindPayment} from "@/api/order/pay_api.ts";

/**
 * 收银台跳转与回跳监听。
 *
 * 后端 createAndPay 返回的 payUrl 是「订单服务站点内的相对路径」（如 /pay/mock/cashier?tradeNo=...），
 * 它实际挂在 talk-order 上，网关只按 /oms_api 前缀转发；浏览器直开必须补上前缀。
 * 之前有几处用 window.open('', '_blank') + document.write(payUrl) 把路径当 HTML 写进空窗口，
 * 结果只显示一串地址文本，用户既看不到收银台也付不了款。
 */

/**
 * 把后端返回的支付地址补成浏览器可访问的地址。
 *
 * @param payUrl 后端返回的支付地址，可能是完整 http 地址，也可能是 /pay/xxx 站内路径
 * @returns 可直接用于 window.open / location.href 的地址；入参为空时返回空串
 */
export function resolveCashierUrl(payUrl: string): string {
    const url = String(payUrl || "").trim();
    if (!url) return "";
    // 真实渠道（支付宝/微信等）给的是完整跳转地址，保持原样
    if (/^https?:\/\//i.test(url) || url.startsWith("//")) return url;
    const base = String(import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
    // 已经带网关前缀的不重复加
    const path = url.startsWith("/oms_api/") ? url : `/oms_api${url.startsWith("/") ? "" : "/"}${url}`;
    return `${base}${path}`;
}

/**
 * 打开收银台。
 *
 * 优先开新标签页：用户付完直接关掉标签就回到应用，不打断当前页面状态；
 * 浏览器拦截弹窗时退回当前页跳转（同窗口跳转会丢掉 SPA 状态，属于兜底）。
 *
 * @param payUrl    后端返回的支付地址
 * @param returnUrl 支付完成后回跳的前端地址，只有本站 mock 收银台会用它渲染「返回」按钮
 * @returns 是否已成功发起跳转
 */
export function openCashier(payUrl: string, returnUrl: string = window.location.href): boolean {
    const url = resolveCashierUrl(payUrl);
    if (!url) return false;
    // 本站收银台支持 returnUrl：带上它，用户付完款在结果页有明确的返回入口
    const withReturn = url.includes("/pay/mock/") && !url.includes("returnUrl=")
        ? `${url}${url.includes("?") ? "&" : "?"}returnUrl=${encodeURIComponent(returnUrl)}`
        : url;
    const win = window.open(withReturn, "_blank");
    if (win) return true;
    window.location.href = withReturn;
    return true;
}

/**
 * 等用户从收银台回到本页后补查一次支付结果。
 *
 * 收银台在另一个标签页完成支付，本页不会收到任何通知，
 * 只靠「完成支付后回来即可」的提示，用户回来看到的还是旧状态，容易误以为没付成功。
 *
 * @param paymentRecordId 支付记录ID
 * @param onPaid          已支付回调
 * @param onClosed        未支付/查询失败回调（可选）
 */
export function watchPaymentReturn(paymentRecordId: string, onPaid: () => void, onClosed?: () => void) {
    const id = String(paymentRecordId || "");
    if (!id) return;

    const handler = async () => {
        // 只处理「重新可见」，切走时触发的隐藏事件不查
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", handler);
        window.removeEventListener("focus", handler);
        try {
            const res = await useFindPayment(id);
            // PaymentStatusEnums：2=已支付（0 待支付、1 支付中、3 失败、4 已关闭）
            if (String(res?.code) === "200" && Number(res?.data?.tradeStatus) === 2) {
                onPaid();
            } else {
                onClosed?.();
            }
        } catch {
            // 查询失败不打扰用户，等待其主动刷新
            onClosed?.();
        }
    };

    // 新标签页回来时，部分浏览器只触发 visibilitychange，部分只触发 focus，两处都监听
    document.addEventListener("visibilitychange", handler);
    window.addEventListener("focus", handler);
}
