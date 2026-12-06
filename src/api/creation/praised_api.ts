import http from "@/utils/http.ts";

/**
 * 点赞作品
 *
 * @param mediaId 媒体ID
 * @param creatorMemberId 媒体创建者ID
 */
export async function useAddPraised(mediaId: number | string, creatorMemberId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/praised/add?mediaId=" + mediaId + "&creatorMemberId=" + creatorMemberId);
}

/**
 * 取消点赞
 *
 * @param mediaId 媒体ID
 * @param creatorMemberId 媒体创建者ID
 */
export async function useCancelPraised(mediaId: number | string, creatorMemberId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/praised/cancel?mediaId=" + mediaId + "&creatorMemberId=" + creatorMemberId);
}

/**
 * 当前用户是否已点赞该作品
 *
 * @param mediaId 媒体ID
 */
export async function useIsPraised(mediaId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/praised/isPraised", {mediaId: mediaId});
}