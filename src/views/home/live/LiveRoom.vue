<template>
  <div class="live-room">
    <video ref="videoRef" class="live-room__video" autoplay playsinline/>
    <div class="live-room__mask"/>

    <!-- 顶部：返回 / 主播信息 / 关注 / 字幕弹幕开关 / 分享 -->
    <div class="room-top">
      <button class="room-top__back" @click="close">
        <van-icon name="arrow-left"/>
      </button>

      <div class="host-card">
        <div class="host-card__avatar" :class="{'is-live': !ended}">{{ hostInitial }}</div>
        <div class="host-card__info">
          <div class="host-card__name">
            {{ hostName }}
            <span class="host-card__lv">Lv.18</span>
          </div>
          <div class="host-card__sub">
            {{ ended ? '直播已结束' : `${formatCount(viewerCount)} 人在线` }}
          </div>
        </div>
        <button class="host-card__follow" :class="{done: followed}" @click="followed = !followed">
          {{ followed ? '已关注' : '+ 关注' }}
        </button>
      </div>

      <div class="room-top__tools">
        <span class="proto-chip">{{ protoLabel }}</span>
        <button v-if="isHost && !ended" class="tool-chip tool-chip--host" @click="openMembers">管理</button>
        <button v-if="mine && !ended" class="tool-chip tool-chip--danger" @click="stopMine">结束直播</button>
        <button class="tool-chip" :class="{on: danmakuOn}" @click="danmakuOn = !danmakuOn">弹</button>
        <button class="tool-chip" :class="{on: captionOn}" @click="captionOn = !captionOn">字幕</button>
        <button class="tool-chip" @click="showShare = true">
          <van-icon name="share-o"/>
        </button>
      </div>
    </div>

    <!-- 飘屏弹幕 -->
    <div v-show="danmakuOn && !ended" class="danmaku-layer">
      <div v-for="d in danmakus" :key="d.id" class="danmaku" :style="{top: d.top + '%'}">
        {{ d.text }}
      </div>
    </div>

    <!-- 右侧互动区 -->
    <div v-if="!ended" class="room-side">
      <div class="audience" @click="showAudience = true">
        <div
            v-for="(u, i) in audiencePreview"
            :key="u"
            class="audience__ava"
            :style="{background: avatarColor(i), zIndex: 10 - i}"
        >{{ u.slice(0, 1) }}</div>
        <div class="audience__count">{{ formatCount(viewerCount) }}</div>
      </div>

      <div class="side-like">
        <button class="side-btn side-btn--like" @click="sendLike">
          <span class="side-like__heart">❤</span>
        </button>
        <span class="side-label">{{ formatCount(likeCount) }}</span>
        <span
            v-for="h in hearts"
            :key="h.id"
            class="float-heart"
            :style="{left: h.left + 'px', fontSize: h.size + 'rem', animationDelay: h.delay + 's'}"
        >❤</span>
      </div>

      <button class="side-btn" @click="showGift = true">
        <span class="side-emoji">🎁</span>
        <span class="side-label">打赏</span>
      </button>

      <button class="side-btn" @click="showCohost = true">
        <span class="side-emoji">🎙</span>
        <span class="side-label">{{ onMic ? '连麦中' : '连麦' }}</span>
      </button>
    </div>

    <!-- 实时字幕 -->
    <div v-show="captionOn && !ended" class="room-caption">
      <span class="room-caption__tag">实时字幕</span>
      <span :key="caption" class="room-caption__text">{{ caption }}</span>
    </div>

    <!-- 礼物飘屏 -->
    <transition-group name="banner" tag="div" class="gift-banners">
      <div v-for="b in giftBanners" :key="b.id" class="gift-banner">
        <span class="gift-banner__ava">{{ b.name.slice(0, 1) }}</span>
        <span>送出 {{ b.gift.name }}</span>
        <span class="gift-banner__emoji">{{ b.gift.emoji }}</span>
        <span class="gift-banner__count">×{{ b.count }}</span>
      </div>
    </transition-group>

    <!-- 公告 -->
    <div v-if="noticeText && !ended" class="room-notice" @click="isHost && openNoticeEditor()">
      <span class="room-notice__tag">公告</span>
      <span class="room-notice__text">{{ noticeText }}</span>
      <span v-if="isHost" class="room-notice__edit">编辑</span>
    </div>

    <!-- 公屏 -->
    <div ref="chatRef" class="chat" :class="{dim: ended}">
      <div
          v-for="m in messages"
          :key="m.id"
          class="chat__row"
          :class="['is-' + m.type, {'is-tapable': m.type === 'chat'}]"
          @click="onRowTap(m)"
      >
        <template v-if="m.type === 'join'">
          <span class="chat__join">🚪 {{ m.name }} 进入直播间</span>
        </template>
        <template v-else-if="m.type === 'gift'">
          <span class="chat__gift">
            {{ m.name }} 送出 {{ m.text }} {{ m.giftEmoji }} ×{{ m.count }}
          </span>
        </template>
        <template v-else-if="m.type === 'system'">
          <span class="chat__system">{{ m.text }}</span>
        </template>
        <template v-else>
          <div v-if="m.replyId" class="chat__quote">
            <span class="chat__quote-name">@{{ m.replyName }}</span>
            <span class="chat__quote-text">{{ m.replyContent }}</span>
          </div>
          <span class="chat__lv">L{{ m.level }}</span>
          <span v-if="m.memberId === hostIdentity" class="chat__host">主播</span>
          <span class="chat__name">{{ m.name }}</span>
          <span class="chat__text">：{{ m.text }}</span>
        </template>
      </div>
    </div>

    <!-- 底部输入 / 打赏 / 连麦 -->
    <div v-if="!ended" class="room-bottom">
      <div v-if="replyTarget || muteRemain > 0" class="room-bottom__tips">
        <div v-if="replyTarget" class="reply-bar">
          <span class="reply-bar__label">回复 @{{ replyTarget.name }}</span>
          <span class="reply-bar__text">{{ replyTarget.text }}</span>
          <van-icon name="cross" class="reply-bar__close" @click="replyTarget = null"/>
        </div>
        <div v-if="muteRemain > 0" class="mute-bar">
          你已被禁言，剩余 {{ muteRemainText }}，暂时不能发言
        </div>
      </div>
      <div class="room-bottom__input" :class="{disabled: muteRemain > 0}">
        <input
            v-model="draft"
            maxlength="40"
            :disabled="muteRemain > 0"
            :placeholder="muteRemain > 0 ? '你已被禁言' : '和主播说点什么…'"
            @keyup.enter="sendChat"
        />
        <button v-if="draft.trim() && muteRemain <= 0" class="room-bottom__send" @click="sendChat">发送</button>
      </div>
      <button class="room-bottom__icon room-bottom__icon--gift" @click="showGift = true">🎁</button>
      <button class="room-bottom__icon" @click="showCohost = true">
        <span class="room-bottom__mic">🎤</span>
      </button>
    </div>

    <!-- 连麦小窗 -->
    <div v-if="onMic" class="self-preview">
      <video v-show="cameraOn" ref="selfVideoRef" class="self-preview__video" autoplay muted playsinline/>
      <div v-show="!cameraOn" class="self-preview__fallback">{{ nickname.slice(0, 1) }}</div>
      <div class="self-preview__tag">
        <span :class="{off: muted}">{{ muted ? '已静音' : '连麦中' }}</span>
        <span class="self-preview__hangup" @click="hangup">挂断</span>
      </div>
    </div>

    <!-- 连接提示 -->
    <div v-if="playHint && !ended" class="play-hint">
      <span class="play-hint__spinner"/>
      <span>{{ playHint }}</span>
    </div>

    <!-- 结束浮层 -->
    <div v-if="ended" class="room-end">
      <div class="room-end__card">
        <div class="room-end__avatar">{{ hostInitial }}</div>
        <div class="room-end__title">直播已结束</div>
        <div class="room-end__sub">{{ hostName }} 的直播已结束，关注不错过下次开播</div>
        <button class="room-end__follow" :class="{done: followed}" @click="followed = !followed">
          {{ followed ? '已关注' : '关注主播' }}
        </button>
        <button class="room-end__back" @click="close">返回直播列表</button>
      </div>
    </div>

    <!-- 全屏礼物动效 -->
    <div v-if="burst" :key="burst.key" class="gift-burst">
      <div class="gift-burst__flash"/>
      <div class="gift-burst__emoji">{{ burst.gift.emoji }}</div>
      <div class="gift-burst__text">{{ burst.name }} 送出「{{ burst.gift.name }}」</div>
    </div>

    <GiftPanel
        v-model:show="showGift"
        :balance="balance"
        :gifts="gifts"
        :ranks="giftRanks"
        @send="onSendGift"
    />

    <CoHostPanel
        v-model:show="showCohost"
        :seats="cohostSeats"
        :applying="applying"
        :queue-index="queueIndex"
        :on-mic="onMic"
        :muted="muted"
        :camera-on="cameraOn"
        :host-name="hostName"
        :host-initial="hostInitial"
        :host-color="hostColor"
        :self-name="nickname"
        @apply="applyCohost"
        @cancel="cancelCohost"
        @hangup="hangup"
        @toggle-mute="toggleMute"
        @toggle-camera="toggleCamera"
    />

    <!-- 分享 -->
    <van-popup v-model:show="showShare" position="bottom" round :style="{background: 'transparent'}">
      <div class="share-panel">
        <div class="share-panel__title">分享直播间</div>
        <div class="share-panel__grid">
          <div class="share-item" @click="shareTo('微信')"><span>💬</span><em>微信</em></div>
          <div class="share-item" @click="shareTo('朋友圈')"><span>🌙</span><em>朋友圈</em></div>
          <div class="share-item" @click="shareTo('微博')"><span>🔥</span><em>微博</em></div>
          <div class="share-item" @click="copyLink"><span>🔗</span><em>复制链接</em></div>
        </div>
        <div class="share-panel__cancel" @click="showShare = false">取消</div>
      </div>
    </van-popup>

    <!-- 观众列表 -->
    <van-popup v-model:show="showAudience" position="bottom" round :style="{background: 'transparent'}">
      <div class="audience-panel">
        <div class="audience-panel__head">
          <span>在线观众 {{ formatCount(viewerCount) }}</span>
          <van-icon name="cross" @click="showAudience = false"/>
        </div>
        <div class="audience-panel__list">
          <div v-for="(u, i) in audiencePreview" :key="u" class="audience-row">
            <span class="audience-row__ava" :style="{background: avatarColor(i)}">{{ u.slice(0, 1) }}</span>
            <span class="audience-row__name">{{ u }}</span>
            <span v-if="i === 0" class="audience-row__rank">榜一</span>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 消息操作面板：回复 / 禁言 / 踢出 / 拉黑 -->
    <van-popup v-if="showAdmin" v-model:show="showAdmin" position="bottom" round :style="{background: 'transparent'}">
      <div class="admin-panel">
        <div class="admin-panel__head">
          <span class="admin-panel__ava">{{ (adminTarget?.name || "观").slice(0, 1) }}</span>
          <div class="admin-panel__meta">
            <div class="admin-panel__name">{{ adminTarget?.name || "观众" }}</div>
            <div class="admin-panel__sub">{{ adminTargetSub }}</div>
          </div>
        </div>
        <div class="admin-panel__quote" v-if="adminTarget?.text">
          “{{ adminTarget?.text }}”
        </div>
        <div class="admin-panel__actions">
          <button class="admin-act" @click="doReply">回复</button>
          <template v-if="isHost">
            <button class="admin-act" @click="doMute(1)">禁言 1 分钟</button>
            <button class="admin-act" @click="doMute(10)">禁言 10 分钟</button>
            <button class="admin-act" @click="doMute(60)">禁言 1 小时</button>
            <button class="admin-act" @click="doMute(0)">本场禁言</button>
            <button v-if="adminTargetMuted" class="admin-act admin-act--ok" @click="doUnmute">解除禁言</button>
            <button class="admin-act admin-act--danger" @click="doKick(false)">踢出直播间</button>
            <button class="admin-act admin-act--danger" @click="doKick(true)">拉黑并踢出</button>
          </template>
        </div>
        <div class="admin-panel__cancel" @click="showAdmin = false">取消</div>
      </div>
    </van-popup>

    <!-- 成员管理 -->
    <van-popup v-if="showMembers" v-model:show="showMembers" position="bottom" round :style="{background: 'transparent'}">
      <div class="member-panel">
        <div class="member-panel__head">
          <span>成员管理 · {{ members.length }} 人</span>
          <div class="member-panel__ops">
            <span class="member-panel__notice" @click="openNoticeEditor">公告</span>
            <van-icon name="cross" @click="showMembers = false"/>
          </div>
        </div>
        <div class="member-panel__list">
          <div v-for="u in members" :key="u.memberId" class="member-row">
            <span class="member-row__ava">{{ (u.name || "观").slice(0, 1) }}</span>
            <div class="member-row__meta">
              <div class="member-row__name">
                {{ u.name || u.memberId }}
                <em v-if="u.role === 1">主播</em>
              </div>
              <div class="member-row__sub">{{ memberStatusText(u) }}</div>
            </div>
            <template v-if="u.role !== 1 && u.memberId !== identity">
              <button class="member-row__act" @click="quickMute(u)">
                {{ u.mutedSeconds ? "解禁" : "禁言" }}
              </button>
              <button class="member-row__act member-row__act--danger" @click="quickKick(u)">踢出</button>
            </template>
          </div>
          <div v-if="!members.length" class="member-panel__empty">还没有其他成员，先让观众进来吧</div>
        </div>
      </div>
    </van-popup>

    <!-- 公告编辑 -->
    <van-popup v-if="showNoticeEdit" v-model:show="showNoticeEdit" position="bottom" round :style="{background: 'transparent'}">
      <div class="notice-panel">
        <div class="notice-panel__title">直播间公告</div>
        <textarea
            v-model="noticeDraft"
            maxlength="200"
            rows="3"
            placeholder="写点想让全场看到的话，例如抽奖时间、连麦规则、下单口令…"
        />
        <div class="notice-panel__count">{{ noticeDraft.length }}/200</div>
        <div class="notice-panel__ops">
          <button class="notice-panel__clear" @click="saveNotice(true)">清空公告</button>
          <button class="notice-panel__save" @click="saveNotice(false)">发布</button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref} from "vue";
