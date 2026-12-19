import {defineStore} from "pinia";
import {useLocationStore} from "@/stores/location_store.ts";
import {shortCityName} from "@/constants/city_location.ts";

/**
 * 评论「IP 属地」的展示方式。
 *
 * 背景：属地是发布评论时后端按 IP 落库的，本机调试/内网 IP 常常拿不到，
 * 库里落的是「匿名」，直接上屏就变成「IP属地：匿名 / 当前IP地址未知」这种破文案。
 * 所以把「显示什么」交给用户自己选，并且把选择记在本地：
 *   ip      —— 尊重原始数据，未知时统一显示「未公开」，不显示后端那串兜底脏值
 *   self    —— 统一显示为当前定位城市（演示/内网环境用，能看出地区）
 *   hidden  —— 整块不渲染
 */
export type CommentLocationMode = 'ip' | 'self' | 'hidden';

/** 后端/历史数据里表示「没拿到属地」的占位值，一律视为未知 */
const UNKNOWN_VALUES = new Set([
    '',
    '匿名',
    '未知',
    '保密',
    '未知地区',
    '当前IP地址未知',
    'IP地址未知',
    'null',
    'undefined',
]);

/** 未知时给一个中性短词，别把后端的兜底文案原样暴露给用户 */
const UNKNOWN_TEXT = '未公开';

/**
 * 属地展示选项：文案直接上屏，desc 用来解释「选了这个会看到什么」，
 * 避免用户以为切到「我的当前位置」是在改别人的真实属地。
 */
export const COMMENT_LOCATION_OPTIONS: Array<{
    value: CommentLocationMode
    name: string
    desc: string
}> = [
    {
        value: 'ip',
        name: '显示真实 IP 属地',
        desc: '按评论发布时的 IP 显示；拿不到的地区统一显示「未公开」',
    },
    {
        value: 'self',
        name: '用我的当前位置显示',
        desc: '所有评论统一显示为当前城市，适合内网/演示环境',
    },
    {
        value: 'hidden',
        name: '不显示属地',
        desc: '评论只保留时间，不展示 IP 属地',
    },
];

export const useCommentLocationStore = defineStore('commentLocation', {
    state: () => ({
        /** 默认尊重原始数据，用户不满意再自己切 */
        mode: 'ip' as CommentLocationMode,
        /**
         * 写评论时是否带上自己的位置。
         * 和 mode 是两个层面：mode 决定「看到的评论怎么显示」，attachLocation 决定「我发出去的评论带不带位置」。
         */
        attachLocation: true,
    }),

    getters: {
        /** 当前选中的选项，弹层里做勾选态 */
        currentOption: (state) => COMMENT_LOCATION_OPTIONS.find((item) => item.value === state.mode),
        /** 我的城市短名，拿不到就空串 */
        myCity(): string {
            const location = useLocationStore();
            return location.isResolved ? location.shortName : '';
        },
        /** 发布评论时上送的属地：关掉定位开关或选了隐藏模式，都不暴露位置，交给后端兜底 */
        publishLocation(): string {
            if (!this.attachLocation || this.mode === 'hidden') return '保密';
            return this.myCity || '匿名';
        },
        /** 定位按钮上要显示的城市；没解析出来给空串，由组件自己决定占位文案 */
        attachLabel(): string {
            return this.myCity;
        },
    },

    actions: {
        setMode(mode: CommentLocationMode) {
            this.mode = mode;
        },

        /** 写评论时的定位开关：关掉就不再对外暴露位置 */
        toggleAttach() {
            this.attachLocation = !this.attachLocation;
        },

        /**
         * 把后端返回的属地翻译成最终要上屏的文字；返回空串表示这块不渲染。
         * @param raw 后端 location 原值
         */
        resolve(raw?: string | null): string {
            if (this.mode === 'hidden') return '';
            if (this.mode === 'self') return this.myCity || UNKNOWN_TEXT;
            const value = (raw ?? '').trim();
            if (!value || UNKNOWN_VALUES.has(value)) return UNKNOWN_TEXT;
            // 有些数据是「北京市」这种全称，评论里用短名更省空间
            return shortCityName(value) || value;
        },
    },

    persist: {
        key: 'commentLocationPref',
        storage: localStorage,
        // attachLocation 也要记住：用户关过一次就不该每条评论都重新打开
        paths: ['mode', 'attachLocation'],
    },
});
