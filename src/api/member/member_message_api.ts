import http from "@/utils/http.ts";
import type {MemberMessage} from "@/models/member_message.ts";

const BASE = "/member_api/member/message";

/**
 * 我的消息列表（分页）
 */
export async function useListMessages(type: string | undefined, page: number, pageSize: number) {
    return await http.get<{
        code: number;
        message: string;
        data: {list: MemberMessage[]; total: number};
    }>(`${BASE}/list`, {type, page, pageSize});
}

/**
 * 未读数（角标）
 */
export async function useUnreadCount() {
    return await http.get<{
        code: number;
        message: string;
        data: number;
    }>(`${BASE}/unreadCount`);
}

/**
 * 标记单条已读
 */
export async function useReadMessage(id: string | number) {
    return await http.post<{
        code: number;
        message: string;
        data: boolean;
    }>(`${BASE}/read?id=${encodeURIComponent(String(id))}`, {});
}

/**
 * 全部已读
 */
export async function useReadAllMessages() {
    return await http.post<{
        code: number;
        message: string;
        data: number;
    }>(`${BASE}/readAll`, {});
}
