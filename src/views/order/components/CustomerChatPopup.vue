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
              v-if="agentAvatar && !aiMode"
              :src="agentAvatar"
              round
              width="36"
              height="36"
          />
          <div v-else-if="aiMode" class="ai-avatar ai-avatar--lg" aria-label="AI 助手">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 3.4V5.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
              <circle cx="12" cy="2.5" r="1.25" fill="currentColor"/>
              <rect x="4.6" y="5.4" width="14.8" height="12.2" rx="4" stroke="currentColor" stroke-width="1.7"/>
              <circle cx="9.3" cy="11.2" r="1.3" fill="currentColor"/>
              <circle cx="14.7" cy="11.2" r="1.3" fill="currentColor"/>
              <path d="M9.8 14.4h4.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
          </div>
          <div v-else class="avatar-placeholder avatar-placeholder--lg">
            <van-icon name="service-o"/>
          </div>
        </div>
        <div class="chat-header__info">
          <p class="chat-header__name">{{ headerName }}</p>
          <p class="chat-header__status">
            <span class="dot" :class="connectionClass"></span>
            {{ headerStatus }}
          </p>
          <p v-if="detail?.humanWorkText" class="chat-header__worktime" :class="{ 'chat-header__worktime--off': detail.humanOnline === false }">
            {{ detail.humanOnline === false ? '当前非服务时段，可留言' : '服务时间' }} {{ detail.humanWorkText }}
          </p>
        </div>
        <div class="chat-header__actions">
          <span v-if="aiMode" class="text-btn text-btn--human" @click="requestHuman">转人工</span>
          <span v-if="canClose" class="text-btn" @click="endSession">结束会话</span>
          <van-icon name="cross" class="close-btn" @click="handleVisibleChange(false)"/>
        </div>
      </div>

      <!-- 业务上下文：专辑/会员支付/电子书/打赏进线时，顶部交代「这轮由谁接待、能问什么」，
           而不是套一张订单卡（订单卡对这几类商品并不成立） -->
      <div v-if="chatContext !== 'ORDER'" class="album-context">
        <van-image
            v-if="productImgUrl"
            :src="absoluteUrl(productImgUrl)"
            round
            width="36"
            height="36"
            class="album-context__cover"
        />
        <div class="album-context__info">
          <p class="album-context__name">{{ productName || contextMeta.barTitle }}</p>
          <p class="album-context__sub">{{ contextMeta.subtitle }}</p>
        </div>
      </div>

      <!-- 订单上下文：整卡可点击，支持查看详情 / 售后 / 权益 -->
      <div v-else-if="orderNo || productName" class="order-context">
        <CustomerOrderCard
            compact
            :order-id="orderId"
            :order-no="orderNo"
            :order-type="orderType"
            :product-name="productName"
            :product-img-url="productImgUrl"
            :order-status="orderStatus"
            :refund-status="refundStatus"
            :refund-status-text="refundStatusText"
            :pay-amount="payAmount"
            @navigate="handleVisibleChange(false)"
        />
      </div>

      <!-- 消息列表 -->
      <div ref="messageListRef" class="message-list" @scroll.passive="onListScroll">
        <div ref="messageListBodyRef" class="message-list__body">
        <div v-if="loading" class="list-tip">正在接入客服…</div>
        <div v-else-if="!messages.length" class="welcome-panel">
          <p class="welcome-title">您好，{{ session?.memberNickname || '会员' }}，{{ contextMeta.aiName }}为您服务</p>
          <p class="welcome-sub">{{ contextMeta.emptyTip }}</p>
          <template v-if="hotFaq.length">
            <p class="welcome-label">热门问题 <span class="welcome-refresh" @click="refreshHotFaq">换一换</span></p>
            <div class="welcome-faqs">
              <span
                  v-for="faq in hotFaq"
                  :key="faq.id"
                  class="welcome-faq"
                  @click="onFaqQuestion(faq)"
              >{{ faq.question }}</span>
            </div>
          </template>
        </div>

        <template v-for="(message, index) in messages" :key="messageKey(message, index)">
          <div v-if="showTimeDivider(index)" class="time-divider">
            {{ formatTime(message.createTime) }}
          </div>

          <!-- 系统消息 / 系统下发的订单卡片 -->
          <div
              v-if="message.senderType === 'SYSTEM'"
              class="system-message"
              :class="{ 'system-message--card': message.msgType === 'ORDER' || isEvalCard(message), 'system-message--notice': message.msgType !== 'ORDER' && !isEvalCard(message) && isNotice(message.content) }"
          >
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
            <!-- 会话结束下发的评价卡：可点，评过则回显星级 -->
            <CustomerEvalCard
                v-else-if="isEvalCard(message)"
                :session-id="String(session?.id || '')"
                :content="message.content"
                :ext-json="message.extJson"
            />
            <span v-else>{{ message.content }}</span>

            <div v-if="message.quickReplies?.length" class="quick-replies">
              <span
                  v-for="question in message.quickReplies"
                  :key="question"
                  class="quick-reply"
                  @click="sendQuickReply(question)"
              >{{ question }}</span>
            </div>
          </div>

          <!-- 客服消息 -->
          <div v-else-if="message.senderType === 'AGENT'" class="message-row message-row--agent">
            <div class="message-avatar">
              <van-image v-if="message.senderAvatar" :src="message.senderAvatar" round width="32" height="32"/>
              <div v-else-if="isAiMessage(message)" class="ai-avatar" aria-label="AI 助手">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 3.4V5.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                  <circle cx="12" cy="2.5" r="1.25" fill="currentColor"/>
                  <rect x="4.6" y="5.4" width="14.8" height="12.2" rx="4" stroke="currentColor" stroke-width="1.7"/>
                  <circle cx="9.3" cy="11.2" r="1.3" fill="currentColor"/>
                  <circle cx="14.7" cy="11.2" r="1.3" fill="currentColor"/>
                  <path d="M9.8 14.4h4.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                </svg>
              </div>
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
            <!-- 专辑卡片消息：AI 查完档案后补发的结构化卡片 -->
            <CustomerAlbumCard
                v-else-if="message.msgType === 'ALBUM'"
                :content="message.content"
                :ext-json="message.extJson"
            />
            <!-- 退款卡片消息：政策评估为可自助退款后下发，申请由会员在卡片上自行提交 -->
            <CustomerRefundCard
                v-else-if="message.msgType === 'REFUND'"
                :content="message.content"
                :ext-json="message.extJson"
                @apply="onRefundCardApply"
            />
            <!-- 图片消息：用户上传的订单截图/实物照片由客服回传，点击可看大图 -->
            <van-image
                v-else-if="message.msgType === 'IMAGE'"
                :src="absoluteUrl(message.content)"
                class="image-bubble image-bubble--agent"
                radius="12"
                fit="cover"
                @click="previewImage(message.content)"
            />
            <div
                v-else
                class="bubble bubble--agent"
                :class="{ 'bubble--streaming': message.streaming, 'bubble--folded': !message.streaming && isFolded(message) }"
                v-html="renderMessage(message)"
            ></div>
            <!-- 长文折叠：回答超长时默认折叠为数行，点「查看全部/收起」切换，流式打字过程中不打断 -->
            <div
                v-if="!message.streaming && isLongMessage(message)"
                class="bubble-fold"
                @click="toggleFold(message)"
            >{{ isFolded(message) ? '查看全部' : '收起' }}</div>
            <!-- 相关问题：点选直接作为一句话继续咨询 -->
            <div v-if="relatedMap[Number(message.id)]?.length" class="related-questions">
              <span
                  v-for="faq in relatedMap[Number(message.id)]"
                  :key="faq.id"
                  class="related-item"
                  @click="onFaqQuestion(faq)"
              >{{ faq.question }}</span>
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
            <!-- 我发的图片：举证照片先本地预览，失败时角标提示可重发 -->
            <div
                v-else-if="message.msgType === 'IMAGE'"
                class="image-bubble image-bubble--member"
                :class="{ 'image-bubble--failed': message.failed }"
            >
              <van-image
                  :src="absoluteUrl(message.content)"
                  radius="12"
                  fit="cover"
                  @click="previewImage(message.content)"
              />
            </div>
            <div v-else class="bubble bubble--member" :class="{ 'bubble--failed': message.failed }" v-html="renderMessage(message)"></div>
            <div class="message-meta">
              <span v-if="message.sending" class="sending">发送中</span>
              <span v-else-if="message.failed" class="failed" @click="resend(message)">重发</span>
              <span v-else-if="message.readStatus === 1" class="read">已读</span>
            </div>
          </div>
        </template>

        <div v-if="typingTip" class="typing-tip">{{ typingTip }}</div>
        </div>
      </div>

      <!-- 评价邀请：会话刚结束、窗口还开着时引导一次，错过就只剩消息中心入口 -->
      <div v-if="evalInvite" class="eval-invite">
        <span class="eval-invite__text">本次服务还满意吗？1 分钟给个评价</span>
        <button class="eval-invite__btn" @click="goEval">去评价</button>
        <van-icon name="cross" class="eval-invite__close" @click="evalInvite = null"/>
      </div>

      <!-- 上滑看历史时，新消息用浮标提示，点一下回到底部 -->
      <transition name="jump-fade">
        <div v-if="showJumpBottom" class="jump-bottom" @click="jumpToBottom">
          <van-icon name="arrow-down"/>
          <span>回到最新</span>
        </div>
      </transition>

      <!-- 底部输入 -->
      <div class="chat-footer">
        <div v-if="sessionClosed" class="closed-tip">
          会话已结束
          <span class="text-btn" @click="reopenSession">重新发起</span>
        </div>
        <template v-else>
          <!-- 输入联想：按关键词下拉命中知识库问题，点选直接发送 -->
          <div v-if="suggestions.length" class="suggest-panel">
            <div v-for="faq in suggestions" :key="faq.id" class="suggest-item" @click="pickSuggestion(faq)">
              <van-icon name="search" class="suggest-icon"/>
              <span class="suggest-text">{{ faq.question }}</span>
            </div>
          </div>
          <!-- 输入区上方推荐问题条：仅在输入框为空、且还没主动发过消息时展示；开始打字或发过消息后自然收起，不持续打扰 -->
          <div v-if="footerQuickList.length && !draft.trim() && !hasSent" class="footer-quick">
            <span
                v-for="(item, idx) in footerQuickList"
                :key="idx"
                class="footer-quick__item"
                @click="sendQuickReply(item)"
            >{{ item }}</span>
          </div>
          <!-- 表情面板 -->
          <div v-if="emojiVisible" class="emoji-panel">
            <span
                v-for="emoji in EMOJIS"
                :key="emoji"
                class="emoji-item"
                @click="insertEmoji(emoji)"
            >{{ emoji }}</span>
          </div>
          <div class="chat-footer__row">
            <!-- 图片举证入口：虚拟商品/打赏纠纷往往需要订单截图或实物照片，纯文字说不清 -->
            <van-icon
                name="photograph"
                class="image-toggle"
                @click="openImagePicker"
            />
            <van-field
                ref="inputRef"
                v-model="draft"
                class="chat-input"
                type="textarea"
                rows="1"
                autosize
                maxlength="500"
                placeholder="请输入咨询内容，客服会尽快回复…"
                :disabled="loading"
                @keydown.enter.exact.prevent="sendMessage"
                @input="onDraftInput"
                @blur="rememberCursor"
            />
            <van-icon
                name="smile-o"
                class="emoji-toggle"
                :class="{ 'emoji-toggle--active': emojiVisible }"
                @click="toggleEmoji"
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
          </div>
          <!-- 相册 / 拍照两个入口分开发起：accept 相同，靠 capture 唤起系统相机 -->
          <input
              ref="albumInputRef"
              type="file"
              accept="image/*"
              class="hidden-file-input"
              @change="onImagePicked"
          />
          <input
              ref="cameraInputRef"
              type="file"
              accept="image/*"
              capture="environment"
              class="hidden-file-input"
              @change="onImagePicked"
          />
        </template>
      </div>
    </div>

    <!-- 图片来源选择（相册 / 拍照） -->
    <van-action-sheet
        v-model:show="imageSheetVisible"
        :actions="imageActions"
        cancel-text="取消"
        close-on-click-action
        teleport="body"
        @select="onSelectImageSource"
    />

    <!-- 退款申请弹窗：退款卡片点击后复用既有售后表单，由会员本人提交，AI 不代客申请 -->
    <RefundApplyPopup
        v-model:show="refundPopupVisible"
        :order="refundOrder"
        :submit-loading="refundLoading"
        @submit="handleRefundSubmit"
    />
  </van-popup>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { closeToast, showImagePreview, showLoadingToast, showToast } from 'vant'
