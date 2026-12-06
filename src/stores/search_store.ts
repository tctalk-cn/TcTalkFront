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
import {withDemo, demoHotSearch, demoSuggestWords, demoSearchAlbums} from "@/mocks/home_mock.ts";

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
                return withDemo(
                    async () => (await useSearchHotDetail(keyword, channelId, 10)).data,
                    demoHotSearch,
                );
            },
            async recentlySearchLog() {
                return withDemo(
                    async () => (await useRecentlySearchLog()).data,
                    () => [] as string[],
                );
            },
            async suggestSearch(keyword: string, channelId: string) {
                return withDemo(
                    async () => (await useSuggestSearch(keyword, channelId, 10)).data,
                    demoSuggestWords,
                );
            },
            async searchByKeyword(keyword: string, channelId: string) {
                return withDemo(
                    async () => (await useSearchByKeyword(keyword, channelId, 15)).data,
                    () => demoSearchAlbums(keyword, 1, 15).list,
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
                const page = await withDemo(
                    async () => (await useRealSearchByKeyword(keyword, channelId, pageNum, pageSize)).data,
                    () => demoSearchAlbums(keyword, pageNum, pageSize),
                );
                return (page as any)?.list || [];
            },
            async bestSearchByKeyword(keyword: string, channelId: string) {
                return withDemo(
                    async () => (await useBestSearchByKeyword(keyword, channelId)).data,
                    () => demoSearchAlbums(keyword, 1, 1).list[0],
                );
            },
        }
    }
)
