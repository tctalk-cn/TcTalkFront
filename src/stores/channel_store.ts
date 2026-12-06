import {defineStore} from "pinia";
import {useListAllChannels} from "@/api/category/channel_api.ts";
import {MediaChannel} from "@/models/media_channel.ts";
import {useListCustomizedChannels} from "@/api/category/customized_channel_api.ts";
import {CustomizedMediaChannel} from "@/models/media_channel.ts";
import {useCreateCustomizedChannels} from "@/api/category/customized_channel_api.ts";
import {CustomizedMediaChannelCreator} from "@/models/media_channel.ts";

/**
 * 频道 Store。
 *
 * 只保存**后端真实频道**（id 为正数）。直播/热点/推荐/会员这 4 个导航频道是前端固定页面，
 * 不是后端频道，定义在 `@/constants/channels.ts`，不进入本 store，也不参与定制持久化
 * （后端 batchCreate 会用 channelId 去 ct_channel 查名称，查不到直接 NPE）。
 */
export const useChannelStore = defineStore({
    id: "channel",
    state: () => ({
        /** 后端全部真实频道（候选） */
        realChannels: [] as MediaChannel[],
        /** 当前用户已定制的真实频道 */
        selectedRealChannels: [] as CustomizedMediaChannel[],
    }),
    actions: {
        // 枚举全部的真实频道
        async listAllChannel() {
            try {
                const res = await useListAllChannels();
                this.realChannels = res.data ?? [];
            } catch (err) {
                console.error("Error fetching channels:", err);
            }
            return this.realChannels;
        },

        // 获取当前用户定制的频道（整体覆盖，避免重复调用时数组累加）
        async listCustomizedChannels() {
            try {
                const res = await useListCustomizedChannels();
                this.selectedRealChannels = res.data ?? [];
            } catch (err) {
                console.error("Error fetching customized channels:", err);
            }
            return this.selectedRealChannels;
        },

        // 创建用户自定义频道
        async createCustomizedChannels(channels: CustomizedMediaChannelCreator[]) {
            const {data} = await useCreateCustomizedChannels(channels);
            return data;
        },
    }
});
