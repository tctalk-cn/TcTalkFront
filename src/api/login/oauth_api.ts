import http from "@/utils/http.ts";

/** 支持的第三方登录渠道：wechat=PC扫码，wechat_mp=微信内网页授权，alipay=支付宝 */
export type OAuthProvider = "wechat" | "wechat_mp" | "alipay";

/** 第三方登录成功后返回的登录态 */
export interface OAuthLoginToken {
    /** JWT（不含 Bearer 前缀） */
    token: string;
    /** token 前缀，形如 "Bearer " */
    tokenHead: string;
    memberId: number;
    nickname: string;
    avatarUrl: string;
    provider: OAuthProvider;
}

/**
 * 查询各渠道是否可用。
 * 后端只返回布尔值（凭证不下发），未配置的渠道前端不渲染入口，避免出现点了没反应的死按钮。
 * 命中的后端路径：/member/oauth/providers
 */
export async function useOAuthProviders() {
    return await http.get<{
        code: number,
        message?: string,
        data: Record<OAuthProvider, boolean>,
    }>("/member_api/member/oauth/providers");
}

/**
 * 获取渠道授权页地址。
 * @param provider 渠道标识
 * @param redirect 登录成功后的站内回跳路径（后端会再过滤一次，非法值忽略）
 * 命中的后端路径：/member/oauth/{provider}/authorize
 */
export async function useOAuthAuthorizeUrl(provider: OAuthProvider, redirect?: string) {
    return await http.get<{
        code: number,
        message?: string,
        data: { url: string },
    }>(`/member_api/member/oauth/${provider}/authorize`, {redirect});
}

/**
 * 用一次性 ticket 换取登录 token。
 * ticket 由后端授权回调时 302 带回来，有效期短且只能用一次。
 * 命中的后端路径：/member/oauth/exchange
 */
export async function useOAuthExchangeTicket(ticket: string) {
    return await http.post<{
        code: number,
        message?: string,
        data: OAuthLoginToken,
    }>("/member_api/member/oauth/exchange", {ticket});
}