import {showToast} from "vant";
import {
    applyLiveCohost,
    enterLiveRoom,
    fetchGiftRank,
    fetchLiveAsset,
    fetchLiveGifts,
    fetchLiveMemberState,
    fetchLiveMembers,
    fetchLiveMessages,
    fetchLiveNotice,
    fetchLiveSeats,
    fetchLiveStatus,
    fetchPlayUrl,
    hlsPlayUrl,
    kickLiveMember,
    muteLiveMember,
    setLiveNotice,
    stopLive,
    joinLiveCohost,
    leaveLiveCohost,
    postLiveMessage,
    sendLiveGift,
    unmuteLiveMember,
    updateCohostState,
} from "@/utils/live_api";
import {playWhep} from "@/utils/live_rtc";
import type {
    LiveChatMessage,
    LiveGift,
    LiveGiftRank,
    LiveRoomMember,
    LiveRoomSummary,
    LiveSeat
} from "@/models/live";
import GiftPanel from "./GiftPanel.vue";
import CoHostPanel from "./CoHostPanel.vue";
import {
    LIVE_AUDIENCES,
    LIVE_CAPTIONS,
    formatCount,
    type CoHostSeat,
} from "./live_room_data";

const props = defineProps<{
    room: LiveRoomSummary;
    identity: string;
    nickname: string;
}>();

const emit = defineEmits<{
    (e: 'close'): void;
}>();

const hostName = computed(() => props.room.hostName || props.room.hostIdentity || props.room.room);
const hostInitial = computed(() => (hostName.value || "主").slice(0, 1));
const hostIdentity = computed(() => props.room.hostIdentity || "");
const hostColor = "linear-gradient(135deg,#ff9a6b,#f2427e)";

const followed = ref(false);
const viewerCount = ref(props.room.viewers || 0);
const ended = ref(false);

/* ------------------------------------------------------------ 定时器管理 */
const timers: number[] = [];
const timeouts: number[] = [];

function every(ms: number, fn: () => void) {
    timers.push(window.setInterval(fn, ms));
}

function later(ms: number, fn: () => void) {
    timeouts.push(window.setTimeout(fn, ms));
}

