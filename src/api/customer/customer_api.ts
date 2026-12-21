import http from "@/utils/http.ts";
import {CsMessage, CsSession, CustomerSessionDetail, EnterSessionParams} from "@/models/customer.ts";

/**
 * 进入客服会话
 */
export async function useEnterCustomerSession(params: EnterSessionParams) {
    return await http.post<{
        code: string,
        message: string,
        data: CustomerSessionDetail
    }>("/customer_api/customer/session/enter", params);
}

/**
 * 查询会话详情
 */
export async function useFindCustomerSession(sessionId: string) {
    return await http.get<{
        code: string,
        message: string,
        data: CustomerSessionDetail
    }>("/customer_api/customer/session/" + sessionId);
}

/**
 * 拉取历史消息
 */
export async function useLoadCustomerMessages(sessionId: string, beginMessageId?: string, pageSize = 20) {
    return await http.get<{
        code: string,
        message: string,
        data: CsMessage[]
    }>("/customer_api/customer/session/" + sessionId + "/messages", {beginMessageId, pageSize});
}

/**
 * 发送消息（WebSocket 不可用时的降级通道）
 */
export async function useSendCustomerMessage(params: {
    sessionId: string,
    content: string,
    msgType?: string,
    clientMsgId?: string
}) {
    return await http.post<{
        code: string,
        message: string,
        data: CsMessage
    }>("/customer_api/customer/session/message", params);
}

/**
 * 标记已读
 */
export async function useReadCustomerSession(sessionId: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean
    }>("/customer_api/customer/session/" + sessionId + "/read");
}

/**
 * 主动转人工：AI 托管会话进入坐席排队
 */
export async function useRequestHumanAgent(sessionId: string) {
    return await http.post<{
        code: string,
        message: string,
        data: CsSession
    }>("/customer_api/customer/session/" + sessionId + "/human");
}

/**
 * 结束会话
 */
export async function useCloseCustomerSession(params: { sessionId: string, reason?: string }) {
    return await http.post<{
        code: string,
        message: string,
        data: CsSession
    }>("/customer_api/customer/session/close", params);
}

/**
 * 查本会话自己的评价，没评过返回 data=null（评价页据此决定显示问卷还是已评价状态）
 */
export async function useGetSessionEval(sessionId: string) {
    return await http.get<{
        code: string,
        message: string,
        data: {
            id: string | number;
            sessionId: string | number;
            score: number;
            tags?: string;
            comment?: string;
            createTime?: string;
        } | null
    }>("/customer_api/customer/session/" + sessionId + "/eval");
}

/**
 * 提交满意度评价：1-5 星，可带标签与文字。
 * 后端按「会话+类型」唯一键幂等，重复提交返回原记录，不会覆盖。
 */
export async function useSubmitSessionEval(params: {
    sessionId: string,
    score: number,
    tags?: string,
    comment?: string
}) {
    return await http.post<{
        code: string,
        message: string,
        data: {
            id: string | number;
            score: number;
            tags?: string;
            comment?: string;
        }
    }>("/customer_api/customer/session/eval", params);
}