import { useProfileStore } from '@/stores/member_store.ts'
import { useUploadChatImage } from '@/api/member/member_api.ts'
import {
  useCloseCustomerSession,
  useEnterCustomerSession,
  useFaqClick,
  useFaqHot,
  useFaqRelated,
  useFaqSearch,
  useLoadCustomerMessages,
  useRequestHumanAgent,
  useSendCustomerMessage,
} from '@/api/customer/customer_api.ts'
import type { CsMessage, CsSession, CustomerSessionDetail, FaqItem } from '@/models/customer.ts'
import { CustomerWsClient, type CustomerWsStatus } from '@/utils/customer_ws.ts'
import CustomerOrderCard from '@/views/order/components/CustomerOrderCard.vue'
import CustomerAlbumCard from '@/views/order/components/CustomerAlbumCard.vue'
import CustomerEvalCard from '@/views/order/components/CustomerEvalCard.vue'
import CustomerRefundCard from '@/views/order/components/CustomerRefundCard.vue'
import RefundApplyPopup from '@/views/order/components/RefundApplyPopup.vue'
import { useOrderStore } from '@/stores/order_store.ts'
import type { OrderDTO } from '@/models/order.ts'
import type { ApplyRefundParams } from '@/models/refund.ts'
import type { CsRefundCardExt } from '@/models/customer.ts'

const props = defineProps<{
  show: boolean
  orderId?: string
  orderNo?: string
  orderType?: string
  productName?: string
  productImgUrl?: string
  orderStatus?: number | string
  refundStatus?: number | string
  /** 售后状态精确文案（如「售后审核中」），优先于三档退款状态展示 */
  refundStatusText?: string
  payAmount?: string
  /** 进线来源：order_detail 订单 / album_detail 专辑详情 / album_play 专辑播放页 */
  entrySource?: string
  /** 发送消息拿到回执后是否自动收起弹窗：默认关闭；仅单轮即走入口显式开启，多轮咨询场景不要传，避免打断连续对话 */
  closeOnSend?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'session-updated', session: CsSession): void
}>()

const profileStore = useProfileStore()
const orderStore = useOrderStore()

// ================== 退款卡片 -> 售后申请弹窗 ==================
const refundPopupVisible = ref(false)
const refundLoading = ref(false)
const refundOrder = ref<OrderDTO | null>(null)

/**
 * 退款卡片点击：用卡片 ext 与会话上下文组装一笔订单对象，复用既有售后弹窗。
 * 订单ID 优先用会话锚定订单（props.orderId）；卡片只带订单号，orderId 由进线上下文提供。
 */
function onRefundCardApply(ext: CsRefundCardExt) {
  const orderNo = ext.orderNo || props.orderNo || session.value?.orderNo || ''
  const orderId = props.orderId || session.value?.orderId || ''
  refundOrder.value = {
    id: orderId,
    orderNo,
    orderType: props.orderType || session.value?.orderType || '',
    productName: ext.productName || props.productName || session.value?.productName || '',
    amountPaid: ext.refundableAmount || props.payAmount || '',
    amountTotal: ext.refundableAmount || props.payAmount || '',
    orderImgUrl: props.productImgUrl || '',
    items: [],
  } as OrderDTO
  refundPopupVisible.value = true
}

