import http from "@/utils/http.ts";

/**
 * 会员支付方式（银行卡）接口。
 *
 * 只覆盖"银行卡"这一类需要事前签约的方式：收银台选银行卡支付的前提是会员已在 C 端绑过卡，
 * 微信/支付宝由渠道收银台即时拉起，不需要绑卡接口。
 */

/** 已绑定的银行卡（账号已脱敏，只有后四位） */
export interface MemberBankCard {
    /** 绑卡记录主键，解绑时使用 */
    id: string | number;
    /** BANK */
    channel?: string;
    /** 开户行名称，如"招商银行" */
    bankName?: string;
    /** 卡号后四位 */
    cardTail?: string;
    /** 持卡人姓名 */
    holderName?: string;
    /** 绑定时间 */
    createTime?: string;
}

/**
 * 银行卡图片识别结果（POST /oms_api/payMethod/ocr）
 *
 * 只作为表单建议值：用户核对后再调 bindBank，完整卡号不会被保存。
 */
export interface BankCardOcrResult {
    /** 识别出的卡号（纯数字，可能为空串） */
    cardNo?: string;
    /** 卡号后四位 */
    cardTail?: string;
    /** 持卡人姓名 */
    holderName?: string;
    /** 开户行名称 */
    bankName?: string;
    /** true = 识别服务未启用时的演示数据，必须提示用户改成真实信息 */
    demo?: boolean;
    /** 识别引擎：ollama / mock */
    provider?: string;
    /** 结果说明文案 */
    message?: string;
}

/**
 * 上传银行卡照片识别卡号/持卡人/开户行（与实名认证 OCR 同一套视觉模型）
 *
 * @param file 银行卡正面照片
 */
export async function useBankCardOcr(file: File) {
    const form = new FormData();
    form.append("file", file);
    return await http.upload<{ code: string | number; message: string; data: BankCardOcrResult }>(
        "/oms_api/payMethod/ocr",
        form,
    );
}

/**
 * 已绑定的银行卡列表
 */
export async function useListBankCards() {
    return await http.get<{ code: string | number; message: string; data: MemberBankCard[] }>(
        "/oms_api/payMethod/list",
    );
}

/**
 * 绑定银行卡
 *
 * 参数走 query 而不是 JSON body：后端用 @RequestParam 接参，
 * 发 JSON 会拿不到字段直接报"缺少参数"（本仓库其它 C 端写接口同样是 query 口径）。
 *
 * @param params 开户行、卡号（后端只留后四位）、持卡人
 */
export async function useBindBankCard(params: { bankName: string; cardNo: string; holderName: string }) {
    const query = new URLSearchParams({
        bankName: params.bankName,
        cardNo: params.cardNo,
        holderName: params.holderName,
    }).toString();
    return await http.post<{ code: string | number; message: string; data: MemberBankCard }>(
        `/oms_api/payMethod/bindBank?${query}`,
        {},
    );
}

/**
 * 解绑银行卡
 *
 * @param id 绑卡记录主键
 */
export async function useUnbindBankCard(id: string | number) {
    return await http.post<{ code: string | number; message: string; data: boolean }>(
        `/oms_api/payMethod/unbind?id=${encodeURIComponent(String(id))}`,
        {},
    );
}

/**
 * 银行卡展示名，如"招商银行 ****1234"
 *
 * @param card 银行卡
 */
export function bankCardLabel(card: MemberBankCard): string {
    const bank = card.bankName?.trim() || "银行卡";
    const tail = card.cardTail?.trim() || "****";
    return `${bank} ****${tail}`;
}
