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
import {demoAlbums, demoHistories, demoSubscriptions, withDemo} from "@/mocks/home_mock.ts";

/**
 * 推荐数据 Store。
 * 所有请求统一走 withDemo：开发环境接口不可用时自动降级为演示数据，
 * 生产环境保持原行为（异常继续抛出，由调用方处理）。
 */
export const useRecommendStore = defineStore({
    id: "recommend",
    state: () => ({}),
    actions: {
        async listListenHistory(toHistoryId: string, pageSize: number) {
            return withDemo(async () => {
                const {data} = await useListListenHistory(toHistoryId, pageSize);
                return data.list;
            }, () => demoHistories.slice(0, pageSize));
        },
        async listAlbumSubscriptions(toAlbumSubscriptionId: string, pageSize: number) {
            return withDemo(async () => {
                const {data} = await useLoadAlbumSubscriptions(toAlbumSubscriptionId, pageSize);
                return Array.isArray(data) ? data : [];
            }, () => demoSubscriptions.slice(0, pageSize));
        },
        async childhoodAlbums() {
            return withDemo(async () => {
                const {data} = await useChildhoodAlbums(1, 10);
                return data.list;
            }, () => demoAlbums(10).slice(2, 10));
        },
        async personalRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await usePersonalRecommendAlbums(1, 10);
                return data.list;
            }, () => demoAlbums(10, 'personal'));
        },
        async childrenRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useChildrenRecommendAlbums(1, 10);
                return data.list;
            }, () => demoAlbums(8, 'children'));
        },
        async musicRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useMusicRecommendAlbums(1, 10);
                return data.list;
            }, () => demoAlbums(8, 'music'));
        },
        async popularRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await usePopularRecommendAlbums(null, 1, 10);
                return data.list;
            }, () => demoAlbums(8, 'popular'));
        },
        async latestHotRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useLatestHotRecommendAlbums(null, 1, 10);
                return data.list;
            }, () => demoAlbums(8, 'hot'));
        },
        async mostPositiveReviewsRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useMostPositiveReviewsRecommendAlbums(1, 10);
                return data.list;
            }, () => demoAlbums(8, 'good'));
        },
        async hottestFreeReviewsRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useHottestFreeReviewsRecommendAlbums(1, 10);
                return data.list;
            }, () => demoAlbums(8, 'free'));
        },
        async guessYouLikeRecommendAlbums(pageNum: number, pageSize: number) {
            return withDemo(async () => {
                const {data} = await useGuessYouLikeRecommendAlbums(pageNum, pageSize);
                return data.list;
            }, () => {
                const start = Math.max(0, (pageNum - 1) * pageSize);
                const all = demoAlbums(60, 'feed');
                return start >= all.length ? [] : all.slice(start, start + pageSize);
            });
        },
        async finishedNovelRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useFinishedNovelRecommendAlbums(1, 6);
                return data.list;
            }, () => demoAlbums(6, 'finished'));
        },
        async hitFreeNovelRecommendAlbums() {
            return withDemo(async () => {
                const {data} = await useHitFreeNovelRecommendAlbums(1, 6);
                return data.list;
            }, () => demoAlbums(6, 'free-novel'));
        },
        async hotNovelRecommendAlbums(filterAttributeValId: string) {
            return withDemo(async () => {
                const {data} = await useHotNovelRecommendAlbums(filterAttributeValId, 1, 6);
                return data.list;
            }, () => demoAlbums(6, 'hot-novel'));
        },
        async guessYouLikeNovelRecommendAlbums(pageNum: number, pageSize: number,
                                               sortType: number, filterType: number, novelType: number,
                                               preachingType: number, paidType: number, finishedType: number,
                                               newNovel: number) {
            return withDemo(async () => {
                const {data} = await useGuessYouLikeNovelRecommendAlbums(pageNum, pageSize,
                    sortType, filterType, novelType, preachingType, paidType, finishedType, newNovel);
                return data.list;
            }, () => demoAlbums(pageSize, 'novel'));
        },
        async guessYouLikeChildrenRecommendAlbums(channelId: string, pageNum: number, pageSize: number,
                                                  sortType: number, filterType: number, novelType: number,
                                                  preachingType: number, paidType: number, finishedType: number,
                                                  newNovel: number) {
            return withDemo(async () => {
                const {data} = await useGuessYouLikeChildrenRecommendAlbums(channelId, pageNum, pageSize,
                    sortType, filterType, novelType, preachingType, paidType, finishedType, newNovel);
                return data.list;
            }, () => demoAlbums(pageSize, 'children-feed'));
        },
    }
});