/** 提交退款申请：与订单列表/详情同一套 store 接口，成功后由平台审核，不承诺到账时间 */
async function handleRefundSubmit(payload: ApplyRefundParams) {
  if (!refundOrder.value) {
    return
  }
  const orderNo = refundOrder.value.orderNo
  if (!refundOrder.value.id || !orderNo) {
    showToast('订单信息不完整，请返回订单详情后再申请退款')
    refundPopupVisible.value = false
    return
  }
  const isReward = refundOrder.value.orderType === 'CONTENT_REWARD'
  const isVip = ['VIP', 'MEMBERSHIP_OPEN', 'MEMBERSHIP_RENEW']
      .includes(String(refundOrder.value.orderType || '').toUpperCase())
  refundLoading.value = true
  try {
    const res = await orderStore.applyRefund(refundOrder.value.id, orderNo, payload)
    if (!res?.code || String(res.code) !== '200') {
      showToast(res?.message || (isReward ? '申诉提交失败' : '退款申请提交失败'))
      return
    }
    showToast(isReward
        ? '申诉已提交，平台将在 1-3 个工作日内审核'
        : isVip
            ? '退款申请已提交，平台客服审核通过后会员权益立即失效'
            : '退款申请已提交，平台客服处理中')
    refundPopupVisible.value = false
  } catch (e: any) {
    showToast(e?.message || '提交失败，请稍后重试')
  } finally {
    refundLoading.value = false
  }
}

const detail = ref<CustomerSessionDetail | null>(null)
const session = ref<CsSession | null>(null)
const messages = ref<CsMessage[]>([])
const draft = ref('')
const loading = ref(false)
const sending = ref(false)
/** 会话内是否已主动发出过消息：发出后输入区推荐条不再常驻，避免持续打扰 */
const hasSent = ref(false)
/** 等待回执后自动关闭弹窗的那条本地消息 clientMsgId；空表示本次发送不触发自动关闭 */
let pendingCloseMsgId: string | undefined
/** 自动关闭弹窗定时器，组件销毁/手动关闭时清理 */
let closeOnSendTimer: number | undefined
const wsStatus = ref<CustomerWsStatus>('CONNECTING')
const typingTip = ref('')
const messageListRef = ref<HTMLElement | null>(null)
const messageListBodyRef = ref<HTMLElement | null>(null)
const inputRef = ref<any>(null)
const emojiVisible = ref(false)
/** 是否跟随到底部：用户上滑查看历史时暂停自动滚动 */
const followBottom = ref(true)
const showJumpBottom = ref(false)

/** 图片来源选择弹层 */
const imageSheetVisible = ref(false)
const albumInputRef = ref<HTMLInputElement | null>(null)
const cameraInputRef = ref<HTMLInputElement | null>(null)
/** 上传中：避免连点重复上传、重复发图 */
const imageUploading = ref(false)

/** 热门问题（进会话首屏与输入区上方推荐条共用） */
const hotFaq = ref<FaqItem[]>([])
/** 热门问题翻页游标，供「换一换」翻下一批 */
const faqOffset = ref(0)
/** 输入联想下拉命中的问题 */
const suggestions = ref<FaqItem[]>([])
/** 每条 AI 回答下挂的相关问题：key=messageId */
const relatedMap = ref<Record<number, FaqItem[]>>({})
/** 长文折叠状态：key=messageId，true=已折叠；未记录时默认折叠 */
const foldedMap = ref<Record<string, boolean>>({})
/** 纯文本超过该字数视为长文，默认折叠为数行 */
const FOLD_TEXT_LENGTH = 160
/** 输入联想防抖定时器 */
let suggestTimer: number | undefined
/** 联想输入防抖时长，避免每敲一个字都打一次搜索 */
const SUGGEST_DEBOUNCE = 200

/** 图片体积上限（与后端 /member/uploadImage 的 5MB 校验对齐） */
const MAX_IMAGE_SIZE = 5 * 1024 * 1024
/** 压缩后的长边像素：手机原图 4000px 上传又慢又占存储，1600 足够客服看清订单号 */
const IMAGE_MAX_EDGE = 1600

const imageActions = [
  { name: '拍照', key: 'camera' },
  { name: '从相册选择', key: 'album' },
]

/** 距底部小于该值视为“在底部”，避免像素级抖动导致判断失效 */
const BOTTOM_THRESHOLD = 80

/** 人工排队时，用户发言后多久没有任何回复就抛兜底话术 */
const FALLBACK_DELAY = 8000

/** AI 托管下机器人迟迟未回复时的等待安抚：正常秒回，超过该时长且无“正在输入/流式输出”再安抚 */
const AI_FALLBACK_DELAY = 12000

/** 排队中的第一句通用提示（进入会话时立刻给出，避免面对空白） */
const QUEUE_TIP = '已为您接入人工客服排队，客服接入后会尽快回复，可先描述您遇到的问题～'

/** 客服迟迟未响应时的兜底话术 */
const FALLBACK_TIP = '客服当前接待较多，正在为您加急接入，您的消息已送达。补充订单号或售后单号可以让客服更快定位问题。'

/** AI 正在理解、暂时未回复时的安抚话术 */
const AI_WAITING_TIP = 'AI 正在理解您的问题，请稍候片刻～如仍未回复，可把订单号或售后单号补充完整后再次发送。'

/** 兜底提示附带的常见问题，点击即发送 */
const QUICK_REPLIES = ['退款什么时候能到账？', '帮我催一下退款进度', '怎么修改收货地址？']

/** 专辑进线时替换为专辑运营常见问题，直接命中专辑专席意图 */
const ALBUM_QUICK_REPLIES = [
  '这张付费专辑的收益分成怎么算？',
  '专辑上架审核要多久？',
  '这张专辑最近播放量怎么样？',
  '专辑页广告的曝光和点击率如何？',
]

/** 会员页进线：问的多是「钱扣了权益没到」，快捷问题按支付口径给 */
const MEMBER_PAY_QUICK_REPLIES = [
  '我开通会员付款了，会员没生效？',
  '会员被重复扣款了怎么办？',
  '自动续费怎么关？',
  '我的会员什么时候到期？',
]

/** 电子书进线：先给「看不了」与「纸质书发货」两类，覆盖最高频的两条路径 */
const EBOOK_QUICK_REPLIES = [
  '电子书买了打不开怎么办？',
  '书架里看不到刚买的书',
  '纸质书什么时候发货？',
  '电子书能不能退？',
]

/** 打赏进线：到账、记录、申诉三类，口径与后端打赏技能一致（默认不退，可申诉） */
const REWARD_QUICK_REPLIES = [
  '打赏后对方没收到 / 没到账？',
  '打赏记录里金额对不上',
  '误打赏了可以退吗？',
  '打赏榜单什么时候更新？',
]

/** 客服已接入但暂时没回复时的通用话术 */
const WAITING_TIP = '客服已收到您的消息，正在为您处理，请稍候片刻～如需补充信息可直接继续发送。'

/** 会员端常用表情，点击插入到光标处 */
const EMOJIS = [
  '😀', '😊', '😄', '🙂', '😉', '😍', '🤩', '😘',
  '😅', '😂', '🤣', '😢', '😭', '🥲', '😤', '😡',
  '😱', '😴', '🤔', '🤗', '🙏', '👍', '👎', '👌',
  '💪', '👏', '🙌', '✌️', '🤝', '❤️', '💔', '💯',
  '🎉', '🎁', '🔥', '⭐', '🌹', '☕', '🍀', '✅',
  '❌', '⚠️', '📦', '🚚', '💰', '💳', '⏰', '😇',
]

let lastCursor = -1

function textareaEl(): HTMLTextAreaElement | null {
  const root = inputRef.value?.$el as HTMLElement | undefined
  return (root?.querySelector('textarea') as HTMLTextAreaElement | null) || null
}

function rememberCursor() {
  const el = textareaEl()
  if (el && typeof el.selectionStart === 'number') {
    lastCursor = el.selectionStart
  }
}

function toggleEmoji() {
  const el = textareaEl()
  if (el && typeof el.selectionStart === 'number') {
    lastCursor = el.selectionStart
  }
  emojiVisible.value = !emojiVisible.value
}

function insertEmoji(emoji: string) {
  const value = draft.value || ''
  if (value.length + emoji.length > 500) {
    showToast('最多输入 500 字')
    return
  }
  const el = textareaEl()
  let pos = lastCursor
  if (el && document.activeElement === el) {
    pos = el.selectionStart
  }
  if (pos < 0 || pos > value.length) {
    pos = value.length
  }
  draft.value = value.slice(0, pos) + emoji + value.slice(pos)
  lastCursor = pos + emoji.length
  nextTick(() => {
    const target = textareaEl()
    if (target) {
      target.focus()
      target.setSelectionRange(lastCursor, lastCursor)
    }
  })
}

