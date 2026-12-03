/**
 * 客服会话 WebSocket 客户端
 * 负责鉴权、心跳、断线重连与发送缓冲
 */

export type CustomerWsStatus = 'CONNECTING' | 'CONNECTED' | 'AUTHED' | 'RECONNECTING' | 'CLOSED';

export interface CustomerWsOptions {
    /**
     * 服务端下发的连接地址，例如 ws://127.0.0.1:8000/customer_api/ws/customer
     */
    url: string;
    token: string;
    sessionId: string;
    onMessage: (payload: any) => void;
    onStatusChange?: (status: CustomerWsStatus) => void;
}

export class CustomerWsClient {
    private socket?: WebSocket;
    private readonly options: CustomerWsOptions;
    private manualClosed = false;
    private authed = false;
    private reconnectAttempts = 0;
    private reconnectTimer?: number;
    private heartbeatTimer?: number;
    /**
     * 未鉴权前发送的消息先入队，鉴权成功后统一发送
     */
    private pendingMessages: string[] = [];

    constructor(options: CustomerWsOptions) {
        this.options = options;
    }

    /**
     * 建立连接
     */
    connect() {
        this.manualClosed = false;
        this.closeSocket();
        this.options.onStatusChange?.('CONNECTING');

        const query = new URLSearchParams({
            token: this.options.token || '',
            role: 'MEMBER',
            sessionId: this.options.sessionId,
        });
        const url = `${this.options.url}${this.options.url.includes('?') ? '&' : '?'}${query.toString()}`;

        try {
            this.socket = new WebSocket(url);
        } catch (e) {
            console.error('客服WebSocket创建失败', e);
            this.scheduleReconnect();
            return;
        }

        this.socket.onopen = () => {
            this.reconnectAttempts = 0;
            this.options.onStatusChange?.('CONNECTED');
            this.sendRaw(JSON.stringify({
                type: 'AUTH',
                sessionId: this.options.sessionId,
            }));
            this.startHeartbeat();
        };

        this.socket.onmessage = (event) => {
            let payload: any;
            try {
                payload = JSON.parse(event.data);
            } catch (e) {
                console.warn('客服WebSocket报文解析失败', event.data);
                return;
            }
            if (payload.type === 'AUTH_ACK') {
                this.authed = true;
                this.options.onStatusChange?.('AUTHED');
                this.flushPending();
            }
            if (payload.type === 'PONG') {
                return;
            }
            this.options.onMessage(payload);
        };

        this.socket.onclose = () => {
            this.stopHeartbeat();
            this.authed = false;
            if (this.manualClosed) {
                this.options.onStatusChange?.('CLOSED');
                return;
            }
            this.scheduleReconnect();
        };

        this.socket.onerror = () => {
            // onclose 会紧随其后触发，重连逻辑统一在 onclose 处理
        };
    }

    /**
     * 发送聊天消息
     */
    sendChat(content: string, clientMsgId: string, msgType = 'TEXT') {
        this.send({
            type: 'CHAT',
            sessionId: this.options.sessionId,
            content,
            msgType,
            clientMsgId,
        });
    }

    /**
     * 上报已读
     */
    sendRead() {
        this.send({
            type: 'READ',
            sessionId: this.options.sessionId,
        });
    }

    /**
     * 发送输入中状态
     */
    sendTyping() {
        this.send({
            type: 'TYPING',
            sessionId: this.options.sessionId,
        });
    }

    /**
     * 是否已鉴权可用
     */
    isReady() {
        return !!this.socket && this.socket.readyState === WebSocket.OPEN && this.authed;
    }

    /**
     * 主动关闭，不再重连
     */
    close() {
        this.manualClosed = true;
        this.stopHeartbeat();
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = undefined;
        }
        this.closeSocket();
        this.options.onStatusChange?.('CLOSED');
    }

    private send(payload: Record<string, any>) {
        const text = JSON.stringify(payload);
        if (this.socket && this.socket.readyState === WebSocket.OPEN && this.authed) {
            this.sendRaw(text);
            return;
        }
        // 尚未鉴权：入队，避免握手期间丢消息
        if (!this.manualClosed) {
            this.pendingMessages.push(text);
        }
    }

    private sendRaw(text: string) {
        try {
            this.socket?.send(text);
        } catch (e) {
            console.warn('客服WebSocket发送失败', e);
        }
    }

    private flushPending() {
        const queue = this.pendingMessages;
        this.pendingMessages = [];
        queue.forEach((text) => this.sendRaw(text));
    }

    private startHeartbeat() {
        this.stopHeartbeat();
        this.heartbeatTimer = window.setInterval(() => {
            this.sendRaw(JSON.stringify({type: 'PING'}));
        }, 25000);
    }

    private stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = undefined;
        }
    }

    private scheduleReconnect() {
        if (this.manualClosed) {
            return;
        }
        this.reconnectAttempts += 1;
        const delay = Math.min(1000 * this.reconnectAttempts, 10000);
        this.options.onStatusChange?.('RECONNECTING');
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
        }
        this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
    }

    private closeSocket() {
        if (!this.socket) {
            return;
        }
        this.socket.onopen = null;
        this.socket.onmessage = null;
        this.socket.onclose = null;
        this.socket.onerror = null;
        if (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING) {
            this.socket.close();
        }
        this.socket = undefined;
    }
}
