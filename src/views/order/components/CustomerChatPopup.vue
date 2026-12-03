<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      :style="{ height: '84%' }"
      class="customer-chat-popup"
      @update:show="handleVisibleChange"
  >
    <div class="chat-panel">
      <!-- 顶部 -->
      <div class="chat-header">
        <div class="chat-header__avatar">
          <van-image
              v-if="agentAvatar"
              :src="agentAvatar"
              round
              width="36"
              height="36"
          />
          <div v-else class="avatar-placeholder">
            <van-icon name="service-o"/>
          </div>
        </div>
        <div class="chat-header__info">
          <p class="chat-header__name">{{ headerName }}</p>
          <p class="chat-header__status">
            <span class="dot" :class="connectionClass"></span>
            {{ headerStatus }}
          </p>
        </div>
        <div class="chat-header__actions">
          <span v-if="canClose" class="text-btn" @click="endSession">结束会话</span>
          <van-icon name="cross" class="close-btn" @click="handleVisibleChange(false)"/>
        </div>
      </div>

      <!-- 订单上下文：整卡可点击，支持查看详情 / 售后 / 权益 -->
      <div v-if="orderNo || productName" class="order-context">
        <CustomerOrderCard
            compact
            :order-id="orderId"
            :order-no="orderNo"
            :order-type="orderType"
            :product-name="productName"
            :product-img-url="productImgUrl"
            :order-status="orderStatus"
            :refund-status="refundStatus"
            :pay-amount="payAmount"
            @navigate="handleVisibleChange(false)"
        />
      </div>

      <!-- 消息列表 -->
      <div ref="messageListRef" class="message-list">
        <div v-if="loading" class="list-tip">正在接入客服…</div>
        <div v-else-if="!messages.length" class="list-tip">
          已为您建立会话，请描述遇到的问题，客服会尽快回复
        </div>

        <template v-for="(message, index) in messages" :key="messageKey(message, index)">
          <div v-if="showTimeDivider(index)" class="time-divider">
            {{ formatTime(message.createTime) }}
          </div>

          <!-- 系统消息 -->
          <div v-if="message.senderType === 'SYSTEM'" class="system-message">
            <span>{{ message.content }}</span>
          </div>

          <!-- 客服消息 -->
          <div v-else-if="message.senderType === 'AGENT'" class="message-row message-row--agent">
            <div class="message-avatar">
              <van-image v-if="message.senderAvatar" :src="message.senderAvatar" round width="32" height="32"/>
              <div v-else class="avatar-placeholder avatar-placeholder--small">
                <van-icon name="service-o"/>
              </div>
            </div>
            <!-- 订单卡片消息：支持点击查看详情 / 售后 / 权益 -->
            <CustomerOrderCard
                v-if="message.msgType === 'ORDER'"
                :content="message.content"
                :ext-json="message.extJson"
                :order-id="orderId"
                :order-no="orderNo"
                :order-type="orderType"
                :product-name="productName"
                :product-img-url="productImgUrl"
                :order-status="orderStatus"
                :refund-status="refundStatus"
                :pay-amount="payAmount"
                @navigate="handleVisibleChange(false)"
            />
            <div v-else class="bubble bubble--agent">
              <span>{{ message.content }}</span>
            </div>
          </div>

          <!-- 我的消息 -->
          <div v-else class="message-row message-row--member">
            <CustomerOrderCard
                v-if="message.msgType === 'ORDER'"
                :content="message.content"
                :ext-json="message.extJson"
                :order-id="orderId"
                :order-no="orderNo"
                :order-type="orderType"
                :product-name="productName"
                :product-img-url="productImgUrl"
                :order-status="orderStatus"
                :refund-status="refundStatus"
                :pay-amount="payAmount"
                @navigate="handleVisibleChange(false)"
            />
            <div v-else class="bubble bubble--member" :class="{ 'bubble--failed': message.failed }">
              <span>{{ message.content }}</span>
            </div>
            <div class="message-meta">
              <span v-if="message.sending" class="sending">发送中</span>
              <span v-else-if="message.failed" class="failed" @click="resend(message)">重发</span>
              <span v-else-if="message.readStatus === 1" class="read">已读</span>
            </div>
          </div>
        </template>

        <div v-if="typingTip" class="typing-tip">{{ typingTip }}</div>
      </div>

      <!-- 底部输入 -->
      <div class="chat-footer">
        <div v-if="sessionClosed" class="closed-tip">
          会话已结束
          <span class="text-btn" @click="reopenSession">重新发起</span>
        </div>
        <template v-else>
          <van-field
              v-model="draft"
              class="chat-input"
              type="textarea"
              rows="1"
              autosize
              maxlength="500"
              placeholder="请输入咨询内容，客服会尽快回复…"
              :disabled="loading"
              @keydown.enter.exact.prevent="sendMessage"
          />
          <van-button
              type="danger"
              size="small"
              round
              class="send-btn"
              :loading="sending"
              :disabled="!draft.trim() || loading"
              @click="sendMessage"
          >
            发送
          </van-button>
        </template>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { showToast } from 'vant'