let wsClient: CustomerWsClient | null = null
let typingTimer: number | undefined
let pollTimer: number | undefined
let fallbackTimer: number | undefined

const router = useRouter()
/**
 * 会话结束后服务端会推 EVAL 卡（WS 通道）：窗口还开着时直接给个入口，
 * 关掉窗口也不丢——同一条邀请还会落消息中心，可从站内信回来评价
 */
const evalInvite = ref<{ sessionId: string } | null>(null)

/** 去评价：同一会话只能评一次，服务端按 sessionId+evalType 去重 */
function goEval() {
  const sid = evalInvite.value?.sessionId
  if (!sid) {
    return
  }
  evalInvite.value = null
  router.push(`/serviceEval?sessionId=${encodeURIComponent(sid)}`)
}

const sessionClosed = computed(() => session.value?.status === 2)
const canClose = computed(() => !!session.value && session.value.status !== 2)
/** AI 托管中：头部展示机器人身份，并允许一键转人工 */
const aiMode = computed(() => Number(session.value?.aiMode) === 1 && !sessionClosed.value)
/**
 * AI 兜底待跟进：明确转人工但坐席忙碌/离线，会话仍由 AI 继续应答，
 * 诉求已落工单，坐席上线后跟进（后端 handoff_pending=1）。
 */
const handoffPending = computed(() => Number(session.value?.handoffPending) === 1 && !sessionClosed.value)

/**
 * 进线语境：与后端「entrySource → 技能」的映射保持一致。
 * 同一句话在不同语境下该有不同的快捷问题与身份称呼：从会员页进线问的是扣款，
 * 从电子书页进线问的是书看不到，从打赏场景进线问的是到账与能不能退。
 */
type ChatContextCode = 'ALBUM' | 'MEMBER_PAY' | 'EBOOK' | 'REWARD' | 'ORDER'

const ENTRY_CONTEXT_MAP: Record<string, ChatContextCode> = {
  album_detail: 'ALBUM',
  album_play: 'ALBUM',
  vip_plan: 'MEMBER_PAY',
  member_center: 'MEMBER_PAY',
  member_pay: 'MEMBER_PAY',
  ebook_detail: 'EBOOK',
  ebook_reader: 'EBOOK',
  book_detail: 'EBOOK',
  bookstore: 'EBOOK',
  reward_detail: 'REWARD',
}

/** 各语境的身份、上下文条文案、空态提示与快捷问题 */
const CONTEXT_META: Record<ChatContextCode, {
  aiName: string
  barTitle: string
  subtitle: string
  emptyTip: string
  quickReplies: string[]
}> = {
  ALBUM: {
    aiName: 'AI 专辑运营专席',
    barTitle: '专辑咨询',
    subtitle: '专辑运营专席 · 上架、收益、播放与广告数据',
    emptyTip: '已接入专辑运营专席，可以问专辑的上架审核、付费收益分成、播放量，或广告曝光与点击率',
    quickReplies: ALBUM_QUICK_REPLIES,
  },
  MEMBER_PAY: {
    aiName: 'AI 会员支付专席',
    barTitle: '会员咨询',
    subtitle: '会员支付专席 · 开通、续费、扣款与自动续费',
    emptyTip: '已接入会员支付专席，可以问会员开通没生效、扣款异常、自动续费怎么关，或会员到期时间',
    quickReplies: MEMBER_PAY_QUICK_REPLIES,
  },
  EBOOK: {
    aiName: 'AI 电子书专席',
    barTitle: '书籍咨询',
    subtitle: '电子书专席 · 阅读权益、打不开、纸质书物流',
    emptyTip: '已接入电子书专席，可以问电子书买了看不了、书架不同步，或纸质书什么时候发货',
    quickReplies: EBOOK_QUICK_REPLIES,
  },
  REWARD: {
    aiName: 'AI 打赏专席',
    barTitle: '打赏咨询',
    subtitle: '打赏专席 · 到账、打赏记录与申诉',
    emptyTip: '已接入打赏专席，可以问打赏有没有到账、榜单金额对不上，或误打赏怎么申诉',
    quickReplies: REWARD_QUICK_REPLIES,
  },
  ORDER: {
    aiName: 'AI 助手',
    barTitle: '订单咨询',
    subtitle: '',
    emptyTip: '已为您建立会话，请描述遇到的问题，客服会尽快回复',
    quickReplies: QUICK_REPLIES,
  },
}

const chatContext = computed<ChatContextCode>(() => {
  if (props.orderType === 'ALBUM') {
    return 'ALBUM'
  }
  const mapped = props.entrySource ? ENTRY_CONTEXT_MAP[props.entrySource] : undefined
  return mapped || 'ORDER'
})
const contextMeta = computed(() => CONTEXT_META[chatContext.value])
const activeQuickReplies = computed(() => contextMeta.value.quickReplies)
/** 输入区推荐条：优先后端热门问题，无数据回退语境内置快捷问题 */
const footerQuickList = computed(() => {
  if (hotFaq.value.length) {
    return hotFaq.value.map((faq) => faq.question)
  }
  return activeQuickReplies.value
})
const agentAvatar = computed(() => session.value?.agentAvatar || '')

/**
 * 是否 AI 助手发出的消息：托管回复落库时 senderType=AGENT 但 senderId=0（无坐席）
 * 人工坐席消息必然带真实 agentId，因此用它区分「AI 头像」与「客服头像」
 */
function isAiMessage(message: CsMessage) {
  if (message.senderType !== 'AGENT') {
    return false
  }
  const senderId = message.senderId
  const noAgent = senderId === undefined || senderId === null || String(senderId) === '0' || String(senderId) === ''
  return noAgent
}
const headerName = computed(() => {
  if (!session.value) {
    return '在线客服'
  }
  if (aiMode.value) {
    return contextMeta.value.aiName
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
      if (handoffPending.value) {
        // 兜底待跟进：坐席忙碌/离线，诉求已记录，AI 继续应答，上线后跟进
        const pos = detail.value?.queuePosition
        const base = '客服忙碌或暂不在线，已为您记录诉求，客服上线后跟进'
        return pos && pos > 1 ? `${base}，排队第 ${pos} 位；AI 先为您解答` : `${base}；AI 先为您解答`
      }
      if (aiMode.value) {
        return 'AI 正在为您服务，需要人工可点「转人工」'
      }
      if (session.value?.agentId && session.value.agentId !== '0') {
        return '在线，正在为您服务'
      }
      const pos = detail.value?.queuePosition
      if (pos && pos > 1) {
        return `排队中，前面还有 ${pos - 1} 位客服接待`
      }
      return '排队中，客服稍后接入'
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
    followBottom.value = true
    showJumpBottom.value = false
    window.addEventListener('resize', onViewportResize)
    window.visualViewport?.addEventListener('resize', onViewportResize)
    nextTick(() => {
      observeListSize()
      scrollToBottom(true)
    })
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
      productImgUrl: absoluteUrl(props.productImgUrl),
      entrySource: props.entrySource || 'order_detail',
      nickname: profileStore.getNickname,
      avatar: absoluteUrl(profileStore.getAvatarUrl),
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
    observeListSize()
    notifyNewContent(true)
    pushQueueTipIfNeeded()
  }
}

function applyDetail(data: CustomerSessionDetail) {
  detail.value = data
  session.value = data.session
  messages.value = data.messages || []
  // 复用进行中会话时，历史里已有会员消息即视为已发起过对话，推荐条不再常驻
  hasSent.value = messages.value.some((item) => item.senderType === 'MEMBER')
  emit('session-updated', data.session)
  // 首屏热门问题
  void loadHotFaq()
  messages.value.forEach((message) => {
    void ensureRelated(message)
  })
  notifyNewContent()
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
        // typing=false 是后端「停止输入」帧：会话结束/推理失败/转人工时发出，
        // 必须立刻撤掉提示，否则只能等本地定时器超时，看上去像一直在输入
        if (payload.data?.typing === false) {
          clearTyping()
        } else {
          showTyping('客服正在输入…')
        }
      }
      break
    case 'STREAM':
      onStreamDelta(payload.data)
      break
    // 会话结束的满意度评价卡（服务端 pushCard 的 WS 通道），只在窗口还开着时有用
    case 'EVAL': {
      const sid = payload.data?.sessionId ?? payload.data?.id ?? session.value?.id
      if (sid) {
        evalInvite.value = { sessionId: String(sid) }
      }
      break
    }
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
      notifyNewContent()
      // 服务端 MESSAGE 回执同样视为发送落库，触发发送后自动关闭
      if (pendingCloseMsgId === message.clientMsgId) {
        pendingCloseMsgId = undefined
        scheduleAutoClose()
      }
      return
    }
  }
  if (message.id && messages.value.some((item) => String(item.id) === String(message.id))) {
    return
  }
  messages.value.push(message)
  clearTyping()
  if (message.senderType === 'AGENT') {
    // 客服已回复：撤掉兜底计时，下次用户发言再重新计时
    clearFallbackTimer()
    void ensureRelated(message)
  }
  notifyNewContent()
}

