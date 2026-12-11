/**
 * 专辑简介可选字体。
 * 编辑端（SetRemark.vue）与读者端（AlbumDetail.vue）共用同一份定义：
 * 作者选择的字体以 key 存到后端 description_font 字段，读者端按 key 还原 font-family。
 */

export interface DescriptionFontOption {
    key: string;
    name: string;
    family: string;
}

export const DESCRIPTION_FONTS: DescriptionFontOption[] = [
    {key: 'system', name: '系统', family: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif'},
    {key: 'song', name: '宋体', family: '"Songti SC", "SimSun", "STSong", serif'},
    {key: 'hei', name: '黑体', family: '"Heiti SC", "SimHei", "STHeiti", sans-serif'},
    {key: 'kai', name: '楷体', family: '"Kaiti SC", "KaiTi", "STKaiti", serif'},
    {key: 'yuan', name: '圆体', family: '"Yuanti SC", YouYuan, "STYuanti", sans-serif'},
    {key: 'fangsong', name: '仿宋', family: 'FangSong, "STFangsong", serif'},
];

const DEFAULT_FONT_FAMILY = DESCRIPTION_FONTS[0].family;

/**
 * 根据字体 key 取 CSS font-family；空值或未知 key 回退到系统默认字体。
 */
export const getDescriptionFontFamily = (key?: string | null): string => {
    const matched = DESCRIPTION_FONTS.find(f => f.key === key);
    return matched ? matched.family : DEFAULT_FONT_FAMILY;
};
