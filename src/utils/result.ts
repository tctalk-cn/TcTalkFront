/**
 * 后端 CommonResult 的统一成功判定。
 *
 * 坑：后端 `CommonResult.code` 是 Integer，JSON 里序列化成 **数字 200**；
 * 而各页面历史上都在写 `res.code !== '200'`（字符串比较），
 * 结果业务成功也被判成失败——表现为"点了没反应/弹个『操作成功』但不跳转"。
 * 后续新代码统一用 isOk，不要再用字面量比较。
 */
export function isOk(res?: { code?: number | string | null } | null): boolean {
    if (!res) {
        return false;
    }
    return String(res.code) === '200';
}

/**
 * 从失败响应里取出可展示给用户的提示，避免页面弹出空白 toast。
 */
export function resultMessage(res: any, fallback = '操作失败，请稍后重试'): string {
    return res?.message || res?.msg || fallback;
}
