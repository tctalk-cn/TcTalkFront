export function useNumberFormat(number: number): string | number {


    if (number > 100000000) {
        return Number((number / 100000000).toFixed(1)) + ' 亿';
    }

    if (number > 10000000) {
        return Number((number / 10000000).toFixed(1)) + ' 千万';
    }

    if (number > 10000) {
        return Number((number / 10000).toFixed(1)) + ' 万';
    }

    return number;
}

export function useFormatDuring(during: number) {
    const s = Math.floor(during) % 60;
    during = Math.floor(during / 60);
    const i = during % 60;

    const ii = i < 10 ? `0${i}` : i;
    const ss = s < 10 ? `0${s}` : s;

    return ii + ':' + ss;

}

/**
 * 播放量 / 点赞量等计数展示：过了万就没必要精确到个位。
 *
 * 口径：< 1 万原样显示；>= 1 万按「万」、>= 1 亿按「亿」，保留 1 位小数并去掉无意义的 .0。
 * 例：986 => 986，12345 => 1.2万，592615 => 59.3万，120000000 => 1.2亿。
 *
 * @param count 原始计数，字符串或数字均可，非法值按 0 处理
 * @returns 带单位的展示文本
 */
export function formatCount(count?: number | string | null): string {
    const value = Number(count);
    if (!Number.isFinite(value) || value <= 0) {
        return '0';
    }
    const trim = (num: number) => String(Number(num.toFixed(1)));
    if (value >= 100000000) {
        return `${trim(value / 100000000)}亿`;
    }
    if (value >= 10000) {
        return `${trim(value / 10000)}万`;
    }
    return String(Math.floor(value));
}
