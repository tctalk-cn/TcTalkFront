/**
 * 接口失败兜底。
 *
 * 首页 / 搜索 / 召回这些页面在接口超时或未登录时也必须能渲染：
 * 模板会直接读 `list.length`、`data.personal` 这类字段，拿到 undefined 就是整块白屏。
 * 这里把失败统一收敛成“与成功响应同结构的空值”，保证返回类型稳定，
 * 同时把原始错误打到控制台，方便定位是哪个接口超时。
 */

/**
 * 执行接口调用，失败时返回调用方声明的空值。
 *
 * 取舍说明：空值由调用方显式书写，不在这里按样板猜测并清空字段，
 * 这样 `total: 0`、`pageNum` 这类有真实语义的默认值不会被抹成 undefined。
 *
 * @param loader 真实接口调用，成功时返回业务数据
 * @param empty  失败时的空值工厂，返回结构需与 loader 成功时一致
 * @returns 成功数据；失败时为 empty() 的结果
 */
export function withEmptyFallback<T>(loader: () => Promise<T>, empty: () => T): Promise<T> {
    return loader().catch((error) => {
        console.warn('[request failed]', error);
        return empty();
    });
}
