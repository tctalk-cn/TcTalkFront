import http from "@/utils/http.ts";
import {MemberDynamic} from "@/models/member_dynamic.ts";
import {MemberNote} from "@/models/member_note.ts";

/**
 * 游标加载我的动态（创作中心-动态 Tab）
 *
 * @param beginDynamicId 游标：上一页最后一条动态ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useListDynamics(beginDynamicId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberDynamic[],
    }>("/creation_api/member/dynamic/list", {
        beginDynamicId: beginDynamicId,
        pageSize: pageSize,
    });
}

/**
 * 删除我的动态
 *
 * @param id 动态ID
 */
export async function useDeleteDynamic(id: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/member/dynamic/delete?id=" + id);
}

/**
 * 游标加载我的笔记（创作中心-笔记 Tab）
 *
 * @param beginNoteId 游标：上一页最后一条笔记ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useListNotes(beginNoteId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberNote[],
    }>("/creation_api/member/note/list", {
        beginNoteId: beginNoteId,
        pageSize: pageSize,
    });
}

/**
 * 删除我的笔记
 *
 * @param id 笔记ID
 */
export async function useDeleteNote(id: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/member/note/delete?id=" + id);
}
