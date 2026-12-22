import http from "@/utils/http.ts";
import {MediaData} from "@/models/media.ts";
import {MediaFavorite} from "@/models/media_favorite.ts";

/**
 * 按媒体类型游标加载当前用户的作品（创作中心-声音/视频 Tab）
 *
 * @param mediaType 媒体类型，0-视频；1-音频
 * @param beginMediaId 游标：上一页最后一条的媒体ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useLoadMediaByType(mediaType: number, beginMediaId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaData[],
    }>("/creation_api/media/creation/loadByType", {
        mediaType: mediaType,
        beginMediaId: beginMediaId,
        pageSize: pageSize,
    });
}

/**
 * 稿件管理-稿件数据（talk-user 会员库，后端按当前登录会员过滤）
 */
export interface MemberManuscript {
    id: number | string
    /** 创作中心作品ID（crms_media.id），发布后才有；重新编辑发布时按它更新原作品 */
    mediaId?: number | string | null
    title: string
    coverUrl: string
    mediaType: number
    durationInMs: number
    playCount: number
    commentCount: number
    praisedCount: number
    /** 稿件状态：1-已发布；2-草稿；3-上传中 */
    status: number
    albumId?: number | string | null
    albumName?: string | null
    creatorMemberId?: number | string | null
    memberId?: number | string | null
    description?: string | null
    playUrl?: string | null
    fullHlsUrl?: string | null
    /** 字幕开关：0-关闭；1-开启（上传页草稿阶段保存的字幕意图） */
    subtitleEnabled?: number | null
    /** 字幕分段 JSON：[{"start":毫秒,"end":毫秒,"text":"一句"}] */
    transcriptSegments?: string | null
    createTime: string
}

/** 草稿/上传中稿件提交体：字段与后端 UmsMemberManuscript 对齐，id 非空表示续编辑同一条 */
export interface MemberManuscriptDraft {
    id?: number | string | null
    /** 2-草稿（文件已上传完成）；3-上传中（文件还在传） */
    status: 2 | 3
    title: string
    description: string
    coverUrl: string
    playUrl: string
    fullHlsUrl?: string | null
    albumId: number | string | null
    albumName: string
    mediaType: number
    durationInMs: number
    /** 字幕开关：0-关闭；1-开启。跟着草稿走，续编辑时能还原用户的选择 */
    subtitleEnabled?: number
    /**
     * 字幕分段 JSON。
     * 传空串表示用户主动关掉了字幕、要清空；传 undefined 表示这次保存不涉及字幕（后端 <if> 会跳过更新）。
     */
    transcriptSegments?: string
}

/** 稿件状态枚举，列表筛选和卡片标签共用 */
export const MANUSCRIPT_STATUS = {
    published: 1,
    draft: 2,
    uploading: 3,
    /**
     * 审核中：虚拟态，稿表不落库（发布即写 1）。
     * 后端按"已发布 + 作品 crms_media.audit_status 仍是审核中/待人工复审"折算，
     * 只用于筛选；卡片标签由前端根据作品审核态派生，不读这个值。
     */
    auditing: 4,
} as const

/**
 * 稿件管理-排序口径：new-最新（默认）；old-最早；play-播放最多；praise-点赞最多
 */
export type ManuscriptSort = 'new' | 'old' | 'play' | 'praise'

/**
 * 按媒体类型分页加载当前登录会员的稿件（我的-稿件管理）
 *
 * 分页口径差异：new/old 用ID游标（beginMediaId），play/praise 没有单调游标，用 offset 翻页；
 * 两者都传时后端按 sort 只认其中一个，前端不必自己判断。
 *
 * @param mediaType 媒体类型，0-视频；1-音频
 * @param beginMediaId 游标：上一页最后一条的稿件ID，首屏传 0
 * @param pageSize 分页大小
 * @param keyword 标题关键词，空串不过滤
 * @param sort 排序口径
 * @param offset 偏移量：仅 play/praise 排序使用，首屏传 0
 * @param status 状态：1-已发布（不含仍在审核的）；2-草稿；3-上传中；4-审核中（虚拟态，按作品机审状态折算）；不传表示不限（只排除已删除）
 */
export async function useLoadMemberManuscript(mediaType: number,
                                              beginMediaId: number | string,
                                              pageSize: number,
                                              keyword = '',
                                              sort: ManuscriptSort = 'new',
                                              offset = 0,
                                              status?: number) {
    const params: Record<string, any> = {
        mediaType: mediaType,
        beginMediaId: beginMediaId,
        pageSize: pageSize,
        keyword: keyword,
        sort: sort,
        offset: offset,
    };
    if (status != null) {
        params.status = status;
    }
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript[],
    }>("/member_api/member/manuscript/loadByType", params);
}

/**
 * 稿件数据概览（总数/音频数/视频数/累计播放/评论/点赞）
 *
 * 后端是 DB 全量聚合，别用列表分页累加，否则没翻到的页会少算。
 * 返回 CommonResult.data = MemberManuscriptStat
 */
export interface MemberManuscriptStat {
    /** 稿件总数（音频 + 视频） */
    totalCount: number
    /** 音频稿件数 */
    audioCount: number
    /** 视频稿件数 */
    videoCount: number
    /** 累计播放量 */
    totalPlay: number
    /** 累计评论数 */
    totalComment: number
    /** 累计点赞数 */
    totalPraised: number
}

