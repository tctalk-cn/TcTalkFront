import http from "@/utils/http.ts";

/**
 * 可进回收站的内容类型（作品 / 专辑沿用各自的 recycle 接口，不在此列）
 * note=笔记，dynamic=动态，comic=漫画
 */
export type RecycleContentType = 'note' | 'dynamic' | 'comic';

/**
 * 回收站统一条目（后端 RecycleItemVO 对应）
 */
export interface RecycleItem {
    type: RecycleContentType;
    id: string | number;
    title?: string;
    coverUrl?: string;
    deleteTime?: string;
    extra?: string;
}

/**
 * 查询回收站列表（笔记 / 动态 / 漫画）
 *
 * @param type 内容类型
 * @param cursor 游标：笔记、动态传上一页最后一条ID（首屏 0），漫画传页码（首屏 1）
 * @param pageSize 分页大小
 */
export async function useRecycleList(type: RecycleContentType, cursor: number | string = 0, pageSize = 20) {
    return await http.get<{
        code: number,
        message: string,
        data: RecycleItem[],
    }>("/creation_api/recycle/list", {type, cursor, pageSize});
}

/**
 * 从回收站恢复一条内容
 *
 * @param type 内容类型
 * @param id 内容ID
 */
export async function useRecycleRestore(type: RecycleContentType, id: string | number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/recycle/restore?type=" + type + "&id=" + id);
}

/**
 * 在回收站里彻底删除一条内容（不可恢复）
 *
 * @param type 内容类型
 * @param id 内容ID
 */
export async function useRecyclePurge(type: RecycleContentType, id: string | number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/recycle/purge?type=" + type + "&id=" + id);
}
