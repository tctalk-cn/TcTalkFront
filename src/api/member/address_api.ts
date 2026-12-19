import http from "@/utils/http.ts";
import type {MemberAddress} from "@/models/book.ts";

/**
 * 会员收货地址接口（talk-user，网关前缀 /member_api）。
 *
 * 纸质书下单只传地址ID，收货人/电话/详细地址由后端按 memberId 回查校验，
 * 前端不再把地址字段直接塞进订单，避免被改价/改地址。
 */

/** 收货地址列表（含默认地址标记） */
export async function useAddressList() {
    return await http.get<{
        code: string,
        message: string,
        data: MemberAddress[],
    }>("/member_api/member/address/list");
}

/** 新增收货地址；成功后返回影响行数，需要重新拉列表拿 ID */
export async function useAddressAdd(address: Omit<MemberAddress, 'id'>) {
    return await http.post<{
        code: string,
        message: string,
        data: number,
    }>("/member_api/member/address/add", address);
}

/** 修改收货地址 */
export async function useAddressUpdate(id: string | number, address: Partial<MemberAddress>) {
    return await http.post<{
        code: string,
        message: string,
        data: number,
    }>(`/member_api/member/address/update/${id}`, address);
}

/** 删除收货地址 */
export async function useAddressDelete(id: string | number) {
    return await http.post<{
        code: string,
        message: string,
        data: number,
    }>(`/member_api/member/address/delete/${id}`);
}