import { useProfileStore } from '@/stores/member_store.ts'
import {
  useCloseCustomerSession,
  useEnterCustomerSession,
  useLoadCustomerMessages,
  useSendCustomerMessage,
} from '@/api/customer/customer_api.ts'
import type { CsMessage, CsSession, CustomerSessionDetail } from '@/models/customer.ts'
import { CustomerWsClient, type CustomerWsStatus } from '@/utils/customer_ws.ts'
import CustomerOrderCard from '@/views/order/components/CustomerOrderCard.vue'

const props = defineProps<{
  show: boolean
  orderId?: string
  orderNo?: string
  orderType?: string
  productName?: string
  productImgUrl?: string
  orderStatus?: number | string
  refundStatus?: number | string
  payAmount?: string
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'session-updated', session: CsSession): void
}>()

const profileStore = useProfileStore()

const detail = ref<CustomerSessionDetail | null>(null)
const session = ref<CsSession | null>(null)
const messages = ref<CsMessage[]>([])
const draft = ref('')
const loading = ref(false)
const sending = ref(false)
const wsStatus = ref<CustomerWsStatus>('CONNECTING')
const typingTip = ref('')
const messageListRef = ref<HTMLElement | null>(null)

let wsClient: CustomerWsClient | null = null
let typingTimer: number | undefined
let pollTimer: number | undefined

const sessionClosed = computed(() => session.value?.status === 2)
const canClose = computed(() => !!session.value && session.value.status !== 2)
const agentAvatar = computed(() => session.value?.agentAvatar || '')
const headerName = computed(() => {
  if (!session.value) {
    return '在线客服'
  }
  if (session.value.agentId && session.value.agentId !== '0') {
    return session.value.agentName || '在线客服'
  }
  return '等待客服接入'
})
const headerStatus = computed(() => {
  if (sessionClosed.value) {
    return '会话已结束'
  }
  switch (wsStatus.value) {
    case 'AUTHED':
      return session.value?.agentId && session.value.agentId !== '0' ? '在线，正在为您服务' : '排队中，客服稍后接入'
    case 'RECONNECTING':
      return '网络不稳定，正在重连…'
    case 'CONNECTED':
    case 'CONNECTING':
      return '正在连接客服…'
    default:
      return '连接已断开'
  }
})
const connectionClass = computed(() => ({
  'dot--on': wsStatus.value === 'AUTHED',
  'dot--warn': wsStatus.value === 'RECONNECTING' || wsStatus.value === 'CONNECTING',
  'dot--off': wsStatus.value === 'CLOSED',
}))

/**
 * 打开面板时接入会话，关闭时释放连接
 */
watch(() => props.show, (visible) => {
  if (visible) {
    void initSession()
  } else {
    dispose()
  }
})

onUnmounted(() => dispose())