/**
 * AI 流式增量：同一条气泡里把字一个个追加出来。
 * 收尾时后端会落一条正式消息（clientMsgId = streamId），由 onIncomingMessage 原位替换，
 * 所以这里始终维护「一条占位气泡」，不会出现一句话被拆成好几条。
 */
function onStreamDelta(data?: { streamId?: string, delta?: string, done?: boolean, abort?: boolean }) {
  const streamId = data?.streamId
  if (!streamId) {
    return
  }
  clearTyping()
  const index = messages.value.findIndex((item) => item.clientMsgId === streamId)
  // abort：本轮作废（意图改写 / 护栏拦截 / 转人工），把半截气泡抹掉
  if (data?.abort) {
    clearFallbackTimer()
    if (index > -1) {
      messages.value.splice(index, 1)
      notifyNewContent()
    }
    return
  }
  if (index > -1) {
    const current = messages.value[index]
    if (data?.delta) {
      current.content = (current.content || '') + data.delta
    }
    if (data?.done) {
      current.streaming = false
      // 流式已收尾：撤掉等待兜底，正式消息回执到达前不再误弹安抚
      clearFallbackTimer()
    }
  } else if (data?.delta) {
    messages.value.push({
      id: `stream-${streamId}`,
      sessionId: session.value ? String(session.value.id) : '',
      clientMsgId: streamId,
      senderType: 'AGENT',
      senderId: '0',
      senderName: 'AI 助手',
      msgType: 'TEXT',
      content: data.delta,
      readStatus: 0,
      createTime: nowText(),
      streaming: !data?.done,
    })
  }
  notifyNewContent()
}

function applyAck(data?: { clientMsgId?: string, message?: CsMessage }) {
  if (!data?.clientMsgId || !data.message) {
    return
  }
  const index = messages.value.findIndex((item) => item.clientMsgId === data.clientMsgId)
  if (index > -1) {
    messages.value.splice(index, 1, {...data.message})
  }
  // 该条正是等待回执后要自动关闭的消息：回执已确认落库，延迟收起弹窗
  if (pendingCloseMsgId === data.clientMsgId) {
    pendingCloseMsgId = undefined
    scheduleAutoClose()
  }
}

/**
 * 发送成功后自动收起弹窗。
 * <p>
 * 仅 closeOnSend 开启的入口生效；延迟一小段时间让气泡与回执渲染完，再通知父级关闭，
 * 会话本身不结束，下次从订单页进来仍可继续聊。
 */
function scheduleAutoClose() {
  if (!props.closeOnSend) {
    return
  }
  if (closeOnSendTimer) {
    clearTimeout(closeOnSendTimer)
  }
  closeOnSendTimer = window.setTimeout(() => {
    closeOnSendTimer = undefined
    emit('update:show', false)
  }, 500)
}

function updateSession(next?: CsSession) {
  if (!next) {
    return
  }
  // AI 托管 -> 人工排队：主动弹一次提示，避免会员以为还是机器人在答
  const wasAi = Number(session.value?.aiMode) === 1
  const isAi = Number(next.aiMode) === 1
  session.value = next
  if (wasAi && !isAi) {
    showToast('已为您转接人工客服，客服接入后会第一时间回复')
  }
  if (sessionClosed.value) {
    // 会话已结束：撤掉兜底计时，避免多余的等待提示
    clearFallbackTimer()
    // 会话结束后不可能还有人在输入：留着「客服正在输入…」会一直赖在输入区
    clearTyping()
  } else {
    // 排队人工才补排队提示；AI 托管与人工等待统一走兜底计时
    pushQueueTipIfNeeded()
    scheduleFallback()
  }
  emit('session-updated', next)
}

/**
 * 人工模式（非 AI 托管、会话未结束）：此时用户发言后没有机器人兜底
 */
function isManualMode() {
  const current = session.value
  if (!current || current.status === 2) {
    return false
  }
  return Number(current.aiMode) !== 1
}

/** 人工排队中：客服还没接入 */
function isAgentPending() {
  const current = session.value
  return !!current && (!current.agentId || current.agentId === '0')
}