/* ------------------------------------------------------------ 拉流 */
const videoRef = ref<HTMLVideoElement>();
const playHint = ref("正在连接直播…");
let playPc: RTCPeerConnection | null = null;
let hlsPlayer: any = null;
/** 主播本人进来可以随时结束自己的直播 */
const mine = computed(() => props.room.hostIdentity === props.identity);

function isHlsRoom() {
    return props.room.protocol === "hls" || props.room.protocol === "rtmp";
}

const protoLabel = computed(() => {
    if (props.room.protocol === "rtmp") return "RTMP";
    if (props.room.protocol === "hls") return "HLS";
    return "WebRTC";
});

async function connect() {
    if (isHlsRoom()) {
        await connectHls();
    } else {
        await connectWhep();
    }

    every(5000, async () => {
        if (ended.value) {
            return;
        }
        try {
            const status = await fetchLiveStatus(props.room.room);
            viewerCount.value = status.viewers || viewerCount.value;
            if (!status.live) {
                ended.value = true;
                playHint.value = "";
                showToast("主播已经下播");
            }
        } catch {
            // 轮询失败不打扰用户
        }
    });
}

async function connectWhep() {
    try {
        const token = await fetchPlayUrl({
            room: props.room.room,
            identity: props.identity,
            name: props.nickname,
        });
        const handle = await playWhep(token.playUrl, (stream) => {
            if (videoRef.value) {
                videoRef.value.srcObject = stream;
                videoRef.value.play().catch(() => undefined);
            }
            playHint.value = "";
        });
        playPc = handle.pc;
    } catch (e: any) {
        playHint.value = e?.message || "拉流失败，请检查媒体服务";
        showToast(playHint.value);
    }
}

/**
 * HLS / RTMP 房间直接播 m3u8：Safari 原生支持，Chrome/Edge 用 hls.js。
 * 主播下播后分片会 404，这里判定结束。
 */
async function connectHls() {
    const video = videoRef.value;
    if (!video) {
        return;
    }
    const url = hlsPlayUrl(props.room.room);
    const Hls = (await import("hls.js")).default;
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url;
        video.addEventListener("error", () => {
            ended.value = true;
            playHint.value = "";
        }, {once: true});
        video.play().then(() => {
            playHint.value = "";
        }).catch(() => undefined);
        return;
    }
    if (!Hls.isSupported()) {
        playHint.value = "当前浏览器不支持 HLS 播放";
        return;
    }
    hlsPlayer = new Hls({liveDurationInfinity: true, lowLatencyMode: true});
    hlsPlayer.loadSource(url);
    hlsPlayer.attachMedia(video);
    hlsPlayer.on(Hls.Events.MANIFEST_PARSED, () => {
        playHint.value = "";
        video.play().catch(() => undefined);
    });
    hlsPlayer.on(Hls.Events.ERROR, (_e: unknown, data: any) => {
        if (data?.fatal) {
            ended.value = true;
            playHint.value = "";
        }
    });
}

/** 主播结束自己的直播：服务端立刻杀掉 ffmpeg 并删分片 */
async function stopMine() {
    try {
        await stopLive(props.room.room);
        ended.value = true;
        playHint.value = "";
        showToast("已结束直播");
    } catch (e: any) {
        showToast(e?.message || "结束直播失败");
    }
}

/* ------------------------------------------------------------ 公屏 */
type ChatType = "chat" | "join" | "gift" | "host" | "system";

interface ChatItem {
    id: number;
    type: ChatType;
    name: string;
    text: string;
    level?: number;
    count?: number;
    giftEmoji?: string;
    /** 发言人标识，主播管理时按它定位目标 */
    memberId?: string | null;
    replyId?: number | null;
    replyName?: string | null;
    replyContent?: string | null;
}

const messages = ref<ChatItem[]>([]);
const chatRef = ref<HTMLElement>();
const lastMessageId = ref(0);
const seenMessageIds = new Set<number>();

function scrollChat() {
    void nextTick(() => {
        const el = chatRef.value;
        if (el) {
            el.scrollTop = el.scrollHeight;
        }
    });
}

/** 落库消息统一入口：去重、滚动、触发飘屏与礼物动效；quiet 用于历史消息回放 */
function appendMessage(m: LiveChatMessage, quiet = false) {
    if (!m || seenMessageIds.has(m.id)) {
        return;
    }
    seenMessageIds.add(m.id);
    lastMessageId.value = Math.max(lastMessageId.value, m.id);

    messages.value.push({
        id: m.id,
        type: (m.type || "chat") as ChatType,
        name: m.name || "",
        text: m.content || "",
        level: m.level,
        count: m.giftCount || undefined,
        giftEmoji: m.giftEmoji || undefined,
        memberId: m.memberId || null,
        replyId: m.replyId || null,
        replyName: m.replyName || null,
        replyContent: m.replyContent || null,
    });
    if (messages.value.length > 80) {
        const dropped = messages.value.splice(0, messages.value.length - 80);
        dropped.forEach((d) => seenMessageIds.delete(d.id));
    }
    scrollChat();

    if (quiet) {
        return;
    }

    if (m.type === "gift" && m.giftCode) {
        const gift = gifts.value.find((g) => g.code === m.giftCode);
        if (gift) {
            showGiftBanner(m.name || "观众", gift, m.giftCount || 1);
        }
    }
    if (m.type === "chat" && m.content) {
        spawnDanmaku(`${m.name || "观众"}：${m.content}`);
    }
}

async function loadMessages() {
    try {
        const isHistory = lastMessageId.value === 0;
        const list = await fetchLiveMessages(props.room.room, lastMessageId.value, 50);
        list.forEach((m) => appendMessage(m, isHistory));
    } catch {
        // 轮询失败不打扰用户
    }
}

/* ------------------------------------------------------------ 弹幕 */
interface Danmaku {
    id: number;
    text: string;
    top: number;
}

const danmakuOn = ref(true);
const danmakus = ref<Danmaku[]>([]);
let danmakuSeq = 0;

function spawnDanmaku(text: string, mine = false) {
    if (!danmakuOn.value) {
        return;
    }
    const id = ++danmakuSeq;
    danmakus.value.push({
        id,
        text: mine ? `我：${text}` : text,
        top: 8 + Math.random() * 34,
    });
    later(9000, () => {
        danmakus.value = danmakus.value.filter((d) => d.id !== id);
    });
}

/* ------------------------------------------------------------ 实时字幕 */
const captionOn = ref(true);
const caption = ref(LIVE_CAPTIONS[0]);
let captionIndex = 0;

/* ------------------------------------------------------------ 点赞 */
const likeCount = ref(1268);

interface Heart {
    id: number;
    left: number;
    size: number;
    delay: number;
}

const hearts = ref<Heart[]>([]);
let heartSeq = 0;

function sendLike() {
    likeCount.value += 1;
    const id = ++heartSeq;
    hearts.value.push({
        id,
        left: -8 + Math.round(Math.random() * 26),
        size: 0.7 + Math.random() * 0.6,
        delay: Math.random() * 0.15,
    });
    later(1400, () => {
        hearts.value = hearts.value.filter((h) => h.id !== id);
    });
}

/* ------------------------------------------------------------ 送礼 */
const showGift = ref(false);
const balance = ref(0);
const gifts = ref<LiveGift[]>([]);
const giftRanks = ref<LiveGiftRank[]>([]);
const showShare = ref(false);
const showAudience = ref(false);

interface GiftBanner {
    id: number;
    name: string;
    gift: LiveGift;
    count: number;
}

const giftBanners = ref<GiftBanner[]>([]);
const burst = ref<{ key: number; gift: LiveGift; name: string } | null>(null);
let bannerSeq = 0;

/** 礼物飘屏 + 高价礼物全屏动效（自己送和别人送都走这里） */
function showGiftBanner(name: string, gift: LiveGift, count: number) {
    const id = ++bannerSeq;
    giftBanners.value.push({id, name, gift, count});
    if (giftBanners.value.length > 3) {
        giftBanners.value.shift();
    }
    later(3400, () => {
        giftBanners.value = giftBanners.value.filter((b) => b.id !== id);
    });

    if (gift.rare) {
        showGift.value = false;
        const key = ++bannerSeq;
        burst.value = {key, gift, name};
        later(2600, () => {
            if (burst.value?.key === key) {
                burst.value = null;
            }
        });
    }
}

