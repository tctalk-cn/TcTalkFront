import http from "@/utils/http.ts";
import {VideoData, VideoDataCreator} from "@/models/video.ts";
import {CommonPage} from "@/models/common_page.ts";
import {MediaData} from "@/models/media.ts";
import {MediaSummary} from "@/models/media_summary.ts";

/**
 * 上传音视频源文件（视频和音频共用同一个接口）
 *
 * @param formData FormData，字段名 file
 * @param onProgress 上传进度回调，进度百分比由调用方自己算；不传就只有 loading
 */
export async function useUploadVideo(formData: FormData, onProgress?: (percent: number) => void) {
    return await http.upload<{
        data: {
            /** 对象路径（桶名/object key，不含域名）：只用于回传给发布/草稿接口入库，不能当播放地址 */
            objectKey: string,
            /** 受鉴权的播放地址（本站代理 + 短时效票据），播放一律用它 */
            playUrl?: string,
            height: number,
            width: number,
            sizeInBytes: number,
            durationInSec: number,
        },
    }>("/creation_api/media/creation/uploadVideo", formData, {
        onUploadProgress: (event) => {
            if (!onProgress || !event.total) return;
            onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        },
    });
}

export async function useUploadCover(formData: FormData) {
    return await http.upload<{
        data: string,
    }>("/creation_api/media/creation/uploadCover", formData);
}

export async function useVideoCreator(videoData: VideoDataCreator) {
    return await http.post<{
        code: number,
        message: string,
        // 后端返回 crms_media.id，回写稿件的 mediaId；重新编辑发布时按它更新同一作品
        data: number | string,
    }>("/creation_api/media/creation/add", videoData);
}

/**
 * 重新编辑已发布作品后发布：按 mediaId 更新原作品，不再新建一条 crms_media。
 */
export async function useUpdateCreationMedia(videoData: VideoDataCreator & { id: number | string }) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/media/creation/update", videoData);
}

/**
 * 已发布作品改可见范围（公开 / 仅自己可见 / 仅好友可见）。
 *
 * 不走 /creation/update：那条接口会把作品重置成"审核中 + 仅自己可见"并重新提交机审，
 * 作者只想下线或放开可见性时会被莫名拉进审核队列。这里只改 permissions。
 *
 * @param mediaId     创作中心作品ID（稿件上的 mediaId）
 * @param permissions 0-公开 / 1-仅自己可见 / 2-仅好友可见
 * @returns data=true 表示已生效；审核中的作品改回公开会被后端拒绝，返回 false
 */
export async function useUpdateMediaVisibility(mediaId: string, permissions: number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/media/creation/updateVisibility?mediaId=" + mediaId + "&permissions=" + permissions);
}

export async function useMemberWorks(pageNum: number, pageSize: number, memberId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<VideoData>,
    }>("/creation_api/media/creation/list", {pageNum: pageNum, pageSize: pageSize, memberId: memberId});
}


export async function useQueryMediaById(creatorMemberId: string, mediaId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaData,
    }>("/creation_api/media/creation/getAuthorWorksForViewer", {creatorMemberId: creatorMemberId, mediaId: mediaId});
}

export async function useIncrPlayCount(mediaId: number) {
    return await http.get<{
        code: number,
        message: string,
        data: any,
    }>("/creation_api/media/creation/incrPlayCount", {mediaId: mediaId});
}


export async function useListMediaByAlbum(albumId: string, beginMediaId: string, pageSize: number, mediaType: number) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<MediaData>,
    }>("/creation_api/media/creation/loadByAlbum", {
        albumId: albumId,
        beginMediaId: beginMediaId,
        pageSize: pageSize,
        mediaType: mediaType
    });
}

export async function usePin2Top(albumId: string, mediaId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<Boolean>,
    }>("/creation_api/media/creation/pin2Top", {
        albumId: albumId,
        mediaId: mediaId,
    });
}

export async function useDeleteMediaById(mediaId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: MediaData,
    }>("/creation_api/media/creation/delete?mediaId=" + mediaId);
}

/**
 * 作品回收站列表：作者本人已删除的作品（含 deleteTime / remainDays）
 */
export async function useMediaRecycleList(pageNum = 1, pageSize = 20) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaData[],
    }>("/creation_api/media/creation/recycle/list", {pageNum: pageNum, pageSize: pageSize});
}

/**
 * 从回收站恢复作品
 */
export async function useRestoreRecycleMedia(mediaId: string | number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/media/creation/recycle/restore?mediaId=" + mediaId);
}

/**
 * 在回收站里立即彻底删除作品（不可恢复）
 */
export async function usePurgeRecycleMedia(mediaId: string | number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/media/creation/recycle/purge?mediaId=" + mediaId);
}

export async function useLatest7DayPlayStats(creatorMemberId: string, albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaSummary,
    }>("/creation_api/media/play/latest7DayPlayStats?creatorMemberId=" + creatorMemberId + "&albumId=" + albumId);
}

export async function useYesterdayPlayStats(creatorMemberId: string, albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaSummary,
    }>("/creation_api/media/play/yesterdayPlayStats?creatorMemberId=" + creatorMemberId + "&albumId=" + albumId);
}

export async function useLatest30DayPlayStats(creatorMemberId: string, albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaSummary,
    }>("/creation_api/media/play/latest30DayPlayStats?creatorMemberId=" + creatorMemberId + "&albumId=" + albumId);
}

export async function useLatestOneYearDayPlayStats(creatorMemberId: string, albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaSummary,
    }>("/creation_api/media/play/latestYearPlayStats?creatorMemberId=" + creatorMemberId + "&albumId=" + albumId);
}

export async function useProxyM3u8(mediaId: string, creatorMemberId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: string,
    }>("/creation_api/hls/parser/"+mediaId+"/"+creatorMemberId+"/index.m3u8");
}

/**
 * 上报在听心跳并返回当前音频在听人数。
 * 登录态由网关注入 memberId；未登录传稳定匿名设备标识，避免匿名访客被并成一人。
 */
export async function reportOnlineHeartbeat(mediaId: string, anonymousId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/media/play/online", {mediaId, anonymousId});
}