function nowText() {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/**
 * 插入本地系统提示（不落库、不参与服务端消息合并）
 */
function pushLocalTip(content: string, quickReplies?: string[]) {
  if (messages.value.some((item) => item.local && item.content === content)) {
    return
  }
  messages.value.push({
    id: `local-${Date.now()}`,
    sessionId: session.value ? String(session.value.id) : '',
    senderType: 'SYSTEM',
    msgType: 'SYSTEM',
    content,
    createTime: nowText(),
    local: true,
    quickReplies,
  })
  notifyNewContent()
}

function clearFallbackTimer() {
  if (fallbackTimer) {
    clearTimeout(fallbackTimer)
    fallbackTimer = undefined
  }
}

/**
 * 当前是否仍在等待回复：会话未结束、最后一条是会员消息、且没有回复在途（正在输入 / AI 流式输出）。
 * AI 托管与人工排队、离线忙碌都纳入兜底覆盖。
 */
function waitingForReply() {
  if (sessionClosed.value) {
    return false
  }
  // 对方正在输入或 AI 正在逐条输出，不打扰
  if (typingTip.value) {
    return false
  }
  if (messages.value.some((m) => m.senderType === 'AGENT' && m.streaming)) {
    return false
  }
  const last = [...messages.value].reverse().find((item) => !item.local)
  return !!last && last.senderType === 'MEMBER'
}

/**
 * 等待回复超时兜底：到点仍无回复就抛一句安抚 + 常见问题。
 * AI 托管用 AI 等待话术（12s）；人工排队 / 离线忙碌用加急接入话术（8s）；人工已接入暂未回复用一般等待话术。
 * 只提醒一次：再次发消息会重新计时；收到回复即撤掉兜底计时。
 */
function scheduleFallback() {
  clearFallbackTimer()
  if (!waitingForReply()) {
    return
  }
  const delay = aiMode.value ? AI_FALLBACK_DELAY : FALLBACK_DELAY
  fallbackTimer = window.setTimeout(() => {
    fallbackTimer = undefined
    if (!waitingForReply()) {
      return
    }
    let tip = WAITING_TIP
    if (aiMode.value) {
      tip = AI_WAITING_TIP
    } else if (isAgentPending() || handoffPending.value) {
      tip = FALLBACK_TIP
    }
    pushLocalTip(tip, activeQuickReplies.value)
  }, delay)
}

/** 排队中且没有人工/接入类提示时，进入会话就给一句通用说明 */
function pushQueueTipIfNeeded() {
  if (!isManualMode() || !isAgentPending()) {
    return
  }
  const hasTip = messages.value.some(
      (item) => item.senderType === 'SYSTEM' && /人工|排队|接入|稍后回复/.test(item.content || ''),
  )
  if (!hasTip) {
    pushLocalTip(QUEUE_TIP)
  }
  scheduleFallback()
}

/**
 * 把推荐/联想问题填入输入框供用户再编辑，不直接发送。
 * 后台带出的提示词不是必须接受的答案，用户可改可删；填完聚焦输入框方便继续输入。
 */
function fillDraft(text: string) {
  if (sessionClosed.value) {
    showToast('会话已结束，请重新发起')
    return
  }
  draft.value = text
  // 填入候选后收起联想下拉，避免遮挡后续输入
  suggestions.value = []
  nextTick(() => {
    const target = textareaEl()
    if (target) {
      target.focus()
      target.setSelectionRange(text.length, text.length)
    }
  })
}

/** 点击消息下快捷问题：填入输入框待编辑，不自动发送 */
function sendQuickReply(text: string) {
  fillDraft(text)
}

/**
 * 拉取热门问题作为首屏欢迎区与输入区推荐条；后端无数据时静默回退到语境内置快捷问题
 */
async function loadHotFaq() {
  try {
    const res = await useFaqHot(faqOffset.value, 5)
    if (String(res?.code) === '200' && Array.isArray(res.data)) {
      hotFaq.value = res.data
    }
  } catch (e) {
    // 热门问题属于增强能力，拉取失败不阻塞对话
    console.debug('热门问题加载失败', e)
  }
}

/** 换一换：翻到下一批热门问题，到底了回到第一页 */
async function refreshHotFaq() {
  faqOffset.value += 5
  try {
    const res = await useFaqHot(faqOffset.value, 5)
    if (String(res?.code) === '200' && Array.isArray(res.data) && res.data.length) {
      hotFaq.value = res.data
    } else {
      // 已到末批：回到第一页
      faqOffset.value = 0
      await loadHotFaq()
    }
  } catch (e) {
    faqOffset.value = 0
    console.debug('热门问题换一批失败', e)
  }
}

/**
 * 输入框内容变化：防抖后做关键词联想，无命中则收起下拉
 */
function onDraftInput() {
  window.clearTimeout(suggestTimer)
  const keyword = draft.value.trim()
  if (!keyword) {
    suggestions.value = []
    return
  }
  suggestTimer = window.setTimeout(async () => {
    try {
      const res = await useFaqSearch(keyword, 8)
      suggestions.value = String(res?.code) === '200' && Array.isArray(res.data) ? res.data : []
    } catch (e) {
      suggestions.value = []
    }
  }, SUGGEST_DEBOUNCE)
}

/** 点选联想问题：填入输入框待编辑，不自动发送 */
function pickSuggestion(faq: FaqItem) {
  fillDraft(faq.question)
  void useFaqClick(faq.id).catch(() => undefined)
}

/** 首条 AI 回答拉取相关问题并缓存，避免每次渲染重复请求 */
async function ensureRelated(message: CsMessage) {
  const id = Number(message.id)
  if (!id || relatedMap.value[id] || !isAiMessage(message)) {
    return
  }
  try {
    const res = await useFaqRelated(id, 4)
    relatedMap.value[id] = String(res?.code) === '200' && Array.isArray(res.data) ? res.data : []
  } catch (e) {
    relatedMap.value[id] = []
  }
}

/** 点击热门/相关问题：记录点击量后填入输入框待编辑，不自动发送 */
function onFaqQuestion(faq: FaqItem) {
  void useFaqClick(faq.id).catch(() => undefined)
  sendQuickReply(faq.question)
}

/**
 * 主动转人工：调用后端把会话从 AI 托管切到坐席排队
 */
async function requestHuman() {
  if (!session.value || !aiMode.value) {
    return
  }
  try {
    const res = await useRequestHumanAgent(String(session.value.id))
    if (String(res?.code) === '200' && res.data) {
      updateSession(res.data)
      // 兜底待跟进：坐席忙碌/离线时并未真正接入，避免「已转接」误导会员
      showToast(Number(res.data.handoffPending) === 1
        ? '当前客服忙碌或暂不在线，已为您记录诉求，AI 继续为您解答'
        : '已为您转接人工客服，请稍候')
    } else {
      showToast(res?.message || '转人工失败，请稍后再试')
    }
  } catch (e: any) {
    showToast('转人工失败：' + (e?.message || '请稍后再试'))
  }
}

async function sendMessage() {
  const content = draft.value.trim()
  if (!content || sending.value) {
    return
  }
  draft.value = ''
  emojiVisible.value = false
  lastCursor = -1
  await dispatchMessage(content, 'TEXT')
}

/**
 * 统一发送出口：文本与图片共用本地占位 → WS 首发 → HTTP 降级 → 失败标红的链路。
 * 图片与文本只在 content 语义上不同，分两套实现容易出现「文本能重发、图片不能」这类不一致。
 */
async function dispatchMessage(content: string, msgType: 'TEXT' | 'IMAGE') {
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
    msgType,
    content,
    readStatus: 0,
    sending: true,
  }
  messages.value.push(localMessage)
  notifyNewContent(true)
  // 用户已主动发言：之后推荐问题条/联想不再常驻打扰
  hasSent.value = true
  suggestions.value = []
  // 人工排队中发言后没有任何人回复，兜底给一句通用说明与常见问题
  scheduleFallback()
  // 开启发送后自动关闭的入口：记下这条消息，等回执确认落库再收起弹窗
  pendingCloseMsgId = props.closeOnSend ? clientMsgId : undefined

  if (wsClient?.isReady()) {
    wsClient.sendChat(content, clientMsgId, msgType)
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
      msgType,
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
    // 发送失败不自动关闭，留在弹窗让用户重试
    pendingCloseMsgId = undefined
    showToast(msgType === 'IMAGE' ? '图片发送失败，长按可重发' : '消息发送失败，请重试')
  } finally {
    sending.value = false
  }
}

function openImagePicker() {
  if (sessionClosed.value) {
    showToast('会话已结束，请重新发起')
    return
  }
  if (imageUploading.value) {
    showToast('图片正在上传，请稍候')
    return
  }
  imageSheetVisible.value = true
}

function onSelectImageSource(action: any) {
  imageSheetVisible.value = false
  // 拍照走 capture 的 input（移动端直接唤起相机），相册走普通 input
  const input = action?.key === 'camera' ? cameraInputRef.value : albumInputRef.value
  input?.click()
}

async function onImagePicked(event: Event) {
  const input = event.target as HTMLInputElement | null
  const file = input?.files?.[0]
  // 先清空 value：同一张图连拍两次（或不改文件重选）不会再触发 change
  if (input) {
    input.value = ''
  }
  if (!file) {
    return
  }
  if (!file.type.startsWith('image/')) {
    showToast('只能发送图片')
    return
  }
  if (file.size > MAX_IMAGE_SIZE * 4) {
    showToast('图片过大，请换一张（压缩后需小于 5MB）')
    return
  }
  imageUploading.value = true
  showLoadingToast({message: '图片上传中…', forbidClick: true, duration: 0})
  try {
    const blob = await compressImage(file)
    if (blob.size > MAX_IMAGE_SIZE) {
      throw new Error('图片压缩后仍超过 5MB，请换一张')
    }
    const formData = new FormData()
    formData.append('file', new File([blob], imageFileName(blob, file), {type: blob.type || 'image/jpeg'}))
    const res: any = await useUploadChatImage(formData)
    const url = typeof res?.data === 'string' ? res.data : ''
    if (String(res?.code) !== '200' || !url) {
      throw new Error(res?.message || '图片上传失败')
    }
    closeToast()
    await dispatchMessage(url, 'IMAGE')
  } catch (e: any) {
    closeToast()
    showToast(e?.message || '图片上传失败，请重试')
  } finally {
    imageUploading.value = false
  }
}

