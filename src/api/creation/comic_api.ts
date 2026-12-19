import http from "@/utils/http.ts";

/**
 * 漫画书架（C 端 /comic）
 *
 * 后端 talk-creation-center 的 /comic/*，经网关 /creation_api 前缀转发。
 */

/** 通用分页包装，字段与后端 CommonPage 对齐 */
export interface ComicPage<T> {
    pageNum: number;
    pageSize: number;
    totalPage: number;
    total: number;
    list: T[];
}

/** 书架上的漫画书（书信息 + 当前会员的收藏态/续读进度） */
export interface ComicBook {
    id: number | string;
    title: string;
    author: string;
    coverUrl: string;
    bannerUrl?: string;
    intro?: string;
    category: string;
    tags?: string;
    /** 1=连载中 2=已完结 */
    status: number;
    chapterCount: number;
    pageCount: number;
    viewCount: number;
    favoriteCount: number;
    /** 付费话数量，>0 时卡片打"付费"角标 */
    paidChapterCount?: number;
    favorited: boolean;
    hasProgress: boolean;
    /** 最后阅读的章节ID（有进度时才有） */
    lastChapterId?: number | string;
    /** 最后阅读的话数 */
    lastChapterNo?: number;
    lastPageNo?: number;
    lastReadTime?: string;
}

/** 章节目录项 */
export interface ComicChapter {
    id: number | string;
    chapterNo: number;
    title: string;
    pageCount: number;
    read: boolean;
    /** 0=免费 1=付费 */
    chargeType?: number;
    /** 解锁价格，单位：分 */
    price?: number;
    /** 付费话试读页数 */
    freePageCount?: number;
    /** 当前会员是否已解锁（免费话恒为 true） */
    unlocked?: boolean;
}

/** 漫画页图；width/height 用于前端预留占位高度，避免图片加载时滚动条跳 */
export interface ComicPageImage {
    id: number | string;
    chapterId: number | string;
    pageNo: number;
    imageUrl: string;
    width?: number;
    height?: number;
}

/** 详情：书 + 目录 + 继续阅读坐标 */
export interface ComicDetail {
    book: ComicBook;
    chapters: ComicChapter[];
    startChapterId?: number | string;
    resume: boolean;
    chapterCount: number;
}

/** 阅读器首屏数据 */
export interface ComicReaderData {
    bookId: number | string;
    bookTitle: string;
    chapterId: number | string;
    chapterNo: number;
    chapterTitle: string;
    chapterCount: number;
    pageCount: number;
    /** 本话真实总页数（未解锁时 pages 只有试读页） */
    totalPageCount?: number;
    /** 0=免费 1=付费 */
    chargeType?: number;
    /** 解锁价格，单位：分 */
    price?: number;
    freePageCount?: number;
    /** 付费且未解锁 */
    locked?: boolean;
    unlocked?: boolean;
    prevChapterId?: number | string;
    prevChapterNo?: number;
    nextChapterId?: number | string;
    nextChapterNo?: number;
    lastPageNo?: number;
    favorited: boolean;
    pages: ComicPageImage[];
    chapters: ComicChapter[];
}

/**
 * 书架列表：分类 + 关键词搜索
 */
export async function fetchComicList(params: {
    category?: string;
    keyword?: string;
    pageNum?: number;
    pageSize?: number;
}) {
    return await http.get<{ code: number; message: string; data: ComicPage<ComicBook> }>(
        "/creation_api/comic/list", params);
}

/**
 * 书架可用分类（筛选 chips 由数据驱动，不在前端写死）
 */
export async function fetchComicCategories() {
    return await http.get<{ code: number; message: string; data: string[] }>(
        "/creation_api/comic/categories");
}

/**
 * 漫画详情（含章节目录与"继续阅读"坐标）
 */
export async function fetchComicDetail(bookId: number | string) {
    return await http.get<{ code: number; message: string; data: ComicDetail }>(
        "/creation_api/comic/detail", {bookId});
}

/**
 * 取某一话的阅读数据；chapterId 不传时后端按"进度 → 第一话"兜底
 */
export async function fetchComicRead(bookId: number | string, chapterId?: number | string) {
    return await http.get<{ code: number; message: string; data: ComicReaderData }>(
        "/creation_api/comic/read", {bookId, chapterId});
}

/**
 * 作者预览某一话：不过审核/上架限制，也不写阅读进度
 *
 * 作者端"预览效果"专用；非本书作者本人后端返回 data=null。
 */
export async function fetchComicAuthorPreview(bookId: number | string, chapterId?: number | string) {
    return await http.get<{ code: number; message: string; data: ComicReaderData }>(
        "/creation_api/comic/author/preview", {bookId, chapterId});
}

/**
 * 收藏 / 取消收藏（后端幂等，重复点不会重复计数）
 */export async function toggleComicFavorite(bookId: number | string, collect: boolean) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `/creation_api/comic/favorite?bookId=${bookId}&collect=${collect}`, {});
}

/**
 * 我的收藏书架
 */
