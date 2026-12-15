import http from "@/utils/http.ts";
import type {IdCardOcrResult, RealNameInfo, RealNameSubmitPayload} from "@/models/member_real_name.ts";

/**
 * 身份证 OCR 识别：上传人像面照片，返回可回填的姓名/证号等字段。
 * 命中后端 POST /member/realName/ocr（经网关 /member_api 转发到 talk-user 8888）。
 * 返回包装：{code,message,data}；code=200 才是识别成功，其余情况 message 可直接提示用户。
 */
export async function useIdCardOcr(formData: FormData) {
    const body = await http.upload<{
        code: number,
        message: string,
        data: IdCardOcrResult | null,
    }>("/member_api/member/realName/ocr", formData);
    // 兼容老接口用 result 包装的情况，统一归一化到 data
    return {...body, data: (body as any)?.data ?? (body as any)?.result ?? null};
}

/**
 * 提交实名认证（校验通过即认证成功）。
 * 需要登录态：memberId 由网关从 token 注入，前端不传。
 */
export async function useSubmitRealName(payload: RealNameSubmitPayload) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean | null,
    }>("/member_api/member/realName/submit", payload);
}

/**
 * 当前会员实名认证信息（脱敏）。未认证时返回 authenticated=false，不会 404。
 */
export async function useRealNameInfo() {
    const body = await http.get<{
        code: number,
        message: string,
        data: RealNameInfo | null,
    }>("/member_api/member/realName/info");
    return {...body, data: (body as any)?.data ?? null};
}