async function initSession() {
  if (loading.value || (session.value && !sessionClosed.value)) {
    // 已建立会话：仅确保连接可用
    if (session.value && !wsClient) {
      connectWebSocket()
    }
    return
  }
  loading.value = true
  messages.value = []
  try {
    const res = await useEnterCustomerSession({
      orderId: props.orderId,
      orderNo: props.orderNo,
      orderType: props.orderType,
      productName: props.productName,
      productImgUrl: props.productImgUrl,
      entrySource: 'order_detail',
    })
    if (String(res?.code) !== '200' || !res.data) {
      showToast(res?.message || '客服接入失败，请稍后再试')
      emit('update:show', false)
      return
    }
    applyDetail(res.data)
    connectWebSocket()
    startPollingFallback()
  } catch (e: any) {
    console.error('进入客服会话失败', e)
    const status = e?.response?.status ?? e?.status
    if (status === 401) {
      showToast('登录已过期，请重新登录后再联系客服')
    } else {
      showToast('客服接入失败：' + (e?.message || status || '请稍后再试'))
    }
    emit('update:show', false)
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

function applyDetail(data: CustomerSessionDetail) {
  detail.value = data
  session.value = data.session
  messages.value = data.messages || []
  emit('session-updated', data.session)
  nextTick(scrollToBottom)
}

function connectWebSocket() {
  if (!session.value) {
    return
  }
  if (wsClient) {
    wsClient.close()
  }
  const url = detail.value?.websocketUrl || 'ws://127.0.0.1:8000/customer_api/ws/customer'
  wsClient = new CustomerWsClient({
    url,
    token: profileStore.token || '',
    sessionId: String(session.value.id),
    onStatusChange: (status) => {
      wsStatus.value = status
      if (status === 'AUTHED') {
        stopPollingFallback()
        sendRead()
      }
    },
    onMessage: handleWsMessage,
  })
  wsClient.connect()
}

function handleWsMessage(payload: any) {
  switch (payload.type) {
    case 'AUTH_ACK':
      if (payload.data) {
        applyDetail(payload.data)
      }
      break
    case 'MESSAGE':
      onIncomingMessage(payload.data?.message)
      if (payload.data?.session) {
        updateSession(payload.data.session)
      }
      sendRead()
      break
    case 'ACK':
      applyAck(payload.data)
      break
    case 'SESSION':
      if (payload.data) {
        updateSession(payload.data)
      }
      break
    case 'READ_NOTICE':
      if (payload.data?.readerType === 'AGENT') {
        messages.value.forEach((message) => {
          if (message.senderType === 'MEMBER') {
            message.readStatus = 1
          }
        })
      }
      break
    case 'TYPING':
      if (payload.data?.role === 'AGENT') {
        showTyping('客服正在输入…')
      }
      break
    case 'ERROR':
      showToast(payload.message || '消息发送失败')
      markSendingFailed()
      break
    default:
      break
  }
}

function onIncomingMessage(message?: CsMessage) {
  if (!message) {
    return
  }
  // 自己发送的消息已在本地占位，收到服务端回执后替换，避免重复
  if (message.clientMsgId) {
    const localIndex = messages.value.findIndex((item) => item.clientMsgId === message.clientMsgId)
    if (localIndex > -1) {
      messages.value.splice(localIndex, 1, {...message})
      scrollToBottom()
      return
    }
  }
  if (message.id && messages.value.some((item) => String(item.id) === String(message.id))) {
    return
  }
  messages.value.push(message)
  clearTyping()
  scrollToBottom()
}

function applyAck(data?: { clientMsgId?: string, message?: CsMessage }) {
  if (!data?.clientMsgId || !data.message) {
    return
  }
  const index = messages.value.findIndex((item) => item.clientMsgId === data.clientMsgId)
  if (index > -1) {
    messages.value.splice(index, 1, {...data.message})
  }
}

function updateSession(next?: CsSession) {
  if (!next) {
    return
  }
  session.value = next
  emit('session-updated', next)
}

async function sendMessage() {
  const content = draft.value.trim()
  if (!content || sending.value) {
    return
  }
  if (!session.value || sessionClosed.value) {
    showToast('会话已结束，请重新发起')
    return
  }
  const clientMsgId = generateClientMsgId()
  const localMessage: CsMessage = {
    id: clientMsgId,
    sessionId: String(session.value.id),
    clientMsgId,
    senderType: 'MEMBER',
    senderName: session.value.memberNickname || '',
    msgType: 'TEXT',
    content,
    readStatus: 0,
    sending: true,
  }
  messages.value.push(localMessage)
  draft.value = ''
  scrollToBottom()

  if (wsClient?.isReady()) {
    wsClient.sendChat(content, clientMsgId)
    // 兜底：5 秒未收到回执则标记失败
    window.setTimeout(() => {
      const current = messages.value.find((item) => item.clientMsgId === clientMsgId)
      if (current?.sending) {
        current.sending = false
        current.failed = true
      }
    }, 5000)
    return
  }

  // WebSocket 不可用时走 HTTP 降级通道
  sending.value = true
  try {
    const res = await useSendCustomerMessage({
      sessionId: String(session.value.id),
      content,
      msgType: 'TEXT',
      clientMsgId,
    })
    if (String(res?.code) === '200' && res.data) {
      applyAck({clientMsgId, message: res.data})
    } else {
      throw new Error(res?.message || '发送失败')
    }
  } catch (e) {
    const current = messages.value.find((item) => item.clientMsgId === clientMsgId)
    if (current) {
      current.sending = false
      current.failed = true
    }
    showToast('消息发送失败，请重试')
  } finally {
    sending.value = false
  }
}

async function resend(message: CsMessage) {
  if (!message.content) {
    return
  }
  const index = messages.value.findIndex((item) => item.clientMsgId === message.clientMsgId)
  if (index > -1) {
    messages.value.splice(index, 1)
  }
  draft.value = message.content
  await sendMessage()
}

function endSession() {
  if (!session.value) {
    return
  }
  const sessionId = String(session.value.id)
  useCloseCustomerSession({sessionId, reason: '客户主动结束'}).then((res) => {
    if (String(res?.code) === '200' && res.data) {
      updateSession(res.data)
      showToast('会话已结束')
    } else {
      showToast(res?.message || '结束会话失败')
    }
  }).catch(() => showToast('结束会话失败'))
}

function reopenSession() {
  session.value = null
  detail.value = null
  void initSession()
}

function sendRead() {
  if (!session.value) {
    return
  }
  if (wsClient?.isReady()) {
    wsClient.sendRead()
  }
}

function handleVisibleChange(visible: boolean) {
  emit('update:show', visible)
}

function dispose() {
  stopPollingFallback()
  clearTyping()
  if (wsClient) {
    wsClient.close()
    wsClient = null
  }
}

/**
 * WebSocket 未就绪时轮询兜底，保证弱网下仍能看到客服回复
 */
function startPollingFallback() {
  stopPollingFallback()
  pollTimer = window.setInterval(async () => {
    if (!session.value || wsStatus.value === 'AUTHED') {
      return
    }
    try {
      const res = await useLoadCustomerMessages(String(session.value.id), undefined, 20)
      if (String(res?.code) === '200' && Array.isArray(res.data)) {
        const merged = res.data.map((item) => {
          const local = messages.value.find((msg) => msg.clientMsgId && msg.clientMsgId === item.clientMsgId)
          return local ? {...item, sending: undefined, failed: undefined} : item
        })
        messages.value = merged
        scrollToBottom()
      }
    } catch (e) {
      // 轮询失败不打扰用户，等待 WebSocket 重连
    }
  }, 4000)
}

function stopPollingFallback() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = undefined
  }
}