export async function fetchComicFavorites(pageNum = 1, pageSize = 10) {
    return await http.get<{ code: number; message: string; data: ComicPage<ComicBook> }>(
        "/creation_api/comic/favorites", {pageNum, pageSize});
}

/**
 * 上报阅读进度（阅读器滚动节流后调用，失败不影响阅读）
 */
export async function saveComicProgress(params: {
    bookId: number | string;
    chapterId: number | string;
    pageNo: number;
}) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        "/creation_api/comic/progress", params);
}

/**
 * 我的已购：买过至少一话的书（按书聚合）
 */
export async function fetchComicPurchased(pageNum = 1, pageSize = 10) {
    return await http.get<{ code: number; message: string; data: ComicPage<ComicBook> }>(
        "/creation_api/comic/purchased", {pageNum, pageSize});
}

/* ============================ 作者端（创作中心） ============================ */

/**
 * 作者端图片上传（封面 / 漫画页图）
 * 复用专辑封面上传通道：都是 creation-center 的 MinIO 直传，返回可直接展示的公共读 URL
 */
export async function uploadComicImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return await http.upload<{ data: string }>("/creation_api/album/uploadCover", formData);
}

/** 作者端：我的漫画书（含销量口径） */
export interface ComicAuthorBook {
    id: number | string;
    title: string;
    author: string;
    coverUrl: string;
    category: string;
    /** 1=连载中 2=已完结 */
    status: number;
    /** 0=待审核 1=已通过 2=已驳回 */
    auditStatus: number;
    /** 0=已下架 1=已上架 */
    shelfStatus: number;
    auditRemark?: string;
    chapterCount: number;
    pageCount: number;
    paidChapterCount: number;
    viewCount: number;
    favoriteCount: number;
    unlockCount: number;
    /** 解锁成交金额，单位：分 */
    unlockAmount: number;
    updateTime?: string;
}

/** 作者端：章节（含收费设置） */
export interface ComicAuthorChapter {
    id: number | string;
    bookId?: number | string;
    chapterNo: number;
    title: string;
    pageCount: number;
    /** 0=免费 1=付费 */
    chargeType: number;
    /** 价格，单位：分 */
    price: number;
    freePageCount: number;
}

/** 作者端：页图 */
export interface ComicAuthorPage {
    id?: number | string;
    bookId?: number | string;
    chapterId?: number | string;
    pageNo: number;
    imageUrl: string;
    width?: number;
    height?: number;
}

/** 作者端：我的漫画书列表 */
export async function fetchAuthorComicBooks() {
    return await http.get<{ code: number; message: string; data: ComicAuthorBook[] }>(
        "/creation_api/comic/author/books");
}

/**
 * 新建 / 编辑书籍（id 为空表示新建；新书进待审核）
 */
export async function saveAuthorComicBook(params: {
    id?: number | string;
    title: string;
    author?: string;
    coverUrl: string;
    bannerUrl?: string;
    intro?: string;
    category?: string;
    tags?: string;
    status?: number;
}) {
    return await http.post<{ code: number; message: string; data: ComicAuthorBook }>(
        "/creation_api/comic/author/book/save", params);
}

/** 上下架 */
export async function changeAuthorComicShelf(bookId: number | string, online: boolean) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `/creation_api/comic/author/book/shelf?bookId=${bookId}&online=${online}`, {});
}

/** 删除书籍（逻辑删除，已购明细保留） */
export async function deleteAuthorComicBook(bookId: number | string) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `/creation_api/comic/author/book/delete?bookId=${bookId}`, {});
}

/** 某本书的章节目录（作者视角） */
export async function fetchAuthorComicChapters(bookId: number | string) {
    return await http.get<{ code: number; message: string; data: ComicAuthorChapter[] }>(
        "/creation_api/comic/author/chapters", {bookId});
}

/**
 * 新增 / 编辑一话（chapterNo 不传则由后端追加到最后一话之后）
 */
export async function saveAuthorComicChapter(params: {
    id?: number | string;
    bookId: number | string;
    chapterNo?: number;
    title?: string;
    chargeType?: number;
    price?: number;
    freePageCount?: number;
}) {
    return await http.post<{ code: number; message: string; data: ComicAuthorChapter }>(
        "/creation_api/comic/author/chapter/save", params);
}

/** 删除一话（连带删除该话页图） */
export async function deleteAuthorComicChapter(chapterId: number | string) {
    return await http.post<{ code: number; message: string; data: boolean }>(
        `/creation_api/comic/author/chapter/delete?chapterId=${chapterId}`, {});
}

/** 某一话的页图 */
export async function fetchAuthorComicPages(chapterId: number | string) {
    return await http.get<{ code: number; message: string; data: ComicAuthorPage[] }>(
        "/creation_api/comic/author/pages", {chapterId});
}

/** 覆盖式保存某一话的页图（数组顺序即页序） */
export async function saveAuthorComicPages(chapterId: number | string, pages: {
    imageUrl: string;
    width?: number;
    height?: number;
}[]) {
    return await http.post<{ code: number; message: string; data: number }>(
        "/creation_api/comic/author/pages/save", {chapterId, pages});
}
