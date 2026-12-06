import {defineStore} from "pinia";
import {
    useRecommendForUser,
    useSuddenPopularRecommend,
    useGuessYouLikeRecommend,
    useAlbumSimilarRecommend,
    useHomeFeed
} from "@/api/recall/recall_for_album_api.ts";
import {demoRecallAlbums, withDemo} from "@/mocks/home_mock.ts";
import {createTraceId, setBehaviorAttribution} from "@/utils/behavior_tracking.ts";

/** 召回数据 Store：开发环境下接口失败时降级为演示数据 */
export const useRecallStore = defineStore({
    id: "recall",
    state: () => ({}),
    actions: {
        async recommendForUserTopK(topK: number) {
            return withDemo(async () => {
                const {data} = await useRecommendForUser(topK);
                return data;
            }, () => demoRecallAlbums(topK, 0));
        },
        async suddenPopularRecommend(topK: number) {
            return withDemo(async () => {
                const {data} = await useSuddenPopularRecommend(topK);
                return data;
            }, () => demoRecallAlbums(topK, 6));
        },
        async guessYouLikeRecommend(topK: number, excludeAlbums: Array<string>) {
            return withDemo(async () => {
                const {data} = await useGuessYouLikeRecommend(topK, excludeAlbums);
                return data;
            }, () => demoRecallAlbums(topK, 12));
        },
        async similarRecommend(creatorMemberId: string, albumId: string, pageNum = 1, pageSize = 6) {
            return withDemo(async () => {
                const {data} = await useAlbumSimilarRecommend(creatorMemberId, albumId, pageNum, pageSize);
                return data?.list || [];
            }, () => demoRecallAlbums(pageSize, 18));
        },
        async homeFeed(topK = 9) {
            const data = await withDemo(async () => {
                const {data} = await useHomeFeed(topK);
                return data;
            }, () => ({
                traceId: createTraceId(),
                experimentId: "demo",
                personal: demoRecallAlbums(topK, 0),
                suddenPopular: demoRecallAlbums(topK, 6),
                guessYouLike: demoRecallAlbums(topK, 12),
                explore: demoRecallAlbums(Math.max(2, Math.floor(topK / 3)), 18),
                mixedFeed: demoRecallAlbums(topK * 2, 0),
            }));
            setBehaviorAttribution({
                traceId: data.traceId || createTraceId(),
                experimentId: data.experimentId,
                bucket: data.bucket,
                scene: "home",
            });
            return data;
        },
    }
});
