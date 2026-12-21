import http from "@/utils/http.ts";
import {Album} from "@/models/album.ts";
import {AlbumCreator} from "@/models/album.ts";

/**
 * 上传封面
 * @param formData 图片文件
 */
export async function useUploadCover(formData: FormData) {
    return await http.upload<{
        data: string
    }>("/creation_api/album/uploadCover", formData);
}

/**
 * 获取会员的专辑列表
 */
export async function useListMemberAlbums(pageNum: number, pageSize: number) {
    return await http.get<{
        code: number;
        message: string;
        data: Album[]
    }>("/creation_api/album/list", {pageNum: pageNum, pageSize: pageSize});
}

export async function useCreateAlbum(album: AlbumCreator) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/album/add", album);
}

export async function useQueryAlbum(albumCreatorMemberId: string, albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: Album,
    }>("/creation_api/album/query", {albumId: albumId, albumCreatorMemberId: albumCreatorMemberId});
}

/**
 * 按专辑ID批量取专辑摘要（封面/名称/创建者ID）。
 *
 * 收听历史里只存了 albumId，没有创建者ID，走不了 {@link useQueryAlbum}；
 * "继续收听"这类只有专辑ID的场景用这个接口一次性补封面和专辑名。
 *
 * @param albumIds 专辑ID集合，后端一次最多处理 50 个
 */
export async function useQueryAlbumsByIds(albumIds: Array<string | number>) {
    return await http.get<{
        code: number;
        message: string;
        data: Album[];
    }>("/creation_api/album/queryByIds", {albumIds: albumIds.join(",")});
}

export async function useLoadAlbums(beginAlbumId: string, pageSize: number) {    return await http.get<{
        code: number,
        message: string,
        data: Album[],
    }>("/creation_api/album/load", {beginAlbumId: beginAlbumId, pageSize: pageSize});
}

export async function useUpdateAlbum(album: Album) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/album/update", album);
}

export async function useDeleteAlbum(albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: number,
    }>("/creation_api/album/delete", {albumId: albumId});
}

/**
 * 删除专辑前的预览：专辑标题 + 专辑下作品数。
 * 用于二次确认里讲清「删专辑会连带作品一起进回收站」，避免用户以为只删了壳子。
 */
export async function useAlbumDeletePreview(albumId: string | number) {
    return await http.get<{
        code: number,
        message: string,
        data: { title?: string, worksCount?: number | string },
    }>("/creation_api/album/delete/preview", {albumId: albumId});
}

/**
 * 专辑回收站列表（作者本人已删除的专辑，含 deleteTime）
 */
export async function useAlbumRecycleList(pageNum = 1, pageSize = 20) {
    return await http.get<{
        code: number,
        message: string,
        data: Album[],
    }>("/creation_api/album/recycle/list", {pageNum: pageNum, pageSize: pageSize});
}

/**
 * 从回收站恢复专辑（连带恢复专辑下的作品）
 */
export async function useRestoreRecycleAlbum(albumId: string | number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/album/recycle/restore?albumId=" + albumId);
}

/**
 * 在回收站里立即彻底删除专辑（不可恢复）
 */
export async function usePurgeRecycleAlbum(albumId: string | number) {
    return await http.post<{
        code: number,
        message: string,
        data: Record<string, unknown>,
    }>("/creation_api/album/recycle/purge?albumId=" + albumId);
}

export async function useApplyCompleted(albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/album/applyCompleted/" + albumId);
}

/**
 * 查专辑的完结审核态。
 *
 * 为什么要单独查：album.finished 只表示“不再接收新内容”，
 * 但作者和读者需要区分「还在审核」「已确认完结」「被驳回」三种状态，这个结论只在台账里。
 */
export async function useAlbumFinishStatus(albumId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: {
            albumId: string | number,
            /** 0 待审核 1 已通过 2 已驳回 */
            auditStatus: number,
            /** 0 待收尾 1 已收尾（运营内部节奏，作者侧只用来判断是否还需等待） */
            handleStatus?: number,
            rejectReason?: string,
        } | null,
    }>("/creation_api/album/finishStatus/" + albumId);
}

export async function useLoadStreamerOtherAlbums(pageSize: number, albumCreatorMemberId: string, currentAlbumId: string) {
    return await http.get<{
        code: number;
        message: string;
        data: Album[]
    }>("/creation_api/album/loadStreamerOtherAlbums", {
        pageSize: pageSize,
        albumCreatorMemberId: albumCreatorMemberId,
        currentAlbumId: currentAlbumId
    });
}


export async function useQueryLastSelected() {
    return await http.get<{
        code: number,
        message: string,
        data: Album,
    }>("/creation_api/album/queryLastSelected");
}