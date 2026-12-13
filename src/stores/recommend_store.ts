import {defineStore} from "pinia";
import {useListListenHistory} from "@/api/member/listen_history_api.ts";
import {useLoadAlbumSubscriptions} from "@/api/creation/album_subscription_api.ts";
import {
    useChildhoodAlbums,
    usePersonalRecommendAlbums,
    useChildrenRecommendAlbums,
    useHottestFreeReviewsRecommendAlbums,
    useLatestHotRecommendAlbums, useMostPositiveReviewsRecommendAlbums,
    useMusicRecommendAlbums,
    usePopularRecommendAlbums,
    useGuessYouLikeRecommendAlbums,
    useFinishedNovelRecommendAlbums,
    useHitFreeNovelRecommendAlbums,
    useHotNovelRecommendAlbums,
    useGuessYouLikeNovelRecommendAlbums,
    useGuessYouLikeChildrenRecommendAlbums
} from "@/api/recommend/recommend_api.ts";
import {withEmptyFallback} from "@/utils/request_fallback.ts";

/**
 * 推荐数据 Store。
 *
 * 所有请求统一走 withEmptyFallback：接口超时或未登录时降级为空数组，
 * 调用方不必再判空，页面拿到的结构与真实返回一致。
 */
export const useRecommendStore = defineStore({
    id: "recommend",
    state: () => ({}),
    actions: {
        async listListenHistory(toHistoryId: string, pageSize: number) {
            return withEmptyFallback(async () => {
                const {data} = await useListListenHistory(toHistoryId, pageSize);
                return data.list;
            }, () => [] as any[]);
        },
        async listAlbumSubscriptions(toAlbumSubscriptionId: string, pageSize: number) {
            return withEmptyFallback(async () => {
                const {data} = await useLoadAlbumSubscriptions(toAlbumSubscriptionId, pageSize);
                return Array.isArray(data) ? data : [];
            }, () => [] as any[]);
        },
        async childhoodAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useChildhoodAlbums(1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async personalRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await usePersonalRecommendAlbums(1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async childrenRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useChildrenRecommendAlbums(1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async musicRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useMusicRecommendAlbums(1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async popularRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await usePopularRecommendAlbums(null, 1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async latestHotRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useLatestHotRecommendAlbums(null, 1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async mostPositiveReviewsRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useMostPositiveReviewsRecommendAlbums(1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async hottestFreeReviewsRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useHottestFreeReviewsRecommendAlbums(1, 10);
                return data.list;
            }, () => [] as any[]);
        },
        async guessYouLikeRecommendAlbums(pageNum: number, pageSize: number) {
            return withEmptyFallback(async () => {
                const {data} = await useGuessYouLikeRecommendAlbums(pageNum, pageSize);
                return data.list;
            }, () => [] as any[]);
        },
        async finishedNovelRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useFinishedNovelRecommendAlbums(1, 6);
                return data.list;
            }, () => [] as any[]);
        },
        async hitFreeNovelRecommendAlbums() {
            return withEmptyFallback(async () => {
                const {data} = await useHitFreeNovelRecommendAlbums(1, 6);
                return data.list;
            }, () => [] as any[]);
        },
        async hotNovelRecommendAlbums(filterAttributeValId: string) {
            return withEmptyFallback(async () => {
                const {data} = await useHotNovelRecommendAlbums(filterAttributeValId, 1, 6);
                return data.list;
            }, () => [] as any[]);
        },
        async guessYouLikeNovelRecommendAlbums(pageNum: number, pageSize: number,
                                               sortType: number, filterType: number, novelType: number,
                                               preachingType: number, paidType: number, finishedType: number,
                                               newNovel: number) {
            return withEmptyFallback(async () => {
                const {data} = await useGuessYouLikeNovelRecommendAlbums(pageNum, pageSize,
                    sortType, filterType, novelType, preachingType, paidType, finishedType, newNovel);
                return data.list;
            }, () => [] as any[]);
        },
        async guessYouLikeChildrenRecommendAlbums(channelId: string, pageNum: number, pageSize: number,
                                                  sortType: number, filterType: number, novelType: number,
                                                  preachingType: number, paidType: number, finishedType: number,
                                                  newNovel: number) {
            return withEmptyFallback(async () => {
                const {data} = await useGuessYouLikeChildrenRecommendAlbums(channelId, pageNum, pageSize,
                    sortType, filterType, novelType, preachingType, paidType, finishedType, newNovel);
                return data.list;
            }, () => [] as any[]);
        },
    }
});
