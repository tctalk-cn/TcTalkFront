/**
 * 城市坐标表 + 就近匹配。
 *
 * 为什么内置一张表而不是调地图逆地理编码：
 * 首页只需要「用户在哪个城市」这一个粒度的信息，靠 GPS 坐标算最近城市就够了；
 * 调高德/腾讯逆地理要申请 key、要过白名单，dev 环境还得配域名，成本远大于收益。
 * 表里是省会 + 主要城市（含港澳台），覆盖绝大多数用户的定位结果。
 */

export interface CityItem {
    /** 展示名，带「市」后缀，直接上屏 */
    name: string;
    /** 所属省级行政区，用于弹层分组与展示「省 · 市」 */
    province: string;
    /** 纬度 */
    lat: number;
    /** 经度 */
    lng: number;
}

export const CITY_LIST: CityItem[] = [
    {name: '北京市', province: '北京', lat: 39.9042, lng: 116.4074},
    {name: '上海市', province: '上海', lat: 31.2304, lng: 121.4737},
    {name: '天津市', province: '天津', lat: 39.3434, lng: 117.3616},
    {name: '重庆市', province: '重庆', lat: 29.5630, lng: 106.5516},
    {name: '广州市', province: '广东', lat: 23.1291, lng: 113.2644},
    {name: '深圳市', province: '广东', lat: 22.5431, lng: 114.0579},
    {name: '杭州市', province: '浙江', lat: 30.2741, lng: 120.1551},
    {name: '南京市', province: '江苏', lat: 32.0603, lng: 118.7969},
    {name: '武汉市', province: '湖北', lat: 30.5928, lng: 114.3055},
    {name: '成都市', province: '四川', lat: 30.5728, lng: 104.0668},
    {name: '西安市', province: '陕西', lat: 34.3416, lng: 108.9398},
    {name: '郑州市', province: '河南', lat: 34.7466, lng: 113.6254},
    {name: '长沙市', province: '湖南', lat: 28.2282, lng: 112.9388},
    {name: '沈阳市', province: '辽宁', lat: 41.8057, lng: 123.4315},
    {name: '哈尔滨市', province: '黑龙江', lat: 45.8038, lng: 126.5349},
    {name: '长春市', province: '吉林', lat: 43.8171, lng: 125.3235},
    {name: '石家庄市', province: '河北', lat: 38.0428, lng: 114.5149},
    {name: '太原市', province: '山西', lat: 37.8706, lng: 112.5489},
    {name: '济南市', province: '山东', lat: 36.6512, lng: 117.1201},
    {name: '青岛市', province: '山东', lat: 36.0671, lng: 120.3826},
    {name: '合肥市', province: '安徽', lat: 31.8206, lng: 117.2272},
    {name: '福州市', province: '福建', lat: 26.0745, lng: 119.2965},
    {name: '厦门市', province: '福建', lat: 24.4798, lng: 118.0894},
    {name: '南昌市', province: '江西', lat: 28.6820, lng: 115.8579},
    {name: '南宁市', province: '广西', lat: 22.8170, lng: 108.3665},
    {name: '海口市', province: '海南', lat: 20.0444, lng: 110.1999},
    {name: '三亚市', province: '海南', lat: 18.2528, lng: 109.5119},
    {name: '贵阳市', province: '贵州', lat: 26.6470, lng: 106.6302},
    {name: '昆明市', province: '云南', lat: 25.0389, lng: 102.7183},
    {name: '拉萨市', province: '西藏', lat: 29.6520, lng: 91.1721},
    {name: '兰州市', province: '甘肃', lat: 36.0611, lng: 103.8343},
    {name: '西宁市', province: '青海', lat: 36.6171, lng: 101.7782},
    {name: '银川市', province: '宁夏', lat: 38.4872, lng: 106.2309},
    {name: '乌鲁木齐市', province: '新疆', lat: 43.8256, lng: 87.6168},
    {name: '呼和浩特市', province: '内蒙古', lat: 40.8424, lng: 111.7490},
    {name: '苏州市', province: '江苏', lat: 31.2989, lng: 120.5853},
    {name: '无锡市', province: '江苏', lat: 31.4912, lng: 120.3119},
    {name: '常州市', province: '江苏', lat: 31.8107, lng: 119.9741},
    {name: '南通市', province: '江苏', lat: 31.9802, lng: 120.8943},
    {name: '徐州市', province: '江苏', lat: 34.2058, lng: 117.2841},
    {name: '扬州市', province: '江苏', lat: 32.3942, lng: 119.4129},
    {name: '盐城市', province: '江苏', lat: 33.3496, lng: 120.1615},
    {name: '宁波市', province: '浙江', lat: 29.8683, lng: 121.5440},
    {name: '温州市', province: '浙江', lat: 27.9938, lng: 120.6994},
    {name: '绍兴市', province: '浙江', lat: 30.0303, lng: 120.5802},
    {name: '嘉兴市', province: '浙江', lat: 30.7522, lng: 120.7555},
    {name: '金华市', province: '浙江', lat: 29.0784, lng: 119.6474},
    {name: '台州市', province: '浙江', lat: 28.6564, lng: 121.4208},
    {name: '东莞市', province: '广东', lat: 23.0207, lng: 113.7518},
    {name: '佛山市', province: '广东', lat: 23.0219, lng: 113.1216},
    {name: '珠海市', province: '广东', lat: 22.2707, lng: 113.5767},
    {name: '惠州市', province: '广东', lat: 23.1115, lng: 114.4152},
    {name: '中山市', province: '广东', lat: 22.5170, lng: 113.3928},
    {name: '汕头市', province: '广东', lat: 23.3535, lng: 116.6820},
    {name: '烟台市', province: '山东', lat: 37.4638, lng: 121.4479},
    {name: '潍坊市', province: '山东', lat: 36.7069, lng: 119.1618},
    {name: '临沂市', province: '山东', lat: 35.1042, lng: 118.3564},
    {name: '大连市', province: '辽宁', lat: 38.9140, lng: 121.6147},
    {name: '泉州市', province: '福建', lat: 24.8741, lng: 118.6757},
    {name: '洛阳市', province: '河南', lat: 34.6197, lng: 112.4540},
    {name: '南阳市', province: '河南', lat: 32.9908, lng: 112.5286},
    {name: '开封市', province: '河南', lat: 34.7974, lng: 114.3074},
    {name: '襄阳市', province: '湖北', lat: 32.0090, lng: 112.1220},
    {name: '宜昌市', province: '湖北', lat: 30.6919, lng: 111.2865},
    {name: '株洲市', province: '湖南', lat: 27.8274, lng: 113.1341},
    {name: '桂林市', province: '广西', lat: 25.2736, lng: 110.2901},
    {name: '柳州市', province: '广西', lat: 24.3146, lng: 109.4281},
    {name: '绵阳市', province: '四川', lat: 31.4677, lng: 104.6796},
    {name: '遵义市', province: '贵州', lat: 27.7256, lng: 106.9273},
    {name: '大理市', province: '云南', lat: 25.6065, lng: 100.2676},
    {name: '丽江市', province: '云南', lat: 26.8721, lng: 100.2299},
    {name: '大同市', province: '山西', lat: 40.0768, lng: 113.3001},
    {name: '保定市', province: '河北', lat: 38.8739, lng: 115.4646},
    {name: '唐山市', province: '河北', lat: 39.6304, lng: 118.1802},
    {name: '秦皇岛市', province: '河北', lat: 39.9354, lng: 119.5998},
    {name: '包头市', province: '内蒙古', lat: 40.6574, lng: 109.8403},
    {name: '吉林市', province: '吉林', lat: 43.8378, lng: 126.5495},
    {name: '大庆市', province: '黑龙江', lat: 46.5907, lng: 125.1037},
    {name: '芜湖市', province: '安徽', lat: 31.3529, lng: 118.4331},
    {name: '九江市', province: '江西', lat: 29.7051, lng: 116.0019},
    {name: '赣州市', province: '江西', lat: 25.8311, lng: 114.9349},
    {name: '香港', province: '香港', lat: 22.3193, lng: 114.1694},
    {name: '澳门', province: '澳门', lat: 22.1987, lng: 113.5439},
    {name: '台北市', province: '台湾', lat: 25.0330, lng: 121.5654},
];

