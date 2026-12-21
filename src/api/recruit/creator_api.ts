import http from "@/utils/http.ts";

/**
 * 入驻创作者（搜推侧达人卡片，对应后端 EsCreator）
 * 为什么 C 端要单独一套：达人档案的权威数据在招商库，搜索服务只做索引与查询，
 * 前端不直接连招商管理端接口（那套无归属校验，只给运营用）。
 */
export interface CreatorCard {
    id?: string | number;
    memberId?: string | number;
    partnerName?: string;
    partnerType?: string;
    partnerLevel?: string;
    contentTypeNames?: string;
    fansCount?: string | number;
    signStatus?: string;
    status?: number;
}

/**
 * 达人专区列表（只返回 status=1 启用的入驻创作者）
 *
 * @param contentType 讲解类型关键字，可空
 * @param size 返回条数
 */
export async function useCreatorList(contentType?: string, size = 20) {
    return await http.get<{
        code: number,
        message: string,
        data: CreatorCard[],
    }>("/recommend_api/recommend/creator/list", {contentType, size});
}

/**
 * 批量判断会员是否入驻创作者（搜索结果 / 专辑作者打标用）
 *
 * @param memberIds 会员ID列表
 */
export async function useCreatorTags(memberIds: (string | number)[]) {
    const ids = memberIds.filter(Boolean).join(",");
    if (!ids) {
        return {data: {data: [] as CreatorCard[]}} as any;
    }
    return await http.get<{
        code: number,
        message: string,
        data: CreatorCard[],
    }>("/recommend_api/recommend/creator/tags", {memberIds: ids});
}

/**
 * 单个会员的入驻档案（作者主页标识用）
 *
 * @param memberId 会员ID
 */
export async function useCreatorDetail(memberId: string | number) {
    return await http.get<{
        code: number,
        message: string,
        data: CreatorCard | null,
    }>("/recommend_api/recommend/creator/detail", {memberId});
}

