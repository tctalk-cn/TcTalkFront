import {defineStore} from "pinia";
import type {SearchSuggest} from "@/models/search";
import {
    useSearchHotDetail,
    useSuggestSearch,
    useSearchByKeyword,
    useRealSearchByKeyword,
    useBestSearchByKeyword,
} from "@/api/recommend/hot_search_api";
import {useRecentlySearchLog} from "@/api/recommend/search_history_api.ts";
import {useClearSearchLog} from "@/api/member/search_history_api.ts";
import {useSearchSuggest} from "@/api/recommend/recommend_api.ts";
import {withEmptyFallback} from "@/utils/request_fallback.ts";

export const useSearchStore = defineStore("search", {
        state: () => {
            return {
                showSearchView: false,
                searchKeyword: '',
                suggestData: {} as SearchSuggest,
            }
        },
        getters: {
            showHot: state => {
                return state.searchKeyword == ''
            }
        },
        actions: {
            async suggest() {
                this.suggestData = await useSearchSuggest(this.searchKeyword)
            },
            // 获取个性化相关专辑
            async searchHotDetail(keyword: string, channelId: string) {
                return withEmptyFallback(
                    async () => (await useSearchHotDetail(keyword, channelId, 10)).data,
                    () => [] as any[],
                );
            },
            async recentlySearchLog() {
                return withEmptyFallback(
                    async () => (await useRecentlySearchLog()).data,
                    () => [] as string[],
                );
            },
            async suggestSearch(keyword: string, channelId: string) {
                return withEmptyFallback(
                    async () => (await useSuggestSearch(keyword, channelId, 10)).data,
                    () => [] as string[],
                );
            },
            async searchByKeyword(keyword: string, channelId: string) {
                return withEmptyFallback(
                    async () => (await useSearchByKeyword(keyword, channelId, 15)).data,
                    () => [] as any[],
                );
            },
            async clearSearchLog() {
                try {
                    const {data} = await useClearSearchLog();
                    return data;
                } catch {
                    return null;
                }
            },
            async realSearchByKeyword(keyword: string, channelId: string, pageNum: number, pageSize: number) {
                const page = await this.realSearchPage(keyword, channelId, pageNum, pageSize);
                return (page as any)?.list || [];
            },
            /**
             * 搜专辑并返回整页（含 total）。
             *
             * 搜索结果页要展示"专辑（12）"这类命中数，并据此判断默认落在哪个维度，
             * 只拿 list 拿不到总数，所以单独留一个返回整页的入口。
             */
            async realSearchPage(keyword: string, channelId: string, pageNum: number, pageSize: number) {
                return await withEmptyFallback(
                    async () => (await useRealSearchByKeyword(keyword, channelId, pageNum, pageSize)).data,
                    // 与分页响应同结构，调用方拿 page.list 不会拿到 undefined
                    () => ({list: [] as any[], total: 0, pageNum, pageSize}),
                );
            },
            async bestSearchByKeyword(keyword: string, channelId: string) {
                return withEmptyFallback(
                    async () => (await useBestSearchByKeyword(keyword, channelId)).data,
                    // 无最佳匹配时返回 null，调用方按 falsy 分支处理（不会误跳到专辑详情）
                    () => null as any,
                );
            },
        }
    }
)
