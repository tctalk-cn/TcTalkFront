import http from "@/utils/http.ts";

/**
 * 发送邮箱验证码。
 *
 * @param email 收件邮箱
 * @param scene register=注册（拒绝已注册邮箱）；bind=第三方首登绑定（允许已注册邮箱）
 * 命中的后端路径：/member/email/code
 * 返回 CommonResult.data = { expireSeconds, resendSeconds, mailSent, devCode?, maskedEmail }
 */
export async function useSendEmailCode(email: string, scene: "register" | "bind" = "register") {
    return await http.post<{
        code: number | string,
        message?: string,
        data: {
            /** 验证码有效期（秒） */
            expireSeconds: number | string,
            /** 允许重新发送的间隔（秒） */
            resendSeconds: number | string,
            /** 是否真实发出邮件；false 表示本地演示模式（验证码见服务端日志） */
            mailSent: boolean,
            /** 本地演示模式下后端回传的验证码，真实发信时为 null */
            devCode?: string | null,
            /** 脱敏邮箱，用于提示"已发送到 a***@qq.com" */
            maskedEmail: string,
        },
    }>("/member_api/member/email/code", {email, scene})
}

/**
 * 邮箱验证注册并登录（注册即登录，后端直接返回 token）。
 *
 * 口径说明：username 是登录名（用户自填），email 只用于接收验证码、证明本人，
 * 两者都会落库（email 有唯一索引），但登录只认 username。
 *
 * 命中的后端路径：/member/email/register
 * 返回 CommonResult.data = { token, tokenHead, memberId, username, nickname, email }
 */
export async function useEmailRegister(payload: {
    username: string,
    email: string,
    code: string,
    password: string,
    nickname?: string,
    /** 邀请码（拉新归因，可选），来自注册页 URL 的 inviteCode 参数 */
    inviteCode?: string,
}) {
    return await http.post<{
        code: number | string,
        message?: string,
        data: {
            token: string,
            tokenHead: string,
            memberId: number | string,
            /** 登录用户名（用户自填），用于回填"记住账号" */
            username: string,
            nickname: string,
            /** 本次完成验证的邮箱，不是登录账号 */
            email: string,
        },
    }>("/member_api/member/email/register", payload)
}

/**
 * 第三方首登：用邮箱验证码完成建号（或绑定已有邮箱账号）并登录。
 *
 * @param ticket   渠道回调下发的一次性待注册凭证（30 分钟有效，成功后立即失效）
 * @param username 登录用户名：仅当该邮箱还没绑过账号时必填（后端忽略已绑定场景的传值）
 * 命中的后端路径：/member/oauth/bind
 * 返回 CommonResult.data 与 /oauth/exchange 同结构，可直接复用写入登录态的逻辑
 */
export async function useOAuthBindEmail(payload: {
    ticket: string,
    username?: string,
    email: string,
    code: string,
    password?: string,
    nickname?: string,
}) {
    return await http.post<{
        code: number | string,
        message?: string,
        data: {
            token: string,
            tokenHead: string,
            memberId: number | string,
            nickname: string,
            avatarUrl?: string,
            provider: string,
        },
    }>("/member_api/member/oauth/bind", payload)
}
