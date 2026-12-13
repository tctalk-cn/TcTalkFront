/**
 * 一键成片素材暂存
 * <p>
 * 上传页已经选好的文件要能直接带到成片页，File 对象没法塞进路由 query，
 * 又没必要为一次跳转建 pinia store，这里用一个模块级暂存：写入一次、取走即清空。
 */

let pendingFiles: File[] = [];

/** 上传页把已选素材交给成片页 */
export function stashComposeFiles(files: File[]) {
    pendingFiles = Array.isArray(files) ? files.filter((file) => !!file) : [];
}

/** 成片页启动时取走素材，取完即清空，避免下次进页面又冒出来 */
export function takeComposeFiles(): File[] {
    const files = pendingFiles;
    pendingFiles = [];
    return files;
}

/** 是否有待接手的素材 */
export function hasComposeFiles(): boolean {
    return pendingFiles.length > 0;
}