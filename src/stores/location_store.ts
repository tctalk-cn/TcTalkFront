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
 * GPS 失败原因 → 给用户看的一句话。
 * 首页定位条和设置页开关共用这一份文案：同一个失败原因在两处说法不一致，用户会以为是两件事。
 */
export const GPS_FAIL_MESSAGES: Record<string, string> = {
    denied: '定位权限被拒绝，请在浏览器设置里允许后重试',
    timeout: '定位超时，请检查网络后重试',
    unavailable: '暂时无法获取位置，请手动选择城市',
    unsupported: '当前浏览器不支持定位，请手动选择城市',
};

/**
 * 用户所在位置。
 *
 * 解析顺序（本文件的核心约定）：
 *   1. 用户手动选过的城市 —— 最高优先级，不能被任何自动逻辑覆盖
 *   2. 会员资料里填的「所在城市」 —— 用户自己声明过，比 GPS 更稳（PC 上 GPS 经常走 IP 定位，飘得厉害）
 *   3. 默认收货地址的省/市 —— 有地址基本说明人就在那儿
 *   4. 浏览器 GPS —— 只有用户明确同意过「定位服务」（gpsEnabled）才会请求，绝不一进首页就弹系统授权框
 *   5. 兜底「北京市」 —— 保证界面永远有值，不出现空标题
 *
 * 结果持久化到 localStorage，用户下次进来直接命中，不再重复请求。
 * 定位开关的同意关系也持久化：用户关掉后下次进来不会又被问一遍。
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
        /**
         * 定位服务开关：只有用户明确同意后才为 true。
         * 未同意前 resolve() 不会调用 navigator.geolocation，避免注册完一进首页就被系统授权框拦一下。
         */
        gpsEnabled: false,
        /** 是否已经问过用户：问过（同意或拒绝）就不再弹询问框，后续只能去设置里改 */
        gpsPrompted: false,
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
         * 丢掉 GPS 得来的城市，但不碰手动选择的城市。
         * 关闭定位服务时用：手动选择是用户自己的意愿，不能因为关了个开关就一起清掉。
         */
        clearGpsCity() {
            if (this.source !== 'gps') return;
            this.lat = 0;
            this.lng = 0;
            this.source = 'default';
        },

        /** 用户拒绝开启定位（询问弹窗点了「暂不开启」）：记住这次选择，别每次进首页都追问 */
        declineGps() {
            this.gpsEnabled = false;
            this.gpsPrompted = true;
        },

        /**
         * 开启定位并立即定一次。
         * 入口只有两个：首页的询问弹窗点了「允许定位」、设置页把「定位服务」打开。
         * 浏览器层面被拒绝（用户点了系统弹窗的"不允许"）时把开关回关：
         * 否则设置页一直显示「已开启」却永远定不到位，用户无从排查。
         */
        async enableGps(): Promise<GpsResult> {
            this.gpsEnabled = true;
            this.gpsPrompted = true;
            const result = await this.locateByGps();
            if (!result.ok && result.reason === 'denied') {
                this.gpsEnabled = false;
            }
            return result;
        },

        /**
         * 关闭定位服务（设置页开关）：
         * 清掉 GPS 结果并重新走一遍解析链，让城市退回到会员资料/收货地址/兜底，
         * 而不是把一个「来源是 GPS」的城市继续挂在界面上。
         */
        async disableGps() {
            this.gpsEnabled = false;
            this.gpsPrompted = true;
            this.clearGpsCity();
            await this.resolve();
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
         * 只有前两步都不涉及隐私申请，GPS 那一步额外要求 gpsEnabled，未授权时直接跳到兜底。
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

            // 3) GPS：必须由用户明确同意过定位服务才会请求浏览器定位。
            //    没同意时保持静默，交给首页的询问弹窗或设置页开关，绝不主动拉起系统授权框。
            //    同一会话只自动尝试一次，用户拒绝过就别反复打扰（用户可手动点「重新定位」再试）
            const triedKey = 'tctalk:location:gpsAutoTried';
            if (this.gpsEnabled && !sessionStorage.getItem(triedKey)) {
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
        // gpsEnabled/gpsPrompted 必须持久化：定位授权是设备级选择，刷新后不能又变成「没问过」
        paths: ['cityName', 'province', 'lat', 'lng', 'source', 'updatedAt', 'gpsEnabled', 'gpsPrompted'],
    },
});
