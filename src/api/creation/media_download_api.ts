import http from "@/utils/http.ts";

/**
 * 源文件下载申请结果。
 *
 * 源文件（上传的原始 mp3/mp4）在私有桶里，前端不能拼地址直连：
 * 必须由后端校验"作者本人 + 会员身份"后现签一条短时效地址。
 */
export interface MediaDownloadInfo {
    /** 是否放行下载：true 才有 downloadUrl */
    allowed: boolean
    /** 是否因"非会员"被拦：true 时跳购买会员页 */
    needVip?: boolean
    /** 短时效预签名地址（到期即失效） */
    downloadUrl?: string
    /** 建议保存文件名（已带扩展名） */
    fileName?: string
    /** 预签名有效期（秒） */
    expireSeconds?: number
    /** 被拦/失败时的提示文案 */
    message?: string
}

/**
 * 申请作品源文件下载地址（作者本人 + 会员专享）。
 *
 * @param mediaId 作品ID
 */
export async function useMediaDownloadInfo(mediaId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaDownloadInfo,
    }>("/creation_api/media/creation/downloadInfo", {mediaId});
}