async function onSendGift(payload: { gift: LiveGift; count: number }) {
    try {
        const result = await sendLiveGift({
            room: props.room.room,
            memberId: props.identity,
            name: props.nickname,
            giftCode: payload.gift.code,
            count: payload.count,
            hostName: hostName.value,
            level: 18,
        });
        balance.value = result.diamond;
        appendMessage(result.message);
        void loadGiftRank();
    } catch (e: any) {
        showToast(e?.message || "送礼失败");
    }
}

async function loadGiftRank() {
    try {
        giftRanks.value = await fetchGiftRank(props.room.room, 3);
    } catch {
        // 榜单失败不影响送礼
    }
}

/* ------------------------------------------------------------ 观众 / 分享 */
const audiencePreview = ref<string[]>(LIVE_AUDIENCES.slice(0, 4));

function avatarColor(index: number) {
    return ["linear-gradient(135deg,#ff9a6b,#f2427e)", "linear-gradient(135deg,#8f7dff,#5a3fd6)",
        "linear-gradient(135deg,#4ecdc4,#1f9d94)", "linear-gradient(135deg,#ffd75e,#e0a000)"][index % 4];
}

function shareTo(channel: string) {
    showShare.value = false;
    showToast(`已分享到${channel}（演示）`);
}

function copyLink() {
    navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
    showShare.value = false;
    showToast("直播链接已复制");
}

/* ------------------------------------------------------------ 聊天输入 */
const draft = ref("");

async function sendChat() {
    if (muteRemain.value > 0) {
        showToast("你已被禁言，暂时不能发言");
        return;
    }
    const text = draft.value.trim();
    if (!text) {
        return;
    }
    draft.value = "";
    const replyId = replyTarget.value?.id;
    try {
        const message = await postLiveMessage({
            room: props.room.room,
            memberId: props.identity,
            name: props.nickname,
            type: "chat",
            content: text,
            level: 18,
            replyId,
        });
        replyTarget.value = null;
        appendMessage(message);
    } catch (e: any) {
        draft.value = text;
        showToast(e?.message || "发送失败");
        // 被禁言/被踢是服务端判定的，立刻同步一次状态，别让用户一脸问号
        void syncMemberState();
    }
}

/* ------------------------------------------------------------ 直播间管理 */
const isHost = ref(false);
const noticeText = ref("");
const muteRemain = ref(0);
const muteRemainText = computed(() => {
    const sec = muteRemain.value;
    if (sec >= 3600) {
        return `${Math.ceil(sec / 3600)} 小时`;
    }
    if (sec >= 60) {
        return `${Math.ceil(sec / 60)} 分钟`;
    }
    return `${sec} 秒`;
});

const replyTarget = ref<{ id: number; memberId: string; name: string; text: string } | null>(null);
const adminTarget = ref<ChatItem | null>(null);
const showAdmin = ref(false);
const showMembers = ref(false);
const showNoticeEdit = ref(false);
const noticeDraft = ref("");
const members = ref<LiveRoomMember[]>([]);
const kickedOut = ref(false);

const adminTargetMuted = computed(() => {
    const t = adminTarget.value;
    if (!t?.memberId) {
        return false;
    }
    return !!findMember(t.memberId)?.mutedSeconds;
});

const adminTargetSub = computed(() => {
    const t = adminTarget.value;
    if (!t?.memberId) {
        return "观众";
    }
    const u = findMember(t.memberId);
    if (u?.role === 1) {
        return "主播";
    }
    if (u?.banned) {
        return "已拉黑";
    }
    if (u?.kicked) {
        return "已踢出";
    }
    if (u?.mutedSeconds) {
        return `禁言中，剩余 ${u.mutedSeconds} 秒`;
    }
    return "观众";
});

/** 公屏行点击：所有人可回复，主播额外拿到管理动作 */
function onRowTap(m: ChatItem) {
    if (m.type !== "chat") {
        return;
    }
    adminTarget.value = m;
    showAdmin.value = true;
}

function doReply() {
    const t = adminTarget.value;
    if (!t) {
        return;
    }
    replyTarget.value = {
        id: t.id,
        memberId: t.memberId || "",
        name: t.name || "观众",
        text: t.text,
    };
    showAdmin.value = false;
    showToast(`回复 @${t.name}`);
}

function findMember(memberId: string): LiveRoomMember | undefined {
    return members.value.find((u) => u.memberId === memberId);
}

function memberStatusText(u: LiveRoomMember) {
    if (u.role === 1) {
        return "主播";
    }
    if (u.banned) {
        return "已拉黑";
    }
    if (u.kicked) {
        return "已踢出";
    }
    if (u.mutedSeconds) {
        return `禁言中 · 剩余 ${u.mutedSeconds} 秒`;
    }
    return "正常";
}

/** 自己的状态轮询：被踢关房、被禁言锁输入、公告同步 */
async function syncMemberState() {
    if (ended.value || kickedOut.value) {
        return;
    }
    try {
        const state = await fetchLiveMemberState(props.room.room, props.identity);
        isHost.value = !!state.host;
        noticeText.value = state.notice?.content || "";
        if (state.kicked || state.banned) {
            kickedOut.value = true;
            showToast(state.banned ? "你已被主播拉黑" : "你已被主播请出直播间");
            later(1200, close);
            return;
        }
        const sec = state.member?.mutedSeconds || 0;
        if (sec > 0) {
            if (muteRemain.value <= 0) {
                showToast("你被主播禁言了");
            }
            muteRemain.value = sec;
        } else {
            muteRemain.value = 0;
        }
    } catch {
        // 轮询失败不打扰用户
    }
}

async function loadMembers() {
    if (!isHost.value) {
        return;
    }
    try {
        members.value = await fetchLiveMembers(props.room.room, props.identity);
    } catch {
        // 忽略
    }
}

function openMembers() {
    showMembers.value = true;
    void loadMembers();
}

function openNoticeEditor() {
    noticeDraft.value = noticeText.value;
    showNoticeEdit.value = true;
    showMembers.value = false;
}

async function saveNotice(clear: boolean) {
    const content = clear ? "" : noticeDraft.value.trim();
    if (!clear && !content) {
        showToast("公告内容不能为空");
        return;
    }
    try {
        const notice = await setLiveNotice({room: props.room.room, operatorId: props.identity, content});
        noticeText.value = notice?.content || "";
        showNoticeEdit.value = false;
        showToast(clear ? "公告已清空" : "公告已发布");
    } catch (e: any) {
        showToast(e?.message || "发布公告失败");
    }
}

async function doMute(minutes: number) {
    const t = adminTarget.value;
    if (!t?.memberId) {
        return;
    }
    try {
        await muteLiveMember({
            room: props.room.room,
            operatorId: props.identity,
            targetId: t.memberId,
            targetName: t.name,
            minutes,
            reason: minutes === 0 ? "违反直播间规则" : undefined,
        });
        showAdmin.value = false;
        showToast(minutes === 0 ? `${t.name} 已被本场禁言` : `${t.name} 已被禁言 ${minutes} 分钟`);
        await loadMembers();
    } catch (e: any) {
        showToast(e?.message || "禁言失败");
    }
}

async function doUnmute() {
    const t = adminTarget.value;
    if (!t?.memberId) {
        return;
    }
    try {
        await unmuteLiveMember({room: props.room.room, operatorId: props.identity, targetId: t.memberId});
        showAdmin.value = false;
        showToast(`已解除 ${t.name} 的禁言`);
        await loadMembers();
    } catch (e: any) {
        showToast(e?.message || "解除禁言失败");
    }
}

async function doKick(ban: boolean) {
    const t = adminTarget.value;
    if (!t?.memberId) {
        return;
    }
    try {
        await kickLiveMember({
            room: props.room.room,
            operatorId: props.identity,
            targetId: t.memberId,
            ban,
        });
        showAdmin.value = false;
        showToast(ban ? `已拉黑 ${t.name}` : `已将 ${t.name} 移出直播间`);
        await loadMembers();
    } catch (e: any) {
        showToast(e?.message || "操作失败");
    }
}

