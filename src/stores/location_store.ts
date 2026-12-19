import {defineStore} from "pinia";
import {
    DEFAULT_CITY,
    findCityByName,
    findNearestCity,
    shortCityName,
    type CityItem,
} from "@/constants/city_location.ts";
import {useAddressList} from "@/api/member/address_api.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {isOk} from "@/utils/result.ts";

/** 位置信息的来源，决定界面上给什么说明文案 */
export type LocationSource = 'manual' | 'profile' | 'address' | 'gps' | 'default';

export interface GpsResult {
    ok: boolean;
    /** ok=false 时的原因：denied 用户拒绝、unavailable 定位不可用、timeout 超时 */
    reason?: 'denied' | 'unavailable' | 'timeout' | 'unsupported';
    /** 定位点与最近城市的距离（公里），用来判断这次定位有多可信 */
    distanceKm?: number;
}

/**
 * 用户所在位置。
 *
 * 解析顺序（本文件的核心约定）：
 *   1. 用户手动选过的城市 —— 最高优先级，不能被任何自动逻辑覆盖
 *   2. 会员资料里填的「所在城市」 —— 用户自己声明过，比 GPS 更稳（PC 上 GPS 经常走 IP 定位，飘得厉害）
 *   3. 默认收货地址的省/市 —— 有地址基本说明人就在那儿
 *   4. 浏览器 GPS —— 前面都没有才向系统要权限，避免一进首页就弹授权框
 *   5. 兜底「北京市」 —— 保证界面永远有值，不出现空标题
 *
 * 结果持久化到 localStorage，用户下次进来直接命中，不再重复请求。
 */
