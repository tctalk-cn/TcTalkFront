/**
 * 身份证 OCR 识别结果（GET/POST /member_api/member/realName/ocr）。
 * 字段由后端归一化：日期是字符串，性别是 1/2，证号已去空格且 X 大写。
 */
export interface IdCardOcrResult {
    name: string | null;
    idCardNo: string | null;
    /** 性别：1男 2女（后端按证件号推导） */
    gender: number | null;
    nation: string | null;
    /** yyyy-MM-dd */
    birthday: string | null;
    address: string | null;
    /** 签发机关（国徽面，部分供应商不返回） */
    issueAuthority: string | null;
    /** 有效期起 yyyy-MM-dd */
    validFrom: string | null;
    /** 有效期止 yyyy-MM-dd，null 表示长期 */
    validTo: string | null;
    /** true = OCR 服务未配置时的演示数据，页面必须提示用户核对 */
    demo: boolean;
    /** 实际使用的供应商：mock / appcode */
    provider: string;
    /** 人像面图片地址（MinIO） */
    frontImageUrl: string | null;
    /** 识别提示文案 */
    message: string | null;
}

/**
 * 实名认证信息（GET /member_api/member/realName/info，字段已脱敏）。
 */
export interface RealNameInfo {
    authenticated: boolean;
    /** 脱敏姓名，如 张* */
    realName: string | null;
    /** 脱敏证件号，如 110101********5912 */
    idCardMasked: string | null;
    gender: number | null;
    birthday: string | null;
    nation: string | null;
    createTime: string | null;
}

/**
 * 提交实名认证入参。
 */
export interface RealNameSubmitPayload {
    realName: string;
    idCardNo: string;
    /** 人像面图片地址（OCR 接口返回，可空） */
    frontImageUrl?: string | null;
    backImageUrl?: string | null;
}