/** 成员列表里的快捷操作：已禁言就解禁，否则禁言 10 分钟 */
async function quickMute(u: LiveRoomMember) {
    if (u.mutedSeconds) {
        try {
            await unmuteLiveMember({room: props.room.room, operatorId: props.identity, targetId: u.memberId});
            showToast(`已解除 ${u.name} 的禁言`);
            await loadMembers();
        } catch (e: any) {
            showToast(e?.message || "解除禁言失败");
        }
        return;
    }
    try {
        await muteLiveMember({
            room: props.room.room,
            operatorId: props.identity,
            targetId: u.memberId,
            targetName: u.name || "",
            minutes: 10,
        });
        showToast(`${u.name} 已被禁言 10 分钟`);
        await loadMembers();
    } catch (e: any) {
        showToast(e?.message || "禁言失败");
    }
}

async function quickKick(u: LiveRoomMember) {
    try {
        await kickLiveMember({room: props.room.room, operatorId: props.identity, targetId: u.memberId});
        showToast(`已将 ${u.name} 移出直播间`);
        await loadMembers();
    } catch (e: any) {
        showToast(e?.message || "踢出失败");
    }
}

/* ------------------------------------------------------------ 连麦 */
const showCohost = ref(false);
const seats = ref<LiveSeat[]>([]);
const applying = ref(false);
const queueIndex = ref(0);
const onMic = ref(false);
const muted = ref(true);
const cameraOn = ref(false);
const selfVideoRef = ref<HTMLVideoElement>();

let selfStream: MediaStream | null = null;
let queueTimer: number | undefined;

/** 麦位 → 面板展示结构 */
const cohostSeats = computed<CoHostSeat[]>(() => {
    const list: CoHostSeat[] = [];
    seats.value
        .filter((s) => s.status === 2 && s.name)
        .forEach((s, i) => {
            list.push({
                id: s.id,
                name: s.name || "",
                initial: (s.name || "观").slice(0, 1),
                color: avatarColor(i),
                level: 0,
                speaking: s.status === 2 && s.muted === 0,
                isSelf: s.memberId === props.identity,
            });
        });
    return list;
});

async function loadSeats() {
    try {
        const list = await fetchLiveSeats(props.room.room);
        seats.value = list;
        const mine = list.find((s) => s.memberId === props.identity);
        if (mine) {
            onMic.value = mine.status === 2;
            muted.value = mine.muted === 1;
            cameraOn.value = mine.cameraOn === 1;
        } else {
            onMic.value = false;
        }
    } catch {
        // 轮询失败不打扰用户
    }
}

async function applyCohost() {
    if (applying.value || onMic.value) {
        return;
    }
    try {
        await applyLiveCohost({room: props.room.room, memberId: props.identity, name: props.nickname});
        await loadSeats();
    } catch (e: any) {
        showToast(e?.message || "连麦申请失败");
        return;
    }
    applying.value = true;
    queueIndex.value = 3;
    showToast("已发送连麦申请，等待主播同意");

    queueTimer = window.setInterval(() => {
        queueIndex.value -= 1;
        if (queueIndex.value <= 0) {
            stopQueue();
            void goOnMic();
        }
    }, 1800);
}

function stopQueue() {
    if (queueTimer) {
        window.clearInterval(queueTimer);
        queueTimer = undefined;
    }
}

async function cancelCohost() {
    applying.value = false;
    queueIndex.value = 0;
    stopQueue();
    try {
        await leaveLiveCohost({room: props.room.room, memberId: props.identity});
        await loadSeats();
    } catch {
        // 已释放时忽略
    }
    showToast("已取消连麦申请");
}

async function goOnMic() {
    applying.value = false;
    try {
        await joinLiveCohost({room: props.room.room, memberId: props.identity, name: props.nickname});
        await loadSeats();
    } catch (e: any) {
        showToast(e?.message || "上麦失败");
        return;
    }
    onMic.value = true;
    muted.value = true;
    cameraOn.value = false;
    await nextTick();
    // 本地只做预览：正式连麦需要把 track 推给媒体服务（WHIP）
    cameraOn.value = await openCamera();
    void syncCameraState(cameraOn.value);
}

async function openCamera(): Promise<boolean> {
    if (selfStream) {
        return true;
    }
    try {
        selfStream = await navigator.mediaDevices.getUserMedia({
            video: {width: {ideal: 640}, height: {ideal: 360}},
            audio: false,
        });
        await nextTick();
        if (selfVideoRef.value) {
            selfVideoRef.value.srcObject = selfStream;
            selfVideoRef.value.play().catch(() => undefined);
        }
        return true;
    } catch {
        showToast("摄像头未授权，可继续语音连麦");
        return false;
    }
}

function stopCamera() {
    selfStream?.getTracks().forEach((t) => t.stop());
    selfStream = null;
    if (selfVideoRef.value) {
        selfVideoRef.value.srcObject = null;
    }
}

async function syncCameraState(value: boolean) {
    try {
        await updateCohostState({
            room: props.room.room,
            memberId: props.identity,
            muted: muted.value,
            cameraOn: value,
        });
        await loadSeats();
    } catch {
        // 状态同步失败时以本地为准，下次轮询会纠正
    }
}

async function toggleCamera() {
    if (!onMic.value) {
        return;
    }
    if (cameraOn.value) {
        cameraOn.value = false;
        stopCamera();
        void syncCameraState(false);
        return;
    }
    cameraOn.value = await openCamera();
    void syncCameraState(cameraOn.value);
}

async function toggleMute() {
    if (!onMic.value) {
        return;
    }
    muted.value = !muted.value;
    showToast(muted.value ? "已静音" : "已开麦");
    try {
        await updateCohostState({
            room: props.room.room,
            memberId: props.identity,
            muted: muted.value,
            cameraOn: cameraOn.value,
        });
        await loadSeats();
    } catch {
        // 忽略
    }
}

async function hangup() {
    stopCamera();
    onMic.value = false;
    muted.value = true;
    cameraOn.value = false;
    try {
        await leaveLiveCohost({room: props.room.room, memberId: props.identity});
        await loadSeats();
    } catch {
        // 忽略
    }
    showToast("已结束连麦");
}

/* ------------------------------------------------------------ 关闭 / 清理 */
function cleanup() {
    timers.forEach((t) => window.clearInterval(t));
    timers.length = 0;
    timeouts.forEach((t) => window.clearTimeout(t));
    timeouts.length = 0;
    stopQueue();
    stopCamera();
    try {
        playPc?.close();
    } catch {
        // ignore
    }
    playPc = null;
    try {
        hlsPlayer?.destroy();
    } catch {
        // ignore
    }
    hlsPlayer = null;
}

function close() {
    cleanup();
    emit("close");
}

/* ------------------------------------------------------------ 生命周期 */
async function bootstrap() {
    // 先建档：主播本人顺便认领房间，被拉黑的人会被服务端挡在门外
    try {
        const member = await enterLiveRoom({
            room: props.room.room,
            memberId: props.identity,
            name: props.nickname,
            host: mine.value,
        });
        isHost.value = member?.role === 1;
    } catch (e: any) {
        showToast(e?.message || "进入直播间失败");
        later(1500, close);
        return;
    }

    try {
        const [giftList, asset] = await Promise.all([
            fetchLiveGifts(),
            fetchLiveAsset(props.identity),
        ]);
        gifts.value = giftList;
        balance.value = asset.diamond;
    } catch {
        // 目录/余额失败时仍可看播，送礼会提示错误
    }

    try {
        noticeText.value = (await fetchLiveNotice(props.room.room))?.content || "";
    } catch {
        // 公告失败不影响看播
    }

    await loadMessages();
    await loadSeats();
    void loadGiftRank();
    void syncMemberState();

    // 进场消息落库，其他人可见
    postLiveMessage({
        room: props.room.room,
        memberId: props.identity,
        name: props.nickname,
        type: "join",
        level: 0,
    }).then(appendMessage).catch(() => undefined);
}

onMounted(() => {
    void bootstrap();
    void connect();

    // 公屏增量轮询
    every(2000, () => {
        if (ended.value) {
            return;
        }
        void loadMessages();
    });

    // 麦位轮询
    every(3000, () => {
        if (ended.value) {
            return;
        }
        void loadSeats();
    });

    // 自己的状态：被禁言 / 被踢 / 公告，5 秒一次
    every(5000, () => {
        if (ended.value) {
            return;
        }
        void syncMemberState();
    });

    // 实时字幕（暂无 ASR，先用演示文案）
    every(4200, () => {
        if (!captionOn.value || ended.value) {
            return;
        }
        captionIndex = (captionIndex + 1) % LIVE_CAPTIONS.length;
        caption.value = LIVE_CAPTIONS[captionIndex];
    });
});

