import http from "@/utils/http.ts";
import {Album} from "@/models/album.ts";

/**
 * 主播（= 专辑创作者）数据。
 * 平台当前没有独立的主播表，主播信息统一从专辑的 creatorMemberId / creatorNickname 聚合，
 * 主播资料再从会员中心按 id 反查。
 */

/**
 * 拉取平台最新的专辑，用于前端按 creatorMemberId 聚合出主播列表
 * @param pageSize 采样条数，越大聚合出的主播越全
 */
export async function useLoadStreamerSourceAlbums(pageSize = 120) {
    return await http.get<{
        code: number;
        message: string;
        data: Album[];
    }>("/creation_api/album/loadForEs", {beginAlbumId: "0", pageSize: pageSize});
}

/**
 * 主播名下的其他专辑（排除当前专辑，当前专辑传 0 表示不排除）
 * @param memberId 主播的会员 id
 * @param pageSize 条数
 */
export async function useLoadStreamerAlbums(memberId: string, pageSize = 12) {
    return await http.get<{
        code: number;
        message: string;
        data: Album[];
    }>("/creation_api/album/loadStreamerOtherAlbums", {
        pageSize: pageSize,
        albumCreatorMemberId: memberId,
        currentAlbumId: "0",
    });
}

/**
 * 主播资料（昵称、头像、签名、粉丝数等）
 * @param memberId 主播的会员 id
 */
export async function useLoadStreamerProfile(memberId: string) {
    return await http.get<{
        code: number;
        message: string;
        data: any;
    }>("/member_api/member/queryMemberById", {memberId: memberId});
}