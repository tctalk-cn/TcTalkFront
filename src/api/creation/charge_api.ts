import http from "@/utils/http.ts";
import {AlbumChargeConfig, AlbumPlayAuth, ChargeQualification} from "@/models/charge.ts";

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
 * 播放鉴权
 */
export async function usePlayAuth(albumId: string, mediaId: string) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumPlayAuth;
    }>("/creation_api/album/charge/playAuth", {albumId: albumId, mediaId: mediaId});
}