onBeforeUnmount(cleanup);
</script>

<style lang="scss" scoped>
.live-room {
  position: fixed;
  inset: 0;
  z-index: 3000;
  overflow: hidden;
  background: #0b0810;
  color: #fff;

  &__video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    background: #000;
    object-fit: cover;
  }

  &__mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(
        180deg,
        rgba(0, 0, 0, 0.55) 0%,
        rgba(0, 0, 0, 0) 20%,
        rgba(0, 0, 0, 0) 44%,
        rgba(0, 0, 0, 0.66) 78%,
        rgba(0, 0, 0, 0.92) 100%
    );
    pointer-events: none;
  }
}

/* ---------------------------------------------------------------- 顶部 */
.room-top {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: calc(0.55rem + env(safe-area-inset-top)) 0.55rem 0.4rem;

  &__back {
    flex: 0 0 auto;
    width: 1.7rem;
    height: 1.7rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.34);
    backdrop-filter: blur(6px);
    color: #fff;
    font-size: 0.8rem;
  }

  &__tools {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 0.28rem;
  }
}

.host-card {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  padding: 0.16rem 0.3rem 0.16rem 0.16rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 1.2rem;
  background: rgba(0, 0, 0, 0.34);
  backdrop-filter: blur(8px);

  &__avatar {
    position: relative;
    flex: 0 0 auto;
    width: 1.32rem;
    height: 1.32rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #ff9a6b, #f2427e);
    font-size: 0.66rem;
    font-weight: 700;
    line-height: 1.32rem;
    text-align: center;

    &.is-live::after {
      content: "";
      position: absolute;
      right: -0.02rem;
      bottom: -0.02rem;
      width: 0.42rem;
      height: 0.42rem;
      border: 2px solid #2b1a2c;
      border-radius: 50%;
      background: #ff3b6b;
      box-shadow: 0 0 0.3rem #ff3b6b;
      animation: live-pulse 1.6s ease-in-out infinite;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    overflow: hidden;
    font-size: 0.68rem;
    font-weight: 600;
    line-height: 1.25;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__lv {
    margin-left: 0.15rem;
    padding: 0 0.16rem;
    border-radius: 0.25rem;
    background: linear-gradient(135deg, #ffd75e, #f09a00);
    color: #4a2a00;
    font-size: 0.46rem;
    font-weight: 700;
    vertical-align: 1px;
  }

  &__sub {
    margin-top: 0.02rem;
    color: rgba(255, 255, 255, 0.62);
    font-size: 0.52rem;
    white-space: nowrap;
  }

  &__follow {
    flex: 0 0 auto;
    padding: 0.16rem 0.46rem;
    border: none;
    border-radius: 1rem;
    background: linear-gradient(135deg, #ff9a3c 0%, #ff4d6d 100%);
    box-shadow: 0 0.2rem 0.5rem rgba(255, 77, 109, 0.35);
    color: #fff;
    font-size: 0.6rem;
    font-weight: 700;

    &.done {
      background: rgba(255, 255, 255, 0.18);
      box-shadow: none;
      color: rgba(255, 255, 255, 0.72);
    }
  }
}

.tool-chip {
  width: 1.7rem;
  height: 1.7rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.34);
  backdrop-filter: blur(6px);
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.55rem;
  font-weight: 600;

  &.on {
    background: rgba(255, 255, 255, 0.92);
    color: #1a1420;
  }

  &--danger {
    width: auto;
    padding: 0 0.5rem;
    border-radius: 1rem;
    border-color: rgba(255, 92, 122, 0.55);
    background: rgba(242, 66, 126, 0.9);
    color: #fff;

    &:hover {
      background: #ff5c7a;
    }
  }
}

.proto-chip {
  padding: 0 0.4rem;
  height: 1.7rem;
  display: flex;
  align-items: center;
  border-radius: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(0, 0, 0, 0.34);
  color: rgba(255, 255, 255, 0.72);
  font-size: 0.55rem;
  letter-spacing: 0.02em;
}

/* ---------------------------------------------------------------- 弹幕 */
.danmaku-layer {
  position: absolute;
  top: 18%;
  left: 0;
  right: 0;
  height: 42%;
  overflow: hidden;
  pointer-events: none;
}

.danmaku {
  position: absolute;
  left: 100%;
  padding: 0.1rem 0.42rem;
  border-radius: 1rem;
  background: rgba(0, 0, 0, 0.28);
  font-size: 0.72rem;
  line-height: 1.4;
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
  animation: danmaku-move 9s linear forwards;
}

@keyframes danmaku-move {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(calc(-100vw - 100%));
  }
}

/* ---------------------------------------------------------------- 右侧 */
.room-side {
  position: absolute;
  right: 0.5rem;
  bottom: 8.4rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
}

.audience {
  display: flex;
  flex-direction: column;
  align-items: center;

  &__ava {
    width: 1.12rem;
    height: 1.12rem;
    margin-top: -0.34rem;
    border: 1px solid rgba(255, 255, 255, 0.6);
    border-radius: 50%;
    font-size: 0.5rem;
    line-height: 1.1rem;
    text-align: center;

    &:first-child {
      margin-top: 0;
    }
  }

  &__count {
    margin-top: 0.2rem;
    color: rgba(255, 255, 255, 0.8);
    font-size: 0.5rem;
  }
}

.side-btn {
  width: 2.15rem;
  height: 2.15rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.02rem;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.32);
  backdrop-filter: blur(6px);
  color: #fff;
  font-size: 0.5rem;

  &--like {
    border-color: rgba(255, 120, 170, 0.55);
    background: radial-gradient(circle at 30% 25%, rgba(255, 140, 180, 0.55), rgba(190, 40, 110, 0.55));
    box-shadow: 0 0 0.7rem rgba(255, 90, 150, 0.45);
  }
}

.side-emoji {
  font-size: 0.92rem;
  line-height: 1.05;
}

.side-label {
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.48rem;
  line-height: 1;
}

.side-like {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.12rem;

  &__heart {
    font-size: 1rem;
    line-height: 1;
    filter: drop-shadow(0 0 0.25rem rgba(255, 255, 255, 0.6));
  }
}

.float-heart {
  position: absolute;
  bottom: 1.9rem;
  color: #ff5d95;
  text-shadow: 0 0 0.35rem rgba(255, 90, 150, 0.9);
  animation: heart-float 1.3s ease-out forwards;
  pointer-events: none;
}

@keyframes heart-float {
  0% {
    opacity: 0;
    transform: translateY(0) scale(0.5);
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-3.6rem) scale(1.15) rotate(12deg);
  }
}

/* ---------------------------------------------------------------- 字幕 */
.room-caption {
  position: absolute;
  left: 0.6rem;
  right: 3.2rem;
  bottom: 11.4rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.28rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 0.6rem;
  background: rgba(10, 6, 16, 0.42);
  backdrop-filter: blur(6px);

  &__tag {
    flex: 0 0 auto;
    padding: 0.02rem 0.2rem;
    border-radius: 0.22rem;
    background: rgba(120, 200, 255, 0.22);
    color: #9fd8ff;
    font-size: 0.5rem;
    letter-spacing: 0.02em;
  }

  &__text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: #fff;
    font-size: 0.7rem;
    line-height: 1.4;
    white-space: nowrap;
    text-overflow: ellipsis;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
    animation: cap-in 0.35s ease;
  }
}

