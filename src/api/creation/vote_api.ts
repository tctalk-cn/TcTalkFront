import http from "@/utils/http.ts";

/**
 * 投票选项票数
 */
export interface VoteOptionStat {
    /** 选项编码：GREAT / NEXT / USEFUL */
    optionKey: string;
    /** 选项文案 */
    label: string;
    /** 票数 */
    count: number;
    /** 占比（%） */
    ratio: number;
}

/**
 * 作品投票统计
 */
export interface MediaVoteStat {
    mediaId: number;
    albumId: number;
    /** 累计票数 */
    totalCount: number;
    /** 今日票数 */
    todayCount: number;
    /** 当前用户今天是否已投 */
    todayVoted: boolean;
    /** 当前用户今天投的选项，未投为 null */
    myOptionKey?: string | null;
    options: VoteOptionStat[];
}

/**
 * 我投过的票（用户中心「我的投票」）
 */
export interface MyVoteRecord {
    id: number;
    mediaId: number;
    mediaTitle: string;
    coverUrl: string;
    albumId: number;
    albumName: string;
    creatorMemberId: number;
    optionKey: string;
    optionLabel: string;
    voteDate: string;
    createTime: string;
}

/**
 * 查询作品投票统计（未登录也能查，只是不带“我的选择”）
 */
export async function useVoteStat(mediaId: string | number, albumId?: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: MediaVoteStat
    }>("/creation_api/creation/vote/stat", {mediaId, albumId: albumId || undefined});
}

/**
 * 提交投票：后端限制同一用户对同一作品一天只能投一次
 */
export async function useSubmitVote(params: {
    mediaId: string | number,
    albumId?: string | number,
    creatorMemberId: string | number,
    optionKey: string,
}) {
    return await http.post<{
        code: string,
        message: string,
        data: MediaVoteStat
    }>("/creation_api/creation/vote/submit", params);
}

/**
 * 我的投票（分页）
 */
export async function useMyVotes(pageNum = 1, pageSize = 10) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            pageNum: number,
            pageSize: number,
            total: number,
            list: MyVoteRecord[],
        },
    }>("/creation_api/creation/vote/my", {pageNum, pageSize});
}

/**
 * 某个专辑的投票概览（创作中心-专辑数据的「互动数据」）
 */
export async function useAlbumVoteStat(albumId: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            totalCount: number,
            todayCount: number,
            voterCount: number,
            options: VoteOptionStat[],
        },
    }>("/creation_api/creation/vote/albumStat", {albumId});
}

/**
 * 作者收到的投票概览（创作中心-专辑数据）
 */export async function useReceivedVotes(creatorMemberId: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            totalCount: number,
            todayCount: number,
            voterCount: number,
            options: VoteOptionStat[],
        },
    }>("/creation_api/creation/vote/received", {creatorMemberId});
}

/**
 * 作者按专辑聚合的投票数据（创作中心-专辑数据表格）
 */
export async function useReceivedVotesByAlbum(creatorMemberId: string | number) {
    return await http.get<{
        code: string,
        message: string,
        data: Array<{
            albumId: number,
            albumName: string,
            voteCount: number,
            todayCount: number,
            voterCount: number,
        }>
    }>("/creation_api/creation/vote/received/albums", {creatorMemberId});
}
