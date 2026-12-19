import http from "@/utils/http.ts";
import {MemberDynamic, MemberDynamicComment} from "@/models/member_dynamic.ts";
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
 * 发布一条动态（创作中心-动态 Tab）
 *
 * @param payload content 正文（最多 1000 字）；imageUrls 图片地址，多个用英文逗号分隔；
 *                permissions 可见范围 0-公开 / 1-仅自己可见 / 2-仅好友可见
 */
export async function useAddDynamic(payload: {
    content: string;
    imageUrls?: string;
    permissions?: number;
}) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/member/dynamic/add", payload);
}

/**
 * 上传动态配图（单张）
 *
 * @param formData 图片表单，字段名固定为 file
 */
export async function useUploadDynamicImage(formData: FormData) {
    return await http.upload<{
        code: number,
        message: string,
        data: string,
    }>("/creation_api/member/dynamic/uploadImage", formData);
}

/**
 * 点赞 / 取消点赞一条动态（同一个接口切换）。
 *
 * @param id 动态ID
 * @returns praised 操作后的点赞态；praisedCount 最新点赞数
 */
export async function useToggleDynamicPraise(id: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: { praised: boolean; praisedCount: number },
    }>("/creation_api/member/dynamic/praise?id=" + id);
}

/**
 * 游标加载某条动态的评论（一级评论，每条带 replies）
 *
 * @param dynamicId 动态ID
 * @param beginId   游标：上一页最后一条评论ID，首屏传 0
 * @param pageSize  分页大小，默认 10
 */
export async function useListDynamicComments(dynamicId: number | string, beginId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberDynamicComment[],
    }>("/creation_api/member/dynamic/comments", {
        dynamicId,
        beginId,
        pageSize,
    });
}

/**
 * 发表评论 / 回复
 *
 * @param payload dynamicId 动态ID；content 评论内容；parentId 父评论ID（一级评论不传）；
 *                replyMemberId 被回复会员ID（回复时传）
 */
export async function useAddDynamicComment(payload: {
    dynamicId: number | string;
    content: string;
    parentId?: number | string;
    replyMemberId?: number | string;
}) {
    return await http.post<{
        code: number,
        message: string,
        data: MemberDynamicComment,
    }>("/creation_api/member/dynamic/comment", payload);
}

/**
 * 删除自己的评论
 *
 * @param id 评论ID
 */
export async function useDeleteDynamicComment(id: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/member/dynamic/comment/delete?id=" + id);
}

/**
 * 分享计数 +1：分享面板每选一个渠道调一次，拿最新分享数回填卡片
 *
 * @param id 动态ID
 */
export async function useShareDynamic(id: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/member/dynamic/share?id=" + id);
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

/**
 * 写一条笔记（创作中心-笔记 Tab）
 *
 * @param payload title 标题（必填）；content 正文；coverUrl 封面；tags 标签多个用逗号分隔；
 *                permissions 可见范围 0-公开 / 1-仅自己可见；
 *                可选 mediaId / albumId / mediaTitle / noteTimeInMs 用于「边听边记」关联作品
 */
export async function useAddNote(payload: {
    title: string;
    content?: string;
    coverUrl?: string;
    tags?: string;
    permissions?: number;
    mediaId?: number;
    albumId?: number;
    mediaTitle?: string;
    mediaType?: number;
    noteTimeInMs?: number;
}) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/member/note/add", payload);
}

/**
 * 上传笔记封面（单张）
 *
 * @param formData 图片表单，字段名固定为 file
 */
export async function useUploadNoteCover(formData: FormData) {
    return await http.upload<{
        code: number,
        message: string,
        data: string,
    }>("/creation_api/member/note/uploadCover", formData);
}

/**
 * 按关联媒体查询我的笔记（详情页边听边记回看历史用）。
 *
 * @param mediaId  关联媒体ID（必填）
 * @param albumId  关联专辑ID（可选，不传则不按专辑过滤）
 * @param pageSize 分页大小，默认 10
 */
export async function useListNotesByMedia(
    mediaId: number | string,
    albumId?: number | string,
    pageSize: number = 10,
) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberNote[],
    }>("/creation_api/member/note/listByMedia", {
        mediaId,
        albumId,
        pageSize,
    });
}

/**
 * 查询单条我的笔记，用于详情弹窗回填编辑。
 *
 * @param id 笔记ID
 */
export async function useNoteDetail(id: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberNote,
    }>("/creation_api/member/note/detail?id=" + id);
}

/**
 * 更新我的笔记（详情页续改历史笔记用）。
 *
 * @param payload id 笔记ID（定位条件）；title 必填；content / coverUrl / tags / permissions /
 *                mediaId / albumId / mediaTitle / mediaType / noteTimeInMs 为待更新内容
 */
export async function useUpdateNote(payload: {
    id: number | string;
    title: string;
    content?: string;
    coverUrl?: string;
    tags?: string;
    permissions?: number;
    mediaId?: number;
    albumId?: number;
    mediaTitle?: string;
    mediaType?: number;
    noteTimeInMs?: number;
}) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/member/note/update", payload);
}