export const useLocationStore = defineStore('userLocation', {
    state: () => ({
        /** 展示用城市名，带「市」后缀，如「北京市」 */
        cityName: '',
        /** 省级行政区，用于「广东 · 深圳市」这类展示 */
        province: '',
        /** GPS 原始纬度：城市粒度不够时（如"附近的人"）还能用 */
        lat: 0,
        /** GPS 原始经度 */
        lng: 0,
        source: 'default' as LocationSource,
        /** 是否正在定位/解析，用于按钮 loading */
        locating: false,
        /** 最近一次成功解析的时间戳 */
        updatedAt: 0,
        /** 城市选择弹层是否打开：顶部定位条和同城热门区块都能唤起同一个弹层，所以状态放 store */
        panelOpen: false,
    }),

    getters: {
        /** 短名，如「北京」，给空间紧张的 chip 用 */
        shortName: (state) => shortCityName(state.cityName),
        isResolved: (state) => !!state.cityName,
        /** 来源说明，直接上屏 */
        sourceLabel: (state): string => ({
            manual: '手动选择',
            profile: '会员资料',
            address: '收货地址',
            gps: 'GPS 定位',
            default: '默认城市',
        }[state.source]),
        /** 有没有真实坐标（兜底/手动选择没有） */
        hasCoords: (state) => state.lat !== 0 && state.lng !== 0,
        /** 给接口用的位置参数；后端暂不支持时前端只用它做本地筛选 */
        query: (state) => ({city: state.cityName, lat: state.lat, lng: state.lng}),
    },

    actions: {
        /** 打开/关闭城市选择弹层（多处入口共用一个弹层） */
        openPanel() {
            this.panelOpen = true;
        },

        closePanel() {
            this.panelOpen = false;
        },

        /** 写入城市（统一入口，保证 province/短名一致） */
        applyCity(city: CityItem, source: LocationSource, coords?: { lat: number; lng: number }) {
            this.cityName = city.name;
            this.province = city.province;
            this.lat = coords?.lat ?? city.lat;
            this.lng = coords?.lng ?? city.lng;
            this.source = source;
            this.updatedAt = Date.now();
        },

        /** 用户手动选城市：标记为 manual，之后自动解析不再覆盖 */
        setCityByName(name: string) {
            const city = findCityByName(name);
            if (!city) return false;
            this.applyCity(city, 'manual');
            return true;
        },

        /** 从收货地址推城市：优先市级，后端只填了省就退到省名 */
        setFromAddress(address?: { province?: string; city?: string } | null) {
            const raw = address?.city || address?.province || '';
            return this.setCityByName(raw);
        },

        /** 清掉本地记录，下次进页面重新走一遍解析链 */
        resetLocation() {
            this.cityName = '';
            this.province = '';
            this.lat = 0;
            this.lng = 0;
            this.source = 'default';
            this.updatedAt = 0;
        },

        /**
         * 主动 GPS 定位（用户点了「重新定位」）。
         *
         * 浏览器 geolocation 没有 Promise 版本，这里包一层并强制超时：
         * 老浏览器/被策略禁用时回调可能永远不来，不设超时按钮会一直转圈。
         */
        async locateByGps(timeout = 8000): Promise<GpsResult> {
            if (typeof navigator === 'undefined' || !navigator.geolocation) {
                return {ok: false, reason: 'unsupported'};
            }
            this.locating = true;
            try {
                const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                    let settled = false;
                    const timer = window.setTimeout(() => {
                        if (!settled) {
                            settled = true;
                            reject(Object.assign(new Error('timeout'), {code: 3}));
                        }
                    }, timeout);
                    navigator.geolocation.getCurrentPosition(
                        (pos) => {
                            if (settled) return;
                            settled = true;
                            window.clearTimeout(timer);
                            resolve(pos);
                        },
                        (err) => {
                            if (settled) return;
                            settled = true;
                            window.clearTimeout(timer);
                            reject(err);
                        },
                        {enableHighAccuracy: false, timeout, maximumAge: 5 * 60 * 1000},
                    );
                });
                const {latitude, longitude} = position.coords;
                const matched = findNearestCity(latitude, longitude);
                if (!matched) {
                    return {ok: false, reason: 'unavailable'};
                }
                this.applyCity(matched.city, 'gps', {lat: latitude, lng: longitude});
                return {ok: true, distanceKm: Math.round(matched.distanceKm)};
            } catch (e: any) {
                // PERMISSION_DENIED=1, POSITION_UNAVAILABLE=2, TIMEOUT=3
                const reason = e?.code === 1 ? 'denied' : e?.code === 3 ? 'timeout' : 'unavailable';
                return {ok: false, reason};
            } finally {
                this.locating = false;
            }
        },

        /**
         * 静默解析位置：按「手动 → 会员资料 → 收货地址 → GPS → 兜底」顺序取第一个命中的。
         * 已解析且不是兜底值就直接复用，避免每次进首页都打接口。
         */
        async resolve(force = false) {
            if (this.locating) return;
            if (!force && this.isResolved && this.source !== 'default') return;

            const profileStore = useProfileStore();

            // 1) 会员资料：登录用户自己填过城市，最省事也最稳
            try {
                if (profileStore.token && !profileStore.memberInfo?.city) {
                    await profileStore.loadMemberInfo();
                }
                if (profileStore.memberInfo?.city && this.setCityByName(profileStore.memberInfo.city)) {
                    this.source = 'profile';
                }
            } catch (e) {
                // 资料接口失败不影响后续链路
            }
            if (this.source === 'profile') return;

            // 2) 默认收货地址
            if (profileStore.token) {
                try {
                    const res = await useAddressList();
                    if (isOk(res) && res.data?.length) {
                        const preferred = res.data.find((item) => Number(item.defaultStatus) === 1) || res.data[0];
                        if (this.setFromAddress(preferred)) {
                            this.source = 'address';
                        }
                    }
                } catch (e) {
                    // 未登录/接口异常：继续往后走
                }
            }
            if (this.source === 'address') return;

            // 3) GPS：同一会话只自动尝试一次，用户拒绝过就别反复打扰（用户可手动点「重新定位」再试）
            const triedKey = 'tctalk:location:gpsAutoTried';
            if (!sessionStorage.getItem(triedKey)) {
                sessionStorage.setItem(triedKey, '1');
                const result = await this.locateByGps(6000);
                if (result.ok) return;
            }

            // 4) 兜底：保证界面有城市可显示
            const fallback = findCityByName(DEFAULT_CITY);
            if (fallback) {
                this.applyCity(fallback, 'default');
            }
        },
    },

    persist: {
        key: 'userLocation',
        storage: localStorage,
        // panelOpen 是瞬时 UI 状态，不能持久化，否则刷新后会莫名弹出城市选择
        paths: ['cityName', 'province', 'lat', 'lng', 'source', 'updatedAt'],
    },
});
