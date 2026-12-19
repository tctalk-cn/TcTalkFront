import http from "@/utils/http.ts";

/**
 * 收款账户（提现打款落地账户）：银行卡 / 微信 / 支付宝。
 *
 * 账号在后端已脱敏（accountNoMask / display），前端不再自己拼脱敏规则；
 * 编辑时账号不回显，用户要改就重新输入一遍，避免完整卡号在页面/日志里流转。
 */
export interface CreatorPayoutAccount {
    id: string;
    /** ALIPAY / WECHAT / BANK */
    channel: string;
    /** 收款方式中文名，如「支付宝」 */
    channelText: string;
    /** 收款人姓名 */
    accountName: string;
    /** 脱敏账号，如 6222 **** **** 1234 */
    accountNoMask: string;
    /** 开户行（仅银行卡） */
    bankName: string;
    /** 是否默认收款账户 */
    defaultFlag: boolean;
    /** 一行摘要，如「支付宝 138****8888」 */
    display: string;
    createTime?: string;
}

interface ApiResult<T> {
    /** CommonResult.code，成功为数字 200 */
    code: number;
    message: string;
    data: T;
}

/** 收款方式编码 */
export type PayoutChannel = 'ALIPAY' | 'WECHAT' | 'BANK';

export interface PayoutAccountSaveParams {
    /** 有值表示修改，为空表示新增 */
    id?: string | number | null;
    channel: PayoutChannel;
    accountName: string;
    accountNo: string;
    /** 开户行，银行卡必填 */
    bankName?: string;
    asDefault?: boolean;
}

/** 把参数拼成 query：后端按 @RequestParam 接收，GET/POST 都走同一套编码 */
const toQuery = (params: Record<string, string | number | boolean | null | undefined>) => {
    const search = new URLSearchParams();
    Object.keys(params).forEach((key) => {
        const value = params[key];
        if (value !== undefined && value !== null && value !== '') {
            search.append(key, String(value));
        }
    });
    return search.toString();
};

/** 收款账户列表（默认账户置顶） */
export async function useCreatorPayoutAccounts() {
    return await http.get<ApiResult<CreatorPayoutAccount[]>>("/creation_api/creation/payout/accounts");
}

/** 新增 / 修改收款账户 */
export async function useCreatorPayoutSave(params: PayoutAccountSaveParams) {
    const query = toQuery({
        id: params.id ?? undefined,
        channel: params.channel,
        accountName: params.accountName,
        accountNo: params.accountNo,
        bankName: params.bankName ?? '',
        asDefault: params.asDefault ? 1 : 0,
    });
    return await http.post<ApiResult<CreatorPayoutAccount>>(
        `/creation_api/creation/payout/account/save?${query}`,
        {},
    );
}

/** 删除收款账户（删掉默认账户时后端会自动补一个默认） */
export async function useCreatorPayoutDelete(id: string | number) {
    return await http.post<ApiResult<boolean>>(
        `/creation_api/creation/payout/account/delete?${toQuery({id})}`,
        {},
    );
}

/** 设为默认收款账户 */
export async function useCreatorPayoutSetDefault(id: string | number) {
    return await http.post<ApiResult<CreatorPayoutAccount>>(
        `/creation_api/creation/payout/account/default?${toQuery({id})}`,
        {},
    );
}

/** 图片识别的回填结果：字段可能是空串（模型没看清），前端只在有值时覆盖表单 */
export interface PayoutOcrResult {
    /** ALIPAY / WECHAT / BANK */
    channel: string;
    channelText: string;
    accountName: string;
    accountNo: string;
    bankName: string;
    /** 实际识别方式：ollama / mock */
    provider: string;
    /** true 表示演示数据，必须提示用户核对/改写 */
    demo: boolean;
    message: string;
}

/**
 * 上传支付宝/微信收款截图或银行卡照片，让后端本地视觉模型识别并回填表单。
 * 走 multipart 上传（http.upload 已放宽到 30 分钟超时，足够覆盖模型冷启动）。
 */
export async function useCreatorPayoutOcr(file: File) {
    const form = new FormData();
    form.append('file', file);
    return await http.upload<ApiResult<PayoutOcrResult>>('/creation_api/creation/payout/account/ocr', form);
}