/** 弹层首屏的热门城市（按人口/使用频次挑的，不做算法排序） */
export const HOT_CITY_NAMES = [
    '北京市', '上海市', '广州市', '深圳市', '杭州市', '成都市',
    '武汉市', '南京市', '重庆市', '西安市', '长沙市', '苏州市',
];

/** 地区分组，用于弹层「全部城市」按区域浏览 */
export const CITY_REGIONS: { region: string; cities: string[] }[] = [
    {region: '华北', cities: ['北京市', '天津市', '石家庄市', '保定市', '唐山市', '秦皇岛市', '太原市', '大同市', '呼和浩特市', '包头市']},
    {region: '东北', cities: ['沈阳市', '大连市', '长春市', '吉林市', '哈尔滨市', '大庆市']},
    {region: '华东', cities: ['上海市', '南京市', '苏州市', '无锡市', '常州市', '南通市', '徐州市', '扬州市', '盐城市', '杭州市', '宁波市', '温州市', '绍兴市', '嘉兴市', '金华市', '台州市', '合肥市', '芜湖市', '福州市', '厦门市', '泉州市', '南昌市', '九江市', '赣州市', '济南市', '青岛市', '烟台市', '潍坊市', '临沂市']},
    {region: '华中', cities: ['郑州市', '洛阳市', '南阳市', '开封市', '武汉市', '襄阳市', '宜昌市', '长沙市', '株洲市']},
    {region: '华南', cities: ['广州市', '深圳市', '东莞市', '佛山市', '珠海市', '惠州市', '中山市', '汕头市', '南宁市', '桂林市', '柳州市', '海口市', '三亚市', '香港', '澳门']},
    {region: '西南', cities: ['重庆市', '成都市', '绵阳市', '贵阳市', '遵义市', '昆明市', '大理市', '丽江市', '拉萨市']},
    {region: '西北', cities: ['西安市', '兰州市', '西宁市', '银川市', '乌鲁木齐市']},
];

