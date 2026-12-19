import http from "@/utils/http.ts";
import {CommonPage} from "@/models/common_page.ts";

/**
 * 一键成片（C端创作中心）
 */

/**
 * 模板形态
 */
export const TemplateBizType = {
    AUDIO: 1,
    IMAGE_TEXT: 2,
    VIDEO: 3,
    /** 漫画连载：不渲染音视频，产出是一本书 + 第1话 + 页图 */
    COMIC: 4,
} as const;

export function bizTypeText(bizType?: number) {
    switch (bizType) {
        case TemplateBizType.AUDIO:
            return "音频";
        case TemplateBizType.IMAGE_TEXT:
            return "图文";
        case TemplateBizType.VIDEO:
            return "视频";
        case TemplateBizType.COMIC:
            return "漫画";
        default:
            return "全部";
    }
}

/**
 * 成片任务状态
 */
export const RenderJobStatus = {
    PENDING: 0,
    RENDERING: 1,
    SUCCESS: 2,
    FAILED: 3,
    CANCELED: 4,
} as const;

export function jobStatusText(status?: number) {
    switch (status) {
        case RenderJobStatus.PENDING:
            return "排队中";
        case RenderJobStatus.RENDERING:
            return "生成中";
        case RenderJobStatus.SUCCESS:
            return "已完成";
        case RenderJobStatus.FAILED:
            return "生成失败";
        case RenderJobStatus.CANCELED:
            return "已取消";
        default:
            return "未知";
    }
}

export interface TemplateItem {
    id: number;
    name: string;
    intro?: string | null;
    coverUrl?: string | null;
    bizType: number;
    category?: string | null;
    tags?: string | null;
    status?: number;
    currentVersion?: number;
    useCount?: number;
    successCount?: number;
    avgCostMs?: number;
    sort?: number;
}

export interface TemplateVersion {
    id: number;
    templateId: number;
    version: number;
    dslJson?: string | null;
    slotSchemaJson?: string | null;
    durationMs?: number;
    minMediaMs?: number;
    maxMediaMs?: number;
    changelog?: string | null;
    publishStatus?: number;
}

export interface TemplateDetailResult {
    template: TemplateItem;
    currentVersion: TemplateVersion | null;
    versions: TemplateVersion[];
}

export interface RenderJobResult {
    jobNo: string;
    templateId: number;
    templateVersion: number;
    status: number;
    progress?: number | null;
    outputUrl?: string | null;
    outputCoverUrl?: string | null;
    outputMediaId?: number | null;
    durationMs?: number | null;
    failReason?: string | null;
}

export interface RenderApplyPayload {
    templateId: number;
    sourceMediaIds?: Array<number | string>;
    title?: string;
    subtitle?: string;
    /** 简介：漫画模板成书时写入书籍简介 */
    intro?: string;
    coverUrl?: string;
    imageUrls?: string[];
    bgmUrl?: string;
    albumId?: number | string | null;
    durationMs?: number | null;
    /** 画面风格，覆盖模板：vivid / film / cool / warm，不传跟模板 */
    look?: string;
    /** 文字动效，覆盖模板：fade / slideUp / pop / typewriter / karaoke，不传跟模板 */
    textAnimation?: string;
}

/**
 * 模板列表（仅上线模板）
 */
export async function useListTemplates(bizType: number | null, category: string | null, pageNum: number, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<TemplateItem>,
    }>("/creation_api/template/list", {
        bizType: bizType && bizType > 0 ? bizType : undefined,
        category: category || undefined,
        pageNum: pageNum,
        pageSize: pageSize,
    });
}

/**
 * 模板分类
 */
export async function useListTemplateCategories() {
    return await http.get<{
        code: number,
        message: string,
        data: string[],
    }>("/creation_api/template/categories");
}

/**
 * 模板详情（含 DSL 与槽位声明）
 */
export async function useQueryTemplateDetail(templateId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: TemplateDetailResult,
    }>("/creation_api/template/detail", {templateId: templateId});
}

/**
 * 发起一键成片，返回任务号
 */
export async function useApplyRender(payload: RenderApplyPayload) {
    return await http.post<{
        code: number,
        message: string,
        data: string,
    }>("/creation_api/template/render", payload);
}

/**
 * 查询成片任务（前端轮询）
 */
export async function useQueryRenderJob(jobNo: string) {
    return await http.get<{
        code: number,
        message: string,
        data: RenderJobResult,
    }>("/creation_api/template/job", {jobNo: jobNo});
}

/**
 * 我的成片记录
 */
export async function useListMyRenderJobs(pageNum: number, pageSize: number, status?: number | null) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<RenderJobResult>,
    }>("/creation_api/template/myWorks", {
        pageNum: pageNum,
        pageSize: pageSize,
        status: status ?? undefined,
    });
}

/**
 * 取消排队中的成片任务
 */
export async function useCancelRenderJob(jobNo: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/template/cancel?jobNo=" + jobNo);
}