import http from "@/utils/http.ts";
import type {CreatorTeam, CreatorTeamMember} from "@/models/creator_team.ts";

const BASE = "/creation_api/album/team";

/** 取/建某专辑的创作团队 */
export async function useEnsureTeam(albumId: string | number, teamName?: string) {
    return await http.post<{ code: number; message: string; data: number | string }>(
        `${BASE}/ensure?albumId=${encodeURIComponent(String(albumId))}` +
        (teamName ? `&teamName=${encodeURIComponent(teamName)}` : ""), {});
}

export async function useTeamInfo(teamId: string | number) {
    return await http.get<{ code: number; message: string; data: CreatorTeam }>(`${BASE}/info`, {teamId});
}

/** 团队成员/邀请列表 */
export async function useTeamMembers(teamId: string | number) {
    return await http.get<{ code: number; message: string; data: CreatorTeamMember[] }>(`${BASE}/members`, {teamId});
}

/** 邀请成员（需对方同意）；albumId / remark 用于说明「因什么事邀请」 */
export async function useInviteTeamMember(teamId: string | number, inviteeMemberId: string | number,
                                          albumId?: string | number, remark?: string) {
    let url = `${BASE}/invite?teamId=${encodeURIComponent(String(teamId))}&inviteeMemberId=${encodeURIComponent(String(inviteeMemberId))}`;
    if (albumId != null && albumId !== "") url += `&albumId=${encodeURIComponent(String(albumId))}`;
    if (remark) url += `&remark=${encodeURIComponent(remark)}`;
    return await http.post<{ code: number; message: string; data: boolean }>(url, {});
}

/** 被邀请人处理：accept true/false */
export async function useRespondTeamInvite(teamId: string | number, accept: boolean) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `${BASE}/respond?teamId=${encodeURIComponent(String(teamId))}&accept=${accept}`, {});
}

/** 负责人移除成员 / 撤销邀请 */
export async function useRemoveTeamMember(teamId: string | number, targetMemberId: string | number) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `${BASE}/remove?teamId=${encodeURIComponent(String(teamId))}&targetMemberId=${encodeURIComponent(String(targetMemberId))}`, {});
}

/** 修改团队信息 */
export async function useUpdateTeamInfo(teamId: string | number, teamName?: string, intro?: string) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `${BASE}/updateInfo?teamId=${encodeURIComponent(String(teamId))}` +
        (teamName != null ? `&teamName=${encodeURIComponent(teamName)}` : "") +
        (intro != null ? `&intro=${encodeURIComponent(intro)}` : ""), {});
}

/** 我的邀请列表 */
export async function useMyTeamInvitations(status?: string, limit = 50) {
    return await http.get<{ code: number; message: string; data: CreatorTeamMember[] }>(
        `${BASE}/myInvitations`, {status, limit});
}

/** 我的待处理邀请数（角标） */
export async function useTeamInvitePendingCount() {
    return await http.get<{ code: number; message: string; data: number }>(`${BASE}/pendingCount`);
}
