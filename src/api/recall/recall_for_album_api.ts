import http from "@/utils/http.ts";

import {AlbumForRecallResp} from "@/models/album.ts";
import {CommonPage} from "@/models/common_page.ts";

export interface HomeFeedData {
  traceId?: string;
  experimentId?: string;
  bucket?: number;
  personal: AlbumForRecallResp[];
  suddenPopular: AlbumForRecallResp[];
  guessYouLike: AlbumForRecallResp[];
  explore: AlbumForRecallResp[];
  mixedFeed: AlbumForRecallResp[];
  /** 同城热门：按 city 召回的本地创作者内容 */
  local?: AlbumForRecallResp[];
  /** 同城召回口径：city / city+province / province / empty */
  localSource?: string;
  /** 本次召回使用的城市（后端归一化后的值） */
  localCity?: string;
}

/**
 * 首页聚合流。
 *
 * city 会带来「同城热门」区块：按创作者所在城市召回本地内容；不传就没有该区块。
 * 城市来自前端定位/会员资料/收货地址的解析结果（useLocationStore）。
 */
export async function useHomeFeed(topK = 9, city?: string) {
    return await http.get<{
        code: number;
        message: string;
        data: HomeFeedData;
    }>("/recall_api/album/recall/homeFeed", city ? {topK, city} : {topK});
}

/**
 * 用户专属推荐
 * @param topK 本批数量
 * @param excludeAlbums 已展示过的专辑ID（换一批时传入，后端保证不重复）
 * @param batch 批次号，首屏 0，之后每次换一批 +1
 */
export async function useRecommendForUser(topK: number, excludeAlbums: Array<string | number> = [], batch = 0) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumForRecallResp[];
    }>("/recall_api/album/recall/recommendForUserTopK/" + topK, {
        excludeAlbums,
        batch,
    });
}

export async function useAlbumSimilarRecommend(albumCreatorMemberId: string, currentAlbumId: string, pageNum: number, pageSize: number) {
    return await http.get<{
        code: number;
        message: string;
        data: CommonPage<AlbumForRecallResp>
    }>("/recall_api/album/recall/similarRecommend", {
        albumCreatorMemberId: albumCreatorMemberId,
        currentAlbumId: currentAlbumId,
        pageNum: pageNum,
        pageSize: pageSize
    });
}

/**
 * 突然爆火欢搜索
 */
export async function useSuddenPopularRecommend(topK: number) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumForRecallResp[];
    }>("/recall_api/album/recall/suddenPopularRecommendTopK/" + topK);
}

/**
 * 突然爆火搜索
 */
export async function useGuessYouLikeRecommend(topK: number, excludeAlbums: Array<string>) {
    return await http.get<{
        code: number;
        message: string;
        data: AlbumForRecallResp[];
    }>("/recall_api/album/recall/guessYouLikeRecommend/" + topK, {
        excludeAlbums: excludeAlbums,
    });
}