function showTyping(text: string) {
  typingTip.value = text
  if (typingTimer) {
    clearTimeout(typingTimer)
  }
  typingTimer = window.setTimeout(() => {
    typingTip.value = ''
  }, 3000)
}

function clearTyping() {
  typingTip.value = ''
  if (typingTimer) {
    clearTimeout(typingTimer)
    typingTimer = undefined
  }
}

function markSendingFailed() {
  const pending = messages.value.find((item) => item.sending)
  if (pending) {
    pending.sending = false
    pending.failed = true
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (messageListRef.value) {
      messageListRef.value.scrollTop = messageListRef.value.scrollHeight
    }
  })
}

function messageKey(message: CsMessage, index: number) {
  return message.id ? `m-${message.id}` : `l-${message.clientMsgId || index}`
}

function showTimeDivider(index: number) {
  if (index === 0) {
    return true
  }
  const current = parseTime(messages.value[index]?.createTime)
  const previous = parseTime(messages.value[index - 1]?.createTime)
  if (!current || !previous) {
    return false
  }
  return current - previous > 5 * 60 * 1000
}

function parseTime(value?: string) {
  if (!value) {
    return 0
  }
  const date = new Date(value.replace(/-/g, '/'))
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

function formatTime(value?: string) {
  const timestamp = parseTime(value)
  if (!timestamp) {
    return value || ''
  }
  const date = new Date(timestamp)
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  if (sameDay) {
    return `${hours}:${minutes}`
  }
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${month}-${day} ${hours}:${minutes}`
}

function generateClientMsgId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}
</script>

<style scoped lang="scss">
.customer-chat-popup {
  overflow: hidden;

  .chat-panel {
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #f7f8fa;
  }

  .chat-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 16px;
    background: #fff;
    border-bottom: 1px solid #f2f3f5;

    .chat-header__avatar {
      width: 36px;
      height: 36px;
      flex: 0 0 36px;
    }

    .avatar-placeholder {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(238, 10, 36, 0.08);
      color: #ee0a24;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
    }

    .avatar-placeholder--small {
      width: 32px;
      height: 32px;
      font-size: 17px;
    }

    .chat-header__info {
      flex: 1;
      min-width: 0;

      .chat-header__name {
        margin: 0;
        font-size: 15px;
        font-weight: 600;
        color: #323233;
      }

      .chat-header__status {
        margin: 4px 0 0;
        font-size: 12px;
        color: #969799;
        display: flex;
        align-items: center;
        gap: 5px;
      }
    }

    .chat-header__actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c8c9cc;

    &.dot--on {
      background: #07c160;
    }

    &.dot--warn {
      background: #ff976a;
    }

    &.dot--off {
      background: #ee0a24;
    }
  }

  .text-btn {
    font-size: 12px;
    color: #ee0a24;
    cursor: pointer;
  }

  .close-btn {
    font-size: 18px;
    color: #969799;
    cursor: pointer;
  }

  .order-context {
    margin: 10px 12px 0;
    padding-bottom: 6px;
    border-radius: 12px;
    background: #fff;
    overflow: hidden;
  }

  .message-list {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px 4px;

    .list-tip {
      text-align: center;
      font-size: 12px;
      color: #969799;
      padding: 18px 0;
    }

    .time-divider {
      text-align: center;
      font-size: 11px;
      color: #c8c9cc;
      margin: 10px 0 8px;
    }

    .system-message {
      text-align: center;
      margin: 8px 0;

      span {
        display: inline-block;
        max-width: 86%;
        padding: 5px 10px;
        border-radius: 10px;
        background: rgba(0, 0, 0, 0.04);
        color: #969799;
        font-size: 12px;
        line-height: 1.5;
      }
    }

    .message-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 8px 0;

      &.message-row--member {
        justify-content: flex-end;
      }

      .message-avatar {
        width: 32px;
        height: 32px;
        flex: 0 0 32px;
      }

      .bubble {
        max-width: 70%;
        padding: 9px 12px;
        border-radius: 12px;
        font-size: 14px;
        line-height: 1.5;
        word-break: break-word;
        white-space: pre-wrap;
      }

      .bubble--agent {
        background: #fff;
        color: #323233;
      }

      .bubble--member {
        background: #ee0a24;
        color: #fff;
      }

      .bubble--failed {
        background: #fde2e5;
        color: #ee0a24;
      }

      .message-meta {
        display: flex;
        align-items: flex-end;
        font-size: 11px;
        color: #969799;
        padding-bottom: 2px;

        .sending {
          color: #c8c9cc;
        }

        .failed {
          color: #ee0a24;
          cursor: pointer;
        }

        .read {
          color: #969799;
        }
      }
    }

    .typing-tip {
      font-size: 12px;
      color: #969799;
      margin: 4px 0 8px 40px;
    }
  }

  .chat-footer {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
    background: #fff;
    border-top: 1px solid #f2f3f5;

    .chat-input {
      flex: 1;
      background: #f7f8fa;
      border-radius: 10px;
      padding: 6px 10px !important;

      :deep(.van-field__control) {
        max-height: 90px;
      }
    }

    .send-btn {
      flex: 0 0 auto;
      min-width: 62px;
    }

    .closed-tip {
      width: 100%;
      text-align: center;
      font-size: 13px;
      color: #969799;
    }
  }
}
</style>
