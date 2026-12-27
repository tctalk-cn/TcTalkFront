import http from "@/utils/http.ts";

/**
 * 取"自己刚上传的文件"的播放地址。
 *
 * 音视频桶已私有化，桶地址（含预签名地址）一旦被复制就能被任意人播放到过期，
 * 也无法按人撤销，所以播放统一走后端代理：
 * 这里拿到的是本站地址 `/creation_api/media/source/stream?t=票据`，
 * 票据由后端按对象归属（上传键 `yyyyMMdd/{memberId}/...`）签发，过期即失效。
 *
 * @param fileUrl 上传接口返回的裸地址（只用于后端定位对象）
 */
export async function useUploadPlayUrl(fileUrl: string) {
    return await http.get<{
        code: number,
        message: string,
        data: string,
    }>("/creation_api/media/creation/uploadPlayUrl", {fileUrl});
}