function imageFileName(blob: Blob, origin: File) {
  const ext = blob.type === 'image/png' ? 'png' : 'jpg'
  // 用时间戳命名，避免不同会员同秒上传同名文件互相覆盖（MinIO 同 object 会被覆盖）
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`
}

/**
 * 上传前压缩：长边压到 1600px、JPEG 0.85。
 * GIF 跳过（canvas 会丢帧），其余按需缩放，小于 1MB 且无需缩放时直接原图上传。
 */
async function compressImage(file: File): Promise<Blob> {
  if (file.type === 'image/gif') {
    return file
  }
  try {
    const image = await loadImage(file)
    const longEdge = Math.max(image.width, image.height)
    const scale = Math.min(1, IMAGE_MAX_EDGE / longEdge)
    if (scale >= 1 && file.size <= 1024 * 1024) {
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return file
    }
    // 白底：透明 PNG 转 JPEG 会变黑，先铺白再画
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return blob && blob.size < file.size ? blob : file
  } catch (e) {
    console.warn('图片压缩失败，改用原图上传', e)
    return file
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = (e) => {
      URL.revokeObjectURL(url)
      reject(e)
    }
    image.src = url
  })
}

function previewImage(url?: string) {
  if (!url) {
    return
  }
  showImagePreview({ images: [absoluteUrl(url) || url], closeable: true })
}

async function resend(message: CsMessage) {
  if (!message.content) {
    return
  }
  const index = messages.value.findIndex((item) => item.clientMsgId === message.clientMsgId)
  if (index > -1) {
    messages.value.splice(index, 1)
  }
  // 图片消息 content 就是原图 URL，直接重发即可；文本仍回填输入框让用户可改
  if (message.msgType === 'IMAGE') {
    await dispatchMessage(message.content, 'IMAGE')
    return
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
  clearFallbackTimer()
  unobserveListSize()
  if (closeOnSendTimer) {
    clearTimeout(closeOnSendTimer)
    closeOnSendTimer = undefined
  }
  pendingCloseMsgId = undefined
  window.removeEventListener('resize', onViewportResize)
  window.visualViewport?.removeEventListener('resize', onViewportResize)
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
        // 本地兜底提示不在服务端，刷新时保留在末尾
        const locals = messages.value.filter((item) => item.local)
        messages.value = [...merged, ...locals]
        notifyNewContent()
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

/**
 * 滚到底部：默认只在“跟随模式”下生效，force 用于首次进入 / 用户主动点击
 */
function scrollToBottom(force = false, smooth = false) {
  if (force) {
    followBottom.value = true
    showJumpBottom.value = false
  }
  nextTick(() => {
    const el = messageListRef.value
    if (!el || !followBottom.value) {
      return
    }
    el.scrollTo({top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto'})
  })
}

/** 新内容到达（新消息、卡片图片撑高、输入框变高）时统一走这里 */
function notifyNewContent(force = false) {
  if (force) {
    scrollToBottom(true, true)
    return
  }
  if (!followBottom.value) {
    showJumpBottom.value = true
    return
  }
  scrollToBottom()
}

function onListScroll() {
  const el = messageListRef.value
  if (!el) {
    return
  }
  const distance = el.scrollHeight - el.scrollTop - el.clientHeight
  const nearBottom = distance <= BOTTOM_THRESHOLD
  followBottom.value = nearBottom
  if (nearBottom) {
    showJumpBottom.value = false
  }
}

function jumpToBottom() {
  scrollToBottom(true, true)
}

/**
 * 消息容器高度变化（文本换行、订单卡片/图片异步加载）时补一次滚动，
 * 只靠消息数组变化触发会漏掉这些异步撑高的场景
 */
let listResizeObserver: ResizeObserver | null = null

function observeListSize() {
  const el = messageListBodyRef.value
  if (!el || typeof ResizeObserver === 'undefined') {
    return
  }
  listResizeObserver?.disconnect()
  listResizeObserver = new ResizeObserver(() => {
    if (followBottom.value) {
      scrollToBottom()
    } else {
      showJumpBottom.value = true
    }
  })
  listResizeObserver.observe(el)
}

function unobserveListSize() {
  listResizeObserver?.disconnect()
  listResizeObserver = null
}

/** 键盘弹出 / 窗口尺寸变化后同样保持贴底 */
function onViewportResize() {
  if (followBottom.value) {
    scrollToBottom()
  }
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

/**
 * 把站内相对路径补成绝对地址，便于坐席端工作台正常加载图片
 */
function absoluteUrl(url?: string) {
  if (!url) {
    return undefined
  }
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:')) {
    return url
  }
  if (url.startsWith('/')) {
    return `${window.location.origin}${url}`
  }
  return url
}

/**
 * 系统消息里属于状态变更的（转人工、接入、结束、排队），用高亮样式区分
 */
function isNotice(content?: string) {
  return !!content && /转人工|转接|已接入|排队|会话已结束/.test(content)
}

/**
 * 评价卡识别：会话关闭时客服服务会写一条带 evalCard 标记的系统消息，
 * 关掉 WS 弹窗后再进来也能看到入口，所以卡片按 extJson 判断而不是按文案匹配
 */
function isEvalCard(message: CsMessage) {
  const raw = (message.extJson || '').trim()
  if (message.senderType !== 'SYSTEM' || !raw.startsWith('{')) {
    return false
  }
  try {
    return JSON.parse(raw)?.evalCard === true
  } catch (e) {
    return false
  }
}

/** 去掉富文本标签并还原转义字符，得到用于长度判断的纯文本 */
function plainText(message: CsMessage) {
  const raw = message.content || ''
  return raw
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, '')
}

/** 是否长文：仅对坐席文本消息判断，结构化卡片/图片/订单不折叠 */
function isLongMessage(message: CsMessage) {
  if (message.senderType !== 'AGENT') {
    return false
  }
  if (message.msgType === 'IMAGE' || message.msgType === 'ALBUM' || message.msgType === 'ORDER' || message.msgType === 'REFUND') {
    return false
  }
  return plainText(message).length > FOLD_TEXT_LENGTH
}

/** 是否处于折叠态：只有真正的长文才折叠，且默认折叠（避免长答案一上来占满整屏） */
function isFolded(message: CsMessage) {
  // 关键：短消息不能套折叠样式。折叠态是 display:-webkit-box + max-height 裁剪，
  // 一旦套在短气泡上，而「查看全部」按钮又因为 isLongMessage=false 不显示，
  // 会员看到的就是被裁掉半句、且无处展开的正文（线上截图即此）。
  if (!isLongMessage(message)) {
    return false
  }
  return foldedMap.value[foldKey(message)] !== false
}

/** 折叠态记录键：流式占位气泡没有数字 id，用 clientMsgId 兜底，避免所有占位气泡挤在同一个 NaN 键上互相串 */
function foldKey(message: CsMessage) {
  return String(message.id || message.clientMsgId || '')
}

/** 切换长文折叠/展开 */
function toggleFold(message: CsMessage) {
  const key = foldKey(message)
  foldedMap.value[key] = !isFolded(message)
}

/**
 * 气泡内容渲染：坐席侧富文本按白名单渲染，会员自己的纯文本一律转义后保留换行
 */
function renderMessage(message: CsMessage) {
  const raw = message.content || ''
  if (message.senderType !== 'AGENT') {
    return escapeHtml(raw).replace(/\n/g, '<br/>')
  }
  if (/<(b|strong|i|em|u|s|strike|ul|ol|li|blockquote|span|p|div)[\s>]/i.test(raw)) {
    return sanitizeHtml(raw)
  }
  return escapeHtml(raw).replace(/\n/g, '<br/>')
}

function escapeHtml(text: string) {
  return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
}

function sanitizeHtml(html: string) {
  return html
      .replace(/<\/?(script|style|iframe|object|embed|link|meta)[^>]*>/gi, '')
      .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/<div[^>]*>/gi, '<div>')
      .replace(/<span[^>]*>/gi, '<span>')
}

function generateClientMsgId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}
</script>

<style scoped lang="scss">
.customer-chat-popup {
  overflow: hidden;

  @keyframes cursor-blink {
    0%, 50% {
      opacity: 1;
    }
    51%, 100% {
      opacity: 0;
    }
  }

  .chat-panel {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #f7f8fa;
  }

  /* 头像底座：顶部与消息气泡共用。原先嵌在 .chat-header 内，气泡行拿不到圆形底色 */
  .avatar-placeholder {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: rgba(238, 10, 36, 0.08);
    color: #d9432c;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 17px;
  }

  .avatar-placeholder--lg {
    width: 36px;
    height: 36px;
    font-size: 20px;
  }

  /* AI 助手头像：紫蓝渐变圆底 + 机器人线稿，与人工客服头像区分 */
  .ai-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #7b61ff 0%, #3d8bff 100%);
    box-shadow: 0 2px 6px rgba(61, 139, 255, 0.3);

    svg {
      width: 20px;
      height: 20px;
      display: block;
    }
  }

  .ai-avatar--lg {
    width: 36px;
    height: 36px;

    svg {
      width: 22px;
      height: 22px;
    }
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
      background: #d9432c;
    }
  }

  .text-btn {
    font-size: 12px;
    color: #d9432c;
    cursor: pointer;

    &--human {
      color: #1989fa;
      padding: 2px 8px;
      border-radius: 10px;
      background: rgba(25, 137, 250, 0.08);
    }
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

  .album-context {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 10px 12px 0;
    padding: 10px 12px;
    border-radius: 12px;
    background: linear-gradient(90deg, #eef7ff 0%, #f7fbff 100%);
    border: 1px solid rgba(64, 158, 255, 0.18);

    &__cover {
      flex: 0 0 auto;
      overflow: hidden;
      border-radius: 8px;
    }

    &__info {
      flex: 1;
      min-width: 0;
    }

    &__name {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      color: #1f2733;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__sub {
      margin: 2px 0 0;
      font-size: 11px;
      color: #6b7c93;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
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
      // 与上下气泡留出呼吸感：系统提示条紧贴 AI 回复时，视觉上像把正文压住了
      margin: 10px 0;

      // 系统下发的订单卡片 / 评价卡：整行展示，不再套灰色气泡
      &.system-message--card {
        margin: 10px 0 6px;

        :deep(.customer-order-card) {
          margin: 0 auto;
          text-align: left;
        }

        :deep(.eval-card) {
          margin: 0 auto;
          text-align: left;
        }
      }

      // 转人工 / 客服接入 / 结束等状态变更：用醒目一点的底色，避免被当成普通提示划过去
      &.system-message--notice span {
        background: #fff3e6;
        color: #e8842c;
        font-weight: 500;
      }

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

    // 兜底提示附带的常见问题，点击直接发送，减少排队期间的空白等待
    .quick-replies {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: center;
      margin-top: 8px;

      .quick-reply {
        padding: 5px 10px;
        font-size: 12px;
        color: #d9432c;
        background: #fff;
        border: 1px solid rgba(238, 10, 36, 0.28);
        border-radius: 12px;
        cursor: pointer;
        transition: all 0.2s;

        &:active {
          background: rgba(238, 10, 36, 0.08);
        }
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
        white-space: normal;

        :deep(b),
        :deep(strong) {
          font-weight: 600;
        }

        :deep(i),
        :deep(em) {
          font-style: italic;
        }

        :deep(u) {
          text-decoration: underline;
        }

        :deep(s),
        :deep(strike) {
          text-decoration: line-through;
        }

        :deep(ul),
        :deep(ol) {
          margin: 2px 0;
          padding-left: 18px;
        }

        :deep(li) {
          list-style: inherit;
        }

        :deep(blockquote) {
          margin: 2px 0;
          padding-left: 8px;
          border-left: 3px solid rgba(0, 0, 0, 0.12);
          opacity: 0.85;
        }

        :deep(div),
        :deep(p) {
          margin: 0;
        }
      }

      .bubble--agent {
        background: #fff;
        color: #323233;
      }

      /* 长文折叠：默认只露出三行，超出部分隐藏，点「查看全部」移除折叠态 */
      .bubble--folded {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        max-height: 66px;
        overflow: hidden;
      }

      .bubble-fold {
        margin-top: 4px;
        font-size: 12px;
        color: #7b61ff;
        cursor: pointer;
        width: fit-content;
      }

      /* 流式答复：气泡末尾跟一个闪烁光标，表示还在往下说 */
      .bubble--streaming::after {
        content: '';
        display: inline-block;
        width: 2px;
        height: 13px;
        margin-left: 2px;
        vertical-align: -2px;
        background: #7b61ff;
        animation: cursor-blink 1s steps(1) infinite;
      }

      .bubble--member {
        background: #d9432c;
        color: #fff;
      }

      .bubble--failed {
        background: #fde2e5;
        color: #d9432c;
      }

      /* 图片消息：限宽不限高，fit=cover 下用固定宽高比避免加载中塌陷 */
      .image-bubble {
        max-width: 62%;
        border-radius: 12px;
        overflow: hidden;
        background: #fff;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        cursor: zoom-in;

        :deep(.van-image),
        :deep(.van-image__img) {
          display: block;
          width: 132px;
          height: 132px;
        }

        &--failed {
          outline: 1px solid #ee5b3f;
          outline-offset: 1px;
        }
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
          color: #d9432c;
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

  /* 评价邀请条：压在输入区上方，会话结束后才出现，点「去评价」跳问卷页 */
  .eval-invite {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 12px 8px;
    padding: 8px 12px;
    background: #fff5f3;
    border: 1px solid rgba(238, 10, 36, 0.18);
    border-radius: 10px;

    &__text {
      flex: 1;
      font-size: 12px;
      color: #a8471f;
      line-height: 1.4;
    }

    &__btn {
      flex: none;
      padding: 4px 12px;
      font-size: 12px;
      color: #fff;
      background: #d9432c;
      border: none;
      border-radius: 12px;
      cursor: pointer;
    }

    &__close {
      flex: none;
      font-size: 13px;
      color: #c8a49a;
      cursor: pointer;
    }
  }

  .jump-bottom {
    position: absolute;
    right: 16px;
    bottom: 82px;
    z-index: 3;
    display: flex;
    gap: 3px;
    align-items: center;
    padding: 5px 10px;
    font-size: 12px;
    color: #d9432c;
    background: #fff;
    border-radius: 14px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
    cursor: pointer;
  }

  .jump-fade-enter-active,
  .jump-fade-leave-active {
    transition: opacity 0.2s, transform 0.2s;
  }

  .jump-fade-enter-from,
  .jump-fade-leave-to {
    opacity: 0;
    transform: translateY(6px);
  }

  .chat-footer {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
    background: #fff;
    border-top: 1px solid #f2f3f5;

    .chat-footer__row {
      display: flex;
      align-items: flex-end;
      gap: 8px;
    }

    .image-toggle {
      flex: 0 0 auto;
      font-size: 24px;
      color: #969799;
      padding-bottom: 8px;
      cursor: pointer;

      &:active {
        color: #d9432c;
      }
    }

    .hidden-file-input {
      display: none;
    }

    .emoji-toggle {
      flex: 0 0 auto;
      font-size: 24px;
      color: #969799;
      padding-bottom: 8px;
      cursor: pointer;

      &--active {
        color: #d9432c;
      }
    }

    .emoji-panel {
      max-height: 168px;
      overflow-y: auto;
      padding: 6px 4px 2px;
      border-radius: 10px;
      background: #f7f8fa;
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 2px;

      .emoji-item {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 34px;
        font-size: 22px;
        line-height: 1;
        border-radius: 8px;
        cursor: pointer;

        &:active {
          background: rgba(0, 0, 0, 0.06);
        }
      }
    }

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

    /* 头部服务时间：离线态用橙色提示可留言 */
    .chat-header__worktime {
      font-size: 11px;
      color: #969799;
      line-height: 1.3;

      &--off {
        color: #ed6a0c;
      }
    }

    /* 首屏欢迎面板 */
    .welcome-panel {
      padding: 12px 4px 8px;

      .welcome-title {
        font-size: 15px;
        font-weight: 600;
        color: #323233;
      }

      .welcome-sub {
        margin-top: 6px;
        font-size: 13px;
        color: #969799;
        line-height: 1.5;
      }

      .welcome-label {
        margin-top: 14px;
        font-size: 13px;
        font-weight: 600;
        color: #323233;
      }

      .welcome-refresh {
        margin-left: 8px;
        font-size: 12px;
        font-weight: 400;
        color: #7b61ff;
      }

      .welcome-faqs {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }

      .welcome-faq {
        padding: 7px 12px;
        border-radius: 16px;
        background: #fff;
        font-size: 13px;
        color: #323233;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
      }
    }

    /* 相关问题标签 */
    .related-questions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
      padding-left: 2px;

      .related-item {
        padding: 5px 10px;
        border: 1px solid #ebedf0;
        border-radius: 14px;
        font-size: 12px;
        color: #7b61ff;
        background: #f7f8fa;
      }
    }

    /* 输入区上方推荐问题条，横向可滑动 */
    .footer-quick {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding: 6px 0;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }

      &__item {
        flex: 0 0 auto;
        padding: 6px 11px;
        border-radius: 14px;
        background: #f2f3f5;
        font-size: 12px;
        color: #646566;
        white-space: nowrap;
      }
    }

    /* 输入联想下拉浮层 */
    .suggest-panel {
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: 72px;
      z-index: 10;
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
      overflow: hidden;

      .suggest-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 12px 14px;

        & + .suggest-item {
          border-top: 1px solid #f2f3f5;
        }

        .suggest-icon {
          font-size: 15px;
          color: #969799;
        }

        .suggest-text {
          font-size: 14px;
          color: #323233;
        }
      }
    }
  }
}
</style>