/**
 * 批量查自己作品的机审状态（稿件列表用来区分"已发布"和"审核中"）。
 *
 * 稿件表只有 1/2/3 三态，真正的审核进度在创作中心作品 crms_media.audit_status：
 * 发布后作品先进入"审核中"，机审通过才算真正上架，机审驳回转人工复审。
 * 一次只查当前列表里已发布稿件的作品ID，别逐条打接口。
 *
 * @param mediaIds 作品ID（创作中心作品ID，即稿件上的 mediaId）
 * @returns data 为 { 作品ID: 机审状态 }，查不到的作品不会出现在结果里
 */
export async function useMediaAuditStatusByIds(mediaIds: Array<string | number>) {
    return await http.get<{
        code: number,
        message: string,
        data: Record<string, number>,
    }>("/creation_api/media/creation/auditStatus", {
        mediaIds: mediaIds.join(","),
    });
}

export async function useQueryMemberManuscriptStat(status?: number) {
    const params: Record<string, any> = {};
    if (status != null) {
        params.status = status;
    }
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscriptStat,
    }>("/member_api/member/manuscript/stat", params);
}

/**
 * 修改稿件信息（标题 / 简介），仅本人稿件
 *
 * 走 query 参数而不是请求体：后端是 @RequestParam 绑定，axios 这里发的是 JSON body。
 * description 传 null 表示不改，传空串表示清空。
 */
export async function useUpdateMemberManuscript(mediaId: string,
                                                title: string,
                                                description: string | null) {
    const query = new URLSearchParams({
        mediaId: String(mediaId),
        title: title,
    });
    if (description !== null) {
        query.set('description', description);
    }
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/manuscript/update?" + query.toString());
}

/**
 * 保存草稿/上传中稿件：新建时 id 传空，后端返回新稿件ID；续编辑传同一个 id 更新原记录。
 *
 * 稿件管理的三态共用一条数据：选中文件时 status=3，上传完成后 status=2，
 * 发布时再由 publish 接口改成 1 并绑定 mediaId，全程不新建稿件。
 */
export async function useSaveMemberManuscriptDraft(draft: MemberManuscriptDraft) {
    return await http.post<{
        code: number,
        message: string,
        data: number | string,
    }>("/member_api/member/manuscript/saveDraft", draft);
}

/**
 * 发布稿件：同一条稿件由草稿/上传中改为已发布，并绑定创作中心作品ID。
 *
 * @param manuscriptId 稿件ID（ drafts 返回的 id）
 * @param mediaId      创作中心作品ID（creation/add 返回的 id）
 * @param draft        发布时的最新字段快照
 */
export async function usePublishMemberManuscript(manuscriptId: number | string,
                                                 mediaId: number | string,
                                                 draft: MemberManuscriptDraft) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/manuscript/publish", {
        ...draft,
        id: manuscriptId,
        mediaId: mediaId,
    });
}

/**
 * 查询本人稿件（含草稿/上传中），供上传页按 manuscriptId 回填续编辑数据。
 * 公开详情页仍走 useQueryMemberManuscript（只看已发布），不要用本接口替代。
 */
export async function useQueryOwnMemberManuscript(manuscriptId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript | null,
    }>("/member_api/member/manuscript/ownItem", {manuscriptId: manuscriptId});
}

/**
 * 专辑详情页加载「当前登录人」在该专辑下的草稿/上传中稿件。
 *
 * 后端按 memberId（网关注入）+ albumId 隔离：访客查不到作者草稿，只有本人能看到自己的草稿。
 */
export async function useLoadManuscriptDraftsByAlbum(albumId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript[],
    }>("/member_api/member/manuscript/draftsByAlbum", {albumId: albumId});
}

/**
 * 批量删除稿件（软删除，仅本人稿件；单次上限 50 条）
 *
 * 返回实际删除条数：他人/已删除的稿件不会被计入，重复调用返回 0。
 */
export async function useBatchDeleteMemberManuscript(mediaIds: Array<string | number>) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/member_api/member/manuscript/batchDelete", mediaIds.map((id) => Number(id)));
}

/**
 * 稿件明细（稿件管理-作品详情）
 *
 * @param creatorMemberId 稿件归属会员ID
 * @param mediaId 稿件ID
 */
export async function useQueryMemberManuscript(creatorMemberId: string, mediaId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript | null,
    }>("/member_api/member/manuscript/getItem", {
        creatorMemberId: creatorMemberId,
        mediaId: mediaId,
    });
}

/**
 * 删除稿件（软删除，仅能删除本人稿件）
 *
 * @param mediaId 稿件ID
 */
export async function useDeleteMemberManuscript(mediaId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/manuscript/delete?mediaId=" + mediaId);
}

/**
 * 游标加载我的收藏列表
 *
 * @param beginFavoriteId 游标：上一页最后一条收藏记录ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useListFavorites(beginFavoriteId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaFavorite[],
    }>("/creation_api/video/favorites/list", {
        beginFavoriteId: beginFavoriteId,
        pageSize: pageSize,
    });
}

/**
 * 取消收藏
 *
 * @param mediaId 媒体ID
 */
export async function useCancelFavorite(mediaId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/favorites/cancel?mediaId=" + mediaId);
}

/**
 * 添加收藏
 *
 * @param mediaId 媒体ID
 */
export async function useAddFavorite(mediaId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/favorites/add?mediaId=" + mediaId);
}

/**
 * 当前用户是否已收藏该媒体
 *
 * @param mediaId 媒体ID
 */
export async function useIsFavorite(mediaId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/favorites/isFavorites", {mediaId: mediaId});
}