@keyframes cap-in {
  from {
    opacity: 0;
    transform: translateY(0.2rem);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ---------------------------------------------------------------- 礼物飘屏 */
.gift-banners {
  position: absolute;
  left: 0.6rem;
  top: 4.15rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
  z-index: 3;
}

.gift-banner {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  height: 1.42rem;
  max-width: 12rem;
  padding: 0 0.5rem 0 0.15rem;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 1rem;
  background: linear-gradient(90deg, rgba(255, 77, 140, 0.9), rgba(150, 60, 210, 0.5));
  box-shadow: 0 0.2rem 0.6rem rgba(180, 40, 120, 0.32);
  font-size: 0.58rem;
  white-space: nowrap;

  &__ava {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.28);
    font-size: 0.5rem;
    line-height: 1.1rem;
    text-align: center;
  }

  &__emoji {
    font-size: 0.85rem;
  }

  &__count {
    color: #ffe27a;
    font-weight: 700;
  }
}

.banner-enter-active {
  transition: all 0.35s cubic-bezier(0.22, 1.2, 0.4, 1);
}

.banner-leave-active {
  transition: all 0.3s ease;
}

.banner-enter-from {
  opacity: 0;
  transform: translateX(-1.2rem) scale(0.9);
}

.banner-leave-to {
  opacity: 0;
  transform: translateY(-0.4rem);
}

/* ---------------------------------------------------------------- 公屏 */
.chat {
  position: absolute;
  left: 0.6rem;
  right: 3.1rem;
  bottom: 3.1rem;
  height: 7.6rem;
  overflow-y: auto;
  padding-right: 0.1rem;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 34%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 34%);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &.dim {
    opacity: 0.45;
  }

  &__row {
    margin-bottom: 0.3rem;
    font-size: 0.68rem;
    line-height: 1.5;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.75);
  }

  &__lv {
    display: inline-block;
    margin-right: 0.18rem;
    padding: 0 0.18rem;
    border-radius: 0.2rem;
    background: linear-gradient(135deg, #8f7dff, #5a3fd6);
    color: #fff;
    font-size: 0.5rem;
    line-height: 1rem;
    vertical-align: 1px;
  }

  &__name {
    color: #9fd8ff;
  }

  &__host {
    margin-right: 0.16rem;
    padding: 0 0.16rem;
    border-radius: 0.2rem;
    background: linear-gradient(135deg, #ff9a3c, #ff4d6d);
    color: #fff;
    font-size: 0.46rem;
    line-height: 0.9rem;
    vertical-align: 1px;
  }

  &__text {
    color: #fff;
  }

  &__join {
    color: rgba(255, 255, 255, 0.5);
    font-size: 0.62rem;
  }

  &__gift {
    display: inline-block;
    padding: 0.1rem 0.4rem;
    border-radius: 0.5rem;
    background: linear-gradient(90deg, rgba(255, 77, 140, 0.38), rgba(150, 60, 210, 0.2));
    color: #ffd9e6;
  }

  &__system {
    display: inline-block;
    padding: 0.08rem 0.4rem;
    border-radius: 0.5rem;
    background: rgba(120, 200, 255, 0.18);
    color: #9fd8ff;
    font-size: 0.6rem;
  }
}

/* ---------------------------------------------------------------- 底部 */
.room-bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.6rem calc(0.55rem + env(safe-area-inset-bottom));
  background: linear-gradient(to top, rgba(0, 0, 0, 0.75), rgba(0, 0, 0, 0));

  &__input {
    flex: 1;
    display: flex;
    align-items: center;
    height: 1.95rem;
    padding: 0 0.35rem 0 0.7rem;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 1rem;
    background: rgba(255, 255, 255, 0.13);
    backdrop-filter: blur(8px);

    input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      color: #fff;
      font-size: 0.66rem;

      &::placeholder {
        color: rgba(255, 255, 255, 0.5);
      }
    }
  }

  &__send {
    padding: 0.2rem 0.5rem;
    border: none;
    border-radius: 1rem;
    background: linear-gradient(135deg, #ff9a3c, #ff4d6d);
    color: #fff;
    font-size: 0.58rem;
    font-weight: 600;
  }

  &__icon {
    flex: 0 0 auto;
    width: 1.95rem;
    height: 1.95rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.13);
    backdrop-filter: blur(8px);
    color: #fff;
    font-size: 0.85rem;

    &--gift {
      background: linear-gradient(135deg, #ff7a5c, #f2427e);
      border-color: transparent;
      box-shadow: 0 0.2rem 0.6rem rgba(242, 66, 126, 0.4);
    }
  }

  &__mic {
    font-size: 0.92rem;
    line-height: 1;
  }
}

/* ---------------------------------------------------------------- 连麦小窗 */
.self-preview {
  position: absolute;
  right: 2.85rem;
  top: calc(3.5rem + env(safe-area-inset-top));
  width: 4.2rem;
  height: 3rem;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 0.5rem;
  background: #000;
  box-shadow: 0 0.3rem 0.9rem rgba(0, 0, 0, 0.5);

  &__video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform: scaleX(-1);
  }

  &__fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #4a3a63, #241a33);
    color: rgba(255, 255, 255, 0.7);
    font-size: 1rem;
  }

  &__tag {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.08rem 0.3rem;
    background: rgba(0, 0, 0, 0.5);
    font-size: 0.46rem;

    span {
      color: #6dffc2;
    }

    .off {
      color: #ffb45e;
    }
  }

  &__hangup {
    color: #ff8fa8 !important;
  }
}

/* ---------------------------------------------------------------- 连接提示 */
.play-hint {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.36rem 0.7rem;
  border-radius: 1rem;
  background: rgba(0, 0, 0, 0.55);
  font-size: 0.66rem;
  transform: translate(-50%, -50%);

  &__spinner {
    width: 0.6rem;
    height: 0.6rem;
    border: 2px solid rgba(255, 255, 255, 0.25);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ---------------------------------------------------------------- 结束 */
.room-end {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 1.6rem;
  background: rgba(8, 5, 12, 0.78);
  backdrop-filter: blur(8px);

  &__card {
    width: 100%;
    max-width: 16rem;
    padding: 1.4rem 1rem 1.1rem;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 1rem;
    background: rgba(30, 22, 42, 0.9);
    text-align: center;
  }

  &__avatar {
    width: 3.1rem;
    height: 3.1rem;
    margin: 0 auto 0.6rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #ff9a6b, #f2427e);
    font-size: 1.2rem;
    font-weight: 700;
    line-height: 3.1rem;
  }

  &__title {
    font-size: 0.92rem;
    font-weight: 700;
  }

  &__sub {
    margin-top: 0.3rem;
    color: rgba(255, 255, 255, 0.5);
    font-size: 0.62rem;
    line-height: 1.6;
  }

  &__follow {
    width: 100%;
    margin-top: 0.9rem;
    padding: 0.46rem 0;
    border: none;
    border-radius: 1.2rem;
    background: linear-gradient(135deg, #ff9a3c, #ff4d6d);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 700;

    &.done {
      background: rgba(255, 255, 255, 0.16);
      color: rgba(255, 255, 255, 0.7);
    }
  }

  &__back {
    width: 100%;
    margin-top: 0.4rem;
    padding: 0.44rem 0;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 1.2rem;
    background: transparent;
    color: rgba(255, 255, 255, 0.72);
    font-size: 0.68rem;
  }
}

/* ---------------------------------------------------------------- 全屏礼物 */
.gift-burst {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  pointer-events: none;
  z-index: 5;

  &__flash {
    position: absolute;
    width: 12rem;
    height: 12rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 120, 180, 0.45), transparent 65%);
    animation: burst-flash 2.4s ease-out forwards;
  }

  &__emoji {
    position: relative;
    font-size: 4.4rem;
    filter: drop-shadow(0 0 1.2rem rgba(255, 130, 180, 0.85));
    animation: burst-pop 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  &__text {
    position: relative;
    padding: 0.22rem 0.7rem;
    border-radius: 1rem;
    background: rgba(0, 0, 0, 0.45);
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
}

@keyframes burst-pop {
  0% {
    opacity: 0;
    transform: scale(0.3) rotate(-14deg);
  }
  22% {
    opacity: 1;
    transform: scale(1.2) rotate(0deg);
  }
  70% {
    opacity: 1;
    transform: scale(1.08);
  }
  100% {
    opacity: 0;
    transform: scale(1.35);
  }
}

@keyframes burst-flash {
  0% {
    opacity: 0;
    transform: scale(0.4);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: scale(1.6);
  }
}

@keyframes live-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}

/* ---------------------------------------------------------------- 分享 / 观众 */
.share-panel {
  padding: 0.9rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  border-radius: 1rem 1rem 0 0;
  background: #fff;

  &__title {
    margin-bottom: 0.7rem;
    color: #323233;
    font-size: 0.8rem;
    font-weight: 600;
    text-align: center;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.4rem;
  }

  &__cancel {
    margin-top: 0.8rem;
    padding-top: 0.6rem;
    border-top: 1px solid #f0f0f0;
    color: #969799;
    font-size: 0.74rem;
    text-align: center;
  }
}

.share-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;

  span {
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 50%;
    background: #f6f7f9;
    font-size: 1.1rem;
    line-height: 2.4rem;
    text-align: center;
  }

  em {
    color: #646566;
    font-size: 0.6rem;
    font-style: normal;
  }
}

.audience-panel {
  padding: 0.85rem 0.8rem calc(0.8rem + env(safe-area-inset-bottom));
  border-radius: 1rem 1rem 0 0;
  background: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #323233;
    font-size: 0.8rem;
    font-weight: 600;
  }

  &__list {
    max-height: 12rem;
    margin-top: 0.5rem;
    overflow-y: auto;
  }
}

