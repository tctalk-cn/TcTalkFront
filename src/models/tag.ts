/**
 * 标签信息（对应后端 TagsResponse）
 */
export interface Tag {
    id: string;
    tagName: string;
    /** 部分接口（CtTag）返回 name 而非 tagName */
    name?: string;
    parentTagId?: string;
    slug?: string;
    sort?: number;
    remark?: string;
    enabled?: boolean;
}

export type {CategoryTagRelation} from "@/models/category.ts";