/** 用户什么都拿不到时的兜底城市：不弹任何提示，直接按它展示 */
export const DEFAULT_CITY = '北京市';

/** 去掉「市/地区」后缀后的短名，用于 chip、标题这类空间紧张的位置 */
export function shortCityName(name: string): string {
    return (name || '').replace(/(市|特别行政区|地区)$/u, '') || '';
}

/** 按名字找城市，容忍用户/后端数据少了「市」后缀（如「北京」「广州」） */
export function findCityByName(name?: string | null): CityItem | undefined {
    const key = (name || '').trim();
    if (!key) return undefined;
    const exact = CITY_LIST.find((item) => item.name === key);
    if (exact) return exact;
    const normalized = shortCityName(key);
    return CITY_LIST.find((item) => shortCityName(item.name) === normalized);
}

/** 两点球面距离（公里）。GPS 定位只用它挑"最近的城市"，不需要投影级别的精度 */
function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (v: number) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/**
 * 用 GPS 坐标找最近的城市。
 * 返回 distanceKm，调用方可据此判断这次定位是否可信（比如超出 300km 就只当参考）。
 */
export function findNearestCity(lat: number, lng: number): { city: CityItem; distanceKm: number } | undefined {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
    let best: CityItem | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const city of CITY_LIST) {
        const d = distanceKm(lat, lng, city.lat, city.lng);
        if (d < bestDistance) {
            bestDistance = d;
            best = city;
        }
    }
    return best ? {city: best, distanceKm: bestDistance} : undefined;
}