.audience-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid #f5f5f5;

  &__ava {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    color: #fff;
    font-size: 0.62rem;
    line-height: 1.5rem;
    text-align: center;
  }

  &__name {
    flex: 1;
    color: #323233;
    font-size: 0.72rem;
  }

  &__rank {
    padding: 0.04rem 0.3rem;
    border-radius: 0.5rem;
    background: linear-gradient(135deg, #ffd75e, #f09a00);
    color: #4a2a00;
    font-size: 0.52rem;
  }
}

/* ---------------------------------------------------------------- 直播间管理 */
.tool-chip--host {
  background: linear-gradient(135deg, #ffb648, #ff7a45);
  color: #3a1a00;
  font-weight: 600;
}

.room-notice {
  position: absolute;
  left: 0.6rem;
  right: 3.1rem;
  bottom: 11.1rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.28rem 0.45rem;
  border-radius: 0.6rem;
  background: rgba(255, 214, 102, 0.16);
  border: 1px solid rgba(255, 214, 102, 0.32);
  backdrop-filter: blur(6px);
  font-size: 0.58rem;
  color: #ffe6a8;

  &__tag {
    flex: none;
    padding: 0 0.24rem;
    border-radius: 0.24rem;
    background: linear-gradient(135deg, #ffd75e, #f0a500);
    color: #4a2a00;
    font-size: 0.48rem;
    line-height: 1.1;
    font-weight: 600;
  }

  &__text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__edit {
    flex: none;
    color: rgba(255, 230, 168, 0.75);
    font-size: 0.5rem;
  }
}

.chat__row.is-tapable {
  cursor: pointer;
}

.chat__quote {
  margin-bottom: 0.12rem;
  padding: 0.12rem 0.32rem;
  border-left: 2px solid rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.1);
  border-radius: 0.16rem;
  font-size: 0.56rem;
  line-height: 1.35;
  color: rgba(255, 255, 255, 0.72);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;

  &-name {
    margin-right: 0.2rem;
    color: #9fd8ff;
  }

  &-text {
    color: rgba(255, 255, 255, 0.66);
  }
}

.room-bottom__tips {
  position: absolute;
  left: 0.6rem;
  right: 0.6rem;
  bottom: 100%;
  margin-bottom: 0.24rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.reply-bar {
  display: flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.24rem 0.42rem;
  border-radius: 0.5rem;
  background: rgba(0, 0, 0, 0.55);
  border-left: 2px solid #ff5c96;
  font-size: 0.56rem;
  color: rgba(255, 255, 255, 0.8);

  &__label {
    flex: none;
    color: #ff9ec3;
  }

  &__text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: rgba(255, 255, 255, 0.6);
  }

  &__close {
    flex: none;
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.6);
  }
}

.mute-bar {
  padding: 0.24rem 0.42rem;
  border-radius: 0.5rem;
  background: rgba(255, 77, 109, 0.2);
  border: 1px solid rgba(255, 77, 109, 0.35);
  font-size: 0.56rem;
  color: #ffb3c1;
}

.room-bottom__input.disabled {
  opacity: 0.75;
  border-color: rgba(255, 77, 109, 0.32);

  input {
    color: #ffb3c1;
  }
}

/* 消息操作面板 */
.admin-panel {
  padding: 0.5rem 0.6rem calc(0.6rem + env(safe-area-inset-bottom));
  border-radius: 0.9rem 0.9rem 0 0;
  background: #1b1622;
  color: #fff;

  &__head {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.2rem 0.1rem 0.4rem;
  }

  &__ava {
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #8f7dff, #5a3fd6);
    font-size: 0.74rem;
    line-height: 1.9rem;
    text-align: center;
  }

  &__name {
    font-size: 0.74rem;
    font-weight: 600;
  }

  &__sub {
    margin-top: 0.08rem;
    font-size: 0.56rem;
    color: rgba(255, 255, 255, 0.5);
  }

  &__quote {
    margin: 0.1rem 0.1rem 0.4rem;
    padding: 0.26rem 0.42rem;
    border-radius: 0.4rem;
    background: rgba(255, 255, 255, 0.06);
    color: rgba(255, 255, 255, 0.62);
    font-size: 0.58rem;
    line-height: 1.4;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  &__actions {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.35rem;
  }

  &__cancel {
    margin-top: 0.45rem;
    padding: 0.5rem;
    border-radius: 0.6rem;
    background: rgba(255, 255, 255, 0.07);
    text-align: center;
    font-size: 0.68rem;
    color: rgba(255, 255, 255, 0.72);
  }
}

.admin-act {
  height: 1.75rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.6rem;
  background: rgba(255, 255, 255, 0.07);
  color: #fff;
  font-size: 0.63rem;

  &--danger {
    border-color: rgba(255, 77, 109, 0.4);
    background: rgba(255, 77, 109, 0.16);
    color: #ffb3c1;
  }

  &--ok {
    border-color: rgba(80, 214, 160, 0.4);
    background: rgba(80, 214, 160, 0.14);
    color: #9df0cd;
  }
}

/* 成员管理 */
.member-panel {
  padding: 0.5rem 0.6rem calc(0.6rem + env(safe-area-inset-bottom));
  border-radius: 0.9rem 0.9rem 0 0;
  background: #1b1622;
  color: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.24rem 0.1rem 0.5rem;
    font-size: 0.7rem;
    font-weight: 600;
  }

  &__ops {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.62rem;
  }

  &__notice {
    padding: 0.12rem 0.38rem;
    border-radius: 0.4rem;
    background: rgba(255, 214, 102, 0.16);
    color: #ffe6a8;
    font-weight: 400;
  }

  &__list {
    max-height: 60vh;
    overflow-y: auto;
  }

  &__empty {
    padding: 0.9rem 0;
    text-align: center;
    font-size: 0.6rem;
    color: rgba(255, 255, 255, 0.4);
  }
}

.member-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.36rem 0.1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);

  &__ava {
    flex: none;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    font-size: 0.62rem;
    line-height: 1.5rem;
    text-align: center;
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.66rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    em {
      margin-left: 0.24rem;
      padding: 0 0.2rem;
      border-radius: 0.2rem;
      background: linear-gradient(135deg, #ff9a3c, #ff4d6d);
      font-size: 0.46rem;
      font-style: normal;
    }
  }

  &__sub {
    margin-top: 0.06rem;
    font-size: 0.52rem;
    color: rgba(255, 255, 255, 0.45);
  }

  &__act {
    flex: none;
    padding: 0.1rem 0.36rem;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 0.45rem;
    background: rgba(255, 255, 255, 0.07);
    color: #fff;
    font-size: 0.55rem;
    line-height: 1.5;

    &--danger {
      border-color: rgba(255, 77, 109, 0.4);
      background: rgba(255, 77, 109, 0.16);
      color: #ffb3c1;
    }
  }
}

/* 公告编辑 */
.notice-panel {
  padding: 0.6rem 0.7rem calc(0.7rem + env(safe-area-inset-bottom));
  border-radius: 0.9rem 0.9rem 0 0;
  background: #1b1622;
  color: #fff;

  &__title {
    font-size: 0.72rem;
    font-weight: 600;
    margin-bottom: 0.45rem;
  }

  textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.4rem 0.5rem;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 0.5rem;
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
    font-size: 0.62rem;
    line-height: 1.5;
    resize: none;
    outline: none;
  }

  &__count {
    margin-top: 0.2rem;
    text-align: right;
    font-size: 0.52rem;
    color: rgba(255, 255, 255, 0.4);
  }

  &__ops {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }

  &__clear,
  &__save {
    flex: 1;
    height: 1.8rem;
    border: none;
    border-radius: 0.6rem;
    font-size: 0.66rem;
  }

  &__clear {
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.72);
  }

  &__save {
    background: linear-gradient(135deg, #ff9a6b, #f2427e);
    color: #fff;
    font-weight: 600;
  }
}
</style>