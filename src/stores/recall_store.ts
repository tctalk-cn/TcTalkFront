import {defineStore} from "pinia";
import {
    useRecommendForUser,
    useSuddenPopularRecommend,
    useGuessYouLikeRecommend,
    useAlbumSimilarRecommend,
    useHomeFeed
} from "@/api/recall/recall_for_album_api.ts";
import {withEmptyFallback} from "@/utils/request_fallback.ts";
import {createTraceId, setBehaviorAttribution} from "@/utils/behavior_tracking.ts";

/** 召回数据 Store：接口失败时降级为空列表，保持页面结构可用 */
export const useRecallStore = defineStore({
    id: "recall",
    state: () => ({}),
    actions: {
        /** 专属推荐：excludeAlbums=已展示的专辑（去重），batch=批次号（首屏 0） */
        async recommendForUserTopK(topK: number, excludeAlbums: Array<string | number> = [], batch = 0) {
            return withEmptyFallback(async () => {
                const {data} = await useRecommendForUser(topK, excludeAlbums, batch);
                return data;
            }, () => [] as any[]);
        },
        async suddenPopularRecommend(topK: number) {
            return withEmptyFallback(async () => {
                const {data} = await useSuddenPopularRecommend(topK);
                return data;
            }, () => [] as any[]);
        },
        async guessYouLikeRecommend(topK: number, excludeAlbums: Array<string>) {
            return withEmptyFallback(async () => {
                const {data} = await useGuessYouLikeRecommend(topK, excludeAlbums);
                return data;
            }, () => [] as any[]);
        },
        async similarRecommend(creatorMemberId: string, albumId: string, pageNum = 1, pageSize = 6) {
            return withEmptyFallback(async () => {
                const {data} = await useAlbumSimilarRecommend(creatorMemberId, albumId, pageNum, pageSize);
                return data?.list || [];
            }, () => [] as any[]);
        },
        async homeFeed(topK = 9, city?: string) {
            const data = await withEmptyFallback(async () => {
                const {data} = await useHomeFeed(topK, city);
                return data;
            }, () => ({
                // 失败时仍给一个 traceId，行为埋点不会因为空值断链
                traceId: createTraceId(),
                experimentId: '',
                personal: [] as any[],
                suddenPopular: [] as any[],
                guessYouLike: [] as any[],
                explore: [] as any[],
                mixedFeed: [] as any[],
                // 同城召回失败时返回空，前端自然隐藏「同城热门」区块
                local: [] as any[],
                localSource: 'empty',
                localCity: city || '',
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
