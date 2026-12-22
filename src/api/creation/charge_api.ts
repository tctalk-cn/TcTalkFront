import http from "@/utils/http.ts";
import {AlbumAccess, AlbumChargeConfig, AlbumPlayAuth, ChargeQualification, MyCourse} from "@/models/charge.ts";

/**
 * 查询创作者收费资格
 */
export async function useChargeQualification() {
    return await http.get<{
        code: number;
        message: string;
        data: ChargeQualification;
    }>("/creation_api/album/charge/qualification");
}

/**
 * 查询专辑收费配置
 */
export async function useChargeConfig(albumId: string) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumChargeConfig;
    }>("/creation_api/album/charge/config", {albumId: albumId});
}

/**
 * 保存专辑收费配置
 */
export async function useSaveChargeConfig(config: AlbumChargeConfig) {
    return await http.post<{
        code: number;
        message: string;
        data: AlbumChargeConfig;
    }>("/creation_api/album/charge/config", config);
}

/**
 * 专辑收费概览：付费标识、价格、试听说明、当前用户是否已解锁
 */
export async function useAlbumAccess(albumId: string | number) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumAccess;
    }>("/creation_api/album/charge/access", {albumId: albumId});
}

/**
 * 播放鉴权
 */
export async function usePlayAuth(albumId: string, mediaId: string) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumPlayAuth;
    }>("/creation_api/album/charge/playAuth", {albumId: albumId, mediaId: mediaId});
}

/**
 * 我的课程（已购）——游标分页，beginId 传上一页最后一条的 entitlementId，首屏传 0
 */
export async function useLoadMyCourses(pageSize: number, beginId: number | string) {
    return await http.get<{
        code: number;
        message: string;
        data: MyCourse[];
    }>("/creation_api/album/charge/myCourses", {pageSize: pageSize, beginId: beginId});
}