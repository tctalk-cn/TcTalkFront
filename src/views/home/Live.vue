<template>
  <div class="live-page">
    <div class="live-page__hero">
      <div class="hero-head">
        <div>
          <div class="live-page__hero-title">直播</div>
          <div class="live-page__hero-sub">实时开播 · 边听边聊 · 送礼物</div>
        </div>
        <span v-if="view === 'list'" class="live-page__hero-btn" @click="openPublish">我要开播</span>
        <span v-else class="live-page__hero-btn" @click="backToList">返回列表</span>
      </div>
      <div v-if="view === 'list'" class="hero-stats">
        <div class="hero-stat">
          <strong>{{ rooms.length }}</strong>
          <span>正在直播</span>
        </div>
        <i class="hero-stats__line"/>
        <div class="hero-stat">
          <strong>{{ formatCount(totalViewers) }}</strong>
          <span>在线观众</span>
        </div>
        <i class="hero-stats__line"/>
        <div class="hero-stat">
          <strong>24h</strong>
          <span>随时回听</span>
        </div>
      </div>
    </div>

    <!-- 列表 -->
    <template v-if="view === 'list'">
      <div v-if="loading && !rooms.length" class="live-page__tip">正在加载直播列表…</div>

      <div v-else-if="rooms.length" class="live-page__grid">
        <div v-for="(item, index) in rooms" :key="item.room" class="live-card" @click="enterRoom(item)">
          <div class="live-card__cover" :style="{background: coverBg(index)}">
            <span class="live-card__initial">{{ (item.hostName || '主').slice(0, 1) }}</span>
            <span class="live-card__badge"><i/>直播中</span>
            <span v-if="item.protocol && item.protocol !== 'webrtc'" class="live-card__proto">
              {{ item.protocol.toUpperCase() }}
            </span>
            <span class="live-card__viewers">
              <van-icon name="eye-o"/> {{ formatCount(item.viewers || 0) }}
            </span>
            <span class="live-card__wave"><i/><i/><i/><i/></span>
          </div>
          <div class="live-card__body">
            <div class="live-card__ava" :style="{background: coverBg(index)}">
              {{ (item.hostName || '主').slice(0, 1) }}
            </div>
            <div class="live-card__text">
              <div class="live-card__title">{{ item.hostName || item.hostIdentity }}</div>
              <div class="live-card__meta">{{ formatStarted(item.startedAt) }}</div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="live-page__empty">
        <van-empty image="network" description="暂时没有人在直播">
          <template #description>
            <p class="live-page__empty-title">暂时没有人在直播</p>
            <p class="live-page__empty-desc">
              这里展示正在直播的房间。点右上角「我要开播」，授权摄像头后即可开一场。
            </p>
          </template>
        </van-empty>
      </div>

      <div v-if="error" class="live-page__error">{{ error }}</div>
    </template>

    <!-- 观看：沉浸式直播间 -->
    <template v-else-if="view === 'play'">
      <LiveRoom
          v-if="playing"
          :room="playing"
          :identity="identity"
          :nickname="nickname"
          @close="closeRoom"
      />
    </template>

    <!-- 开播 -->
    <template v-else>
      <div class="live-stage" @click="onStageClick">
        <video ref="previewVideoRef" class="live-stage__video" autoplay muted playsinline
               :loop="sourceMode !== 'camera'"/>
        <div v-if="publishHint" class="live-stage__hint">{{ publishHint }}</div>
        <div class="live-stage__bar">
          <span class="live-stage__title">
            {{ publishing ? (sourceMode === 'server' ? `后台推流中 · 已播 ${serverTask?.seconds || 0}s` : '推流中') : '未开播' }}
          </span>
          <span class="live-stage__tag" :class="{'is-off': !publishing}">
            {{ publishing ? 'LIVE' : '预览' }}
          </span>
        </div>
      </div>

      <!-- 直播中：主播管理台（禁言 / 踢人 / 公告 / 清屏 / 公屏速览） -->
      <div v-if="publishing" class="live-console">
        <div class="live-console__head">
          <span class="live-console__title"><i/>直播管理</span>
          <span class="live-console__stat">
            {{ adminMembers.length }} 人在房间 · {{ mutedCount ? `${mutedCount} 人禁言中` : "无禁言" }}
          </span>
        </div>

        <div class="live-console__notice">
          <span class="live-console__notice-tag">公告</span>
          <span class="live-console__notice-text">{{ noticeText || "还没设置公告，给观众留句话" }}</span>
          <span class="live-console__notice-btn" @click="openNoticeEditor">设置</span>
        </div>

        <div class="live-console__ops">
          <span class="live-console__op" :class="{on: showMembers}" @click="toggleMembers">
            {{ showMembers ? "收起成员" : `成员管理（${adminMembers.length}）` }}
          </span>
          <span class="live-console__op" @click="refreshAdmin">刷新</span>
          <span class="live-console__op live-console__op--danger" @click="clearChat">清屏</span>
        </div>

        <div v-if="showMembers" class="live-console__members">
          <div v-for="u in adminMembers" :key="u.memberId" class="console-member">
            <span class="console-member__ava">{{ (u.name || u.memberId).slice(0, 1) }}</span>
            <div class="console-member__meta">
              <div class="console-member__name">
                {{ u.name || u.memberId }}
                <em v-if="u.role === 1">主播</em>
              </div>
              <div class="console-member__sub">{{ memberStatusText(u) }}</div>
            </div>
            <template v-if="u.role !== 1 && u.memberId !== identity">
              <span class="console-member__btn" @click="openMuteSheet(u)">
                {{ u.mutedSeconds ? "解禁" : "禁言" }}
              </span>
              <span class="console-member__btn console-member__btn--danger" @click="kickMember(u)">踢出</span>
            </template>
          </div>
          <div v-if="!adminMembers.length" class="live-console__empty">还没有观众进来</div>
        </div>

        <div class="live-console__chat">
          <div class="live-console__chat-head">最新公屏</div>
          <div v-for="m in adminMessages" :key="m.id" class="console-msg">
            <span class="console-msg__name">{{ m.name || "观众" }}</span>
            <span class="console-msg__text">{{ m.content }}</span>
            <span class="console-msg__act" @click="openMuteByMessage(m)">禁言</span>
          </div>
          <div v-if="!adminMessages.length" class="live-console__empty">还没有人发言</div>
        </div>
      </div>

      <div class="live-form">
        <!-- 隐藏的文件选择框：本机推流和后台推流共用 -->
        <input ref="fileInputRef" class="live-form__file-input" type="file"
               accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
               @change="onFileChange"/>
        <div class="live-form__source">
          <span class="live-form__source-item"
                :class="{'is-active': sourceMode === 'camera'}"
                @click="switchSource('camera')">摄像头</span>
          <span class="live-form__source-item"
                :class="{'is-active': sourceMode === 'file'}"
                @click="pickFile('file')">本机推流</span>
          <span class="live-form__source-item"
                :class="{'is-active': sourceMode === 'server'}"
                @click="switchSource('server')">后台推流</span>
          <span v-if="sourceMode !== 'camera' && videoFileName" class="live-form__file">{{ videoFileName }}</span>
          <span v-if="sourceMode === 'server' && !publishing" class="live-form__pick" @click="pickFile('server')">
            {{ videoFileName ? '换一个视频' : '选择视频文件（可选）' }}
          </span>
        </div>
        <div v-if="sourceMode !== 'server'" class="beauty">
          <div class="beauty__head">
            <span class="beauty__title">美颜特效</span>
            <span v-if="beautyPolicyName" class="beauty__policy">{{ beautyPolicyName }}</span>
            <span v-if="!beautyReady" class="beauty__disabled">当前环境不支持画布取流</span>
            <van-switch v-model="beauty.enabled" size="1.1rem" :disabled="!beautyReady"/>
          </div>
          <div v-if="beauty.enabled && beautyReady" class="beauty__body">
            <div class="beauty__group">
              <span class="beauty__group-title">肤质</span>
              <div class="beauty__row">
                <span class="beauty__label">磨皮</span>
                <van-slider v-model="beauty.smooth" :max="100" bar-height="0.16rem"/>
                <span class="beauty__value">{{ beauty.smooth }}</span>
              </div>
              <div class="beauty__row">
                <span class="beauty__label">美白</span>
                <van-slider v-model="beauty.whiten" :max="100" bar-height="0.16rem"/>
                <span class="beauty__value">{{ beauty.whiten }}</span>
              </div>
              <div class="beauty__row">
                <span class="beauty__label">红润</span>
                <van-slider v-model="beauty.rosy" :max="100" bar-height="0.16rem"/>
                <span class="beauty__value">{{ beauty.rosy }}</span>
              </div>
            </div>

            <div class="beauty__group">
              <span class="beauty__group-title">美形</span>
              <div class="beauty__row">
                <span class="beauty__label">大眼</span>
                <van-slider v-model="beauty.bigEye" :max="100" bar-height="0.16rem"/>
                <span class="beauty__value">{{ beauty.bigEye }}</span>
              </div>
              <div class="beauty__row">
                <span class="beauty__label">瘦脸</span>
                <van-slider v-model="beauty.thinFace" :max="100" bar-height="0.16rem"/>
                <span class="beauty__value">{{ beauty.thinFace }}</span>
              </div>
            </div>

            <div class="beauty__group">
              <span class="beauty__group-title">滤镜</span>
              <div class="beauty__chips">
                <span v-for="f in BEAUTY_FILTERS"
                      :key="f.value"
                      class="beauty__filter"
                      :class="{'is-active': beauty.filter === f.value}"
                      @click="beauty.filter = f.value">
                  {{ f.label }}
                </span>
              </div>
            </div>

            <div class="beauty__group">
              <span class="beauty__group-title">背景</span>
              <div class="beauty__chips">
                <span class="beauty__filter"
                      :class="{'is-active': bgKey === 'none'}"
                      @click="setBackground('none')">原画</span>
                <span class="beauty__filter"
                      :class="{'is-active': bgKey === 'blur'}"
                      @click="setBackground('blur')">虚化</span>
                <span v-for="bg in BACKGROUND_PRESETS"
                      :key="bg.value"
                      class="beauty__filter"
                      :class="{'is-active': bgKey === bg.value}"
                      @click="setBackground(bg.value)">
                  {{ bg.label }}
                </span>
              </div>
            </div>

            <div class="beauty__group">
              <span class="beauty__group-title">贴纸</span>
              <div class="beauty__chips">
                <span class="beauty__filter"
                      :class="{'is-active': beauty.sticker === 'none'}"
                      @click="beauty.sticker = 'none'">🚫 无</span>
                <span v-for="s in stickerTemplates"
                      :key="s.code"
                      class="beauty__filter"
                      :class="{'is-active': beauty.sticker === s.code}"
                      @click="beauty.sticker = s.code">
                  {{ s.emoji || '✨' }} {{ s.name }}
                </span>
              </div>
            </div>

            <div class="beauty__group">
              <span class="beauty__group-title">特效</span>
              <div v-if="effectTemplates.length" class="beauty__chips">
                <span v-for="e in effectTemplates"
                      :key="e.code"
                      class="beauty__filter beauty__filter--effect"
                      @click="fireEffect(e.code)">
                  {{ e.emoji || '✨' }} {{ e.name }}
                </span>
              </div>
              <span v-else class="beauty__hint">特效模板加载中…</span>
              <span class="beauty__hint">开播中点预览画面，会在点击位置爆一下</span>
            </div>

            <div class="beauty__tip">开播中调参实时生效，不用重推流</div>
          </div>
        </div>
        <div v-if="sourceMode === 'server'" class="live-form__protocol">
          <span class="live-form__protocol-item" :class="{'is-active': protocol === 'webrtc'}"
                @click="protocol = 'webrtc'">WebRTC</span>
          <span class="live-form__protocol-item" :class="{'is-active': protocol === 'hls'}"
                @click="protocol = 'hls'">HLS</span>
          <span class="live-form__protocol-item" :class="{'is-active': protocol === 'rtmp'}"
                @click="protocol = 'rtmp'">RTMP</span>
        </div>
        <div v-if="sourceMode === 'server'" class="live-form__tip">
          <template v-if="protocol === 'webrtc'">
            WebRTC：延迟 1 秒内，但服务端 ffmpeg 推不出音频，只有画面。
          </template>
          <template v-else-if="protocol === 'hls'">
            HLS：画面 + AAC 声音，延迟约 4–10 秒，兼容性最好。
          </template>
          <template v-else>
            RTMP：开一个收流端口，可用 OBS / 其他推流工具推；不选文件就是只等外部推流。
          </template>
        </div>
        <div v-if="serverTask?.rtmpUrl" class="live-form__rtmp">
          <span class="live-form__rtmp-label">{{ serverTask.status === 'WAITING' ? '等外部推流' : '推流地址' }}</span>
          <code class="live-form__rtmp-url">{{ serverTask.rtmpUrl }}</code>
          <span class="live-form__rtmp-copy" @click="copyRtmp(serverTask.rtmpUrl)">复制</span>
        </div>

        <van-field v-model="publishForm.room" label="房间号" placeholder="如 live_1001" :readonly="publishing"/>
        <van-field v-model="publishForm.name" label="昵称" placeholder="主播昵称" :readonly="publishing"/>
        <div class="live-form__tip">
          房间号被占用时会提示，同一个人重复进入会沿用原房间。
        </div>
        <van-button v-if="!publishing" type="primary" block round :loading="starting" @click="startPublish">
          {{ startButtonText }}
        </van-button>
        <van-button v-if="starting && sourceMode === 'server'" block round plain class="live-form__cancel"
                    @click="cancelStart">取消开播</van-button>
        <van-button v-else-if="publishing" type="danger" block round @click="stopPublish">下播</van-button>
      </div>
    </template>

    <!-- 禁言时长 -->
    <van-popup v-if="showMute" v-model:show="showMute" position="bottom" round :style="{background: 'transparent'}">
      <div class="console-sheet">
        <div class="console-sheet__title">禁言 {{ muteTarget?.name || "该观众" }}</div>
        <div class="console-sheet__grid">
          <span class="console-sheet__item" @click="doMute(1)">1 分钟</span>
          <span class="console-sheet__item" @click="doMute(10)">10 分钟</span>
          <span class="console-sheet__item" @click="doMute(60)">1 小时</span>
          <span class="console-sheet__item console-sheet__item--danger" @click="doMute(0)">本场永久</span>
        </div>
        <div class="console-sheet__cancel" @click="showMute = false">取消</div>
      </div>
    </van-popup>

    <!-- 公告编辑 -->
    <van-popup v-if="showNotice" v-model:show="showNotice" position="bottom" round :style="{background: 'transparent'}">
      <div class="console-sheet">
        <div class="console-sheet__title">直播间公告</div>
        <textarea
            v-model="noticeDraft"
            class="console-sheet__textarea"
            maxlength="200"
            rows="3"
            placeholder="例如：今晚 20:00 抽礼物，评论区扣 1 参与"
        />
        <div class="console-sheet__count">{{ noticeDraft.length }}/200</div>
        <div class="console-sheet__ops">
          <span class="console-sheet__cancel" @click="saveNotice(true)">清空</span>
          <span class="console-sheet__save" @click="saveNotice(false)">发布</span>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, reactive, ref, watch} from "vue";
import {useRoute} from "vue-router";
import {showToast} from "vant";
import {useProfileStore} from "@/stores/member_store";
import {
  fetchLiveStatus,
  fetchLiveRooms,
  fetchPublishUrl,
  startServerPublish,
  stopLive,
  uploadLiveVideo,
  enterLiveRoom,
  fetchLiveMembers,
  fetchLiveMessages,
  fetchLiveNotice,
  muteLiveMember,
  unmuteLiveMember,
  kickLiveMember,
  setLiveNotice,
  clearLiveMessages,
  fetchDefaultBeauty,
  fetchEffectTemplates,
} from "@/utils/live_api";
import {publishWhip, type PublishHandle} from "@/utils/live_rtc";
import {
  BACKGROUND_PRESETS,
  BEAUTY_FILTERS,
  DEFAULT_BEAUTY,
  beautySupported,
  startBeauty,
  type BeautyOptions,
  type BeautyPipeline,
} from "@/utils/live_beauty";
import {
  DEFAULT_EFFECT_TEMPLATES,
  DEFAULT_STICKER_TEMPLATES,
  normalizeParticleConfig,
  normalizeStickerConfig,
  type EffectKind,
  type EffectTemplate,
  type StickerTemplate,
} from "@/utils/live_effects";
import type {LiveChatMessage, LiveRoomMember, LiveRoomSummary} from "@/models/live";
import LiveRoom from "./live/LiveRoom.vue";
import {formatCount} from "./live/live_room_data";

const profileStore = useProfileStore();

type View = "list" | "play" | "publish";
const view = ref<View>("list");

const rooms = ref<LiveRoomSummary[]>([]);
const loading = ref(false);
const error = ref("");

const totalViewers = computed(() => rooms.value.reduce((sum, r) => sum + (r.viewers || 0), 0));

/** 观众/主播身份：优先用登录会员ID，游客用本地固定ID，保证同一浏览器复用房间 */
const identity = computed(() => {
  const id = profileStore.memberInfo?.id;
  if (id) {
    return `u${id}`;
  }
  let guest = localStorage.getItem("liveGuestId");
  if (!guest) {
    guest = `g${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem("liveGuestId", guest);
  }
  return guest;
});
const nickname = computed(() => profileStore.getNickname || identity.value);

/* ---------------------------------------------------------------- 列表 */
let timer: number | undefined;

const COVER_BGS = [
  "linear-gradient(135deg,#7b5cff 0%,#e0479e 100%)",
  "linear-gradient(135deg,#ff9a6b 0%,#f2427e 100%)",
  "linear-gradient(135deg,#22c1c3 0%,#3a7bd5 100%)",
  "linear-gradient(135deg,#f7b733 0%,#fc4a1a 100%)",
  "linear-gradient(135deg,#8e54e9 0%,#4776e6 100%)",
  "linear-gradient(135deg,#ff6a88 0%,#ff99ac 100%)",
];

function coverBg(index: number) {
  return COVER_BGS[index % COVER_BGS.length];
}

async function loadRooms() {
  loading.value = true;
  try {
    rooms.value = await fetchLiveRooms();
    error.value = "";
  } catch (e: any) {
    error.value = e?.message || "直播服务暂时不可用";
  } finally {
    loading.value = false;
  }
}

function startPolling() {
  stopPolling();
  timer = window.setInterval(loadRooms, 5000);
}

function stopPolling() {
  if (timer) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

function formatStarted(value?: string) {
  if (!value) {
    return "";
  }
  const start = new Date(value).getTime();
  const diff = Date.now() - start;
  if (diff < 60_000) {
    return "刚刚开播";
  }
  if (diff < 3_600_000) {
    return `已播 ${Math.floor(diff / 60_000)} 分钟`;
  }
  return `已播 ${Math.floor(diff / 3_600_000)} 小时`;
}

/* ---------------------------------------------------------------- 观看 */
const playing = ref<LiveRoomSummary | null>(null);

function enterRoom(item: LiveRoomSummary) {
  playing.value = item;
  view.value = "play";
  stopPolling();
}

function closeRoom() {
  playing.value = null;
  backToList();
}

/* ---------------------------------------------------------------- 开播 */
const previewVideoRef = ref<HTMLVideoElement>();
const fileInputRef = ref<HTMLInputElement>();
/** 当前这次选文件是给「本机推流」还是「后台推流」用的 */
let pendingMode: "file" | "server" = "file";
const publishing = ref(false);
const starting = ref(false);
const publishHint = ref("");
const publishForm = reactive({room: "", name: ""});
let localStream: MediaStream | null = null;
let publishHandle: PublishHandle | null = null;

/* 美颜：推流前可调，推流中调参走 update，开关走 replaceTrack，都不用重连 */
const beauty = reactive<BeautyOptions>({...DEFAULT_BEAUTY});
const beautyReady = ref(beautySupported());
const beautyPolicyName = ref("");
let beautyPipeline: BeautyPipeline | null = null;

/* 特效 / 贴纸模板：管理端配置、端上渲染，接口拿不到就用内置的 */
const effectTemplates = ref<EffectTemplate[]>(DEFAULT_EFFECT_TEMPLATES);
const stickerTemplates = ref<StickerTemplate[]>(DEFAULT_STICKER_TEMPLATES);

async function applyEffectTemplates() {
  const data = await fetchEffectTemplates();
  if (data) {
    if (data.particles.length) {
      effectTemplates.value = data.particles
          .filter((t) => !!t.code)
          .map((t) => ({
            code: t.code,
            name: t.name || t.code,
            emoji: t.emoji || "✨",
            config: normalizeParticleConfig(t.config as any),
          }));
    }
    if (data.stickers.length) {
      stickerTemplates.value = data.stickers
          .filter((t) => !!t.code)
          .map((t) => ({
            code: t.code,
            name: t.name || t.code,
            emoji: t.emoji || "✨",
            config: normalizeStickerConfig(t.config as any),
          }));
    } else {
      // 运营把贴纸全下掉了，保留端上内置的四款，不至于开播没得选
      stickerTemplates.value = DEFAULT_STICKER_TEMPLATES;
    }
    if (beauty.sticker !== "none" && !stickerTemplates.value.some((s) => s.code === beauty.sticker)) {
      beauty.sticker = "none";
    }
  }
  beautyPipeline?.setTemplates(effectTemplates.value, stickerTemplates.value);
}

/**
 * 拉管理端下发的默认档位。失败就沿用端上内置默认值，不打断开播。
 * 只覆盖运营可配的字段，enabled 仍以用户自己的开关为准。
 */
async function applyBeautyPolicy() {
  const policy = await fetchDefaultBeauty();
  if (!policy) {
    return;
  }
  const toNum = (value: any, fallback: number) =>
      typeof value === "number" && value >= 0 && value <= 100 ? value : fallback;
  beauty.smooth = toNum(policy.smooth, beauty.smooth);
  beauty.whiten = toNum(policy.whiten, beauty.whiten);
  beauty.rosy = toNum(policy.rosy, beauty.rosy);
  beauty.bigEye = toNum(policy.bigEye, beauty.bigEye);
  beauty.thinFace = toNum(policy.thinFace, beauty.thinFace);
  if (policy.filter && BEAUTY_FILTERS.some((f) => f.value === policy.filter)) {
    beauty.filter = policy.filter as BeautyOptions["filter"];
  }
  if (policy.background === "none" || policy.background === "blur" || policy.background === "image") {
    beauty.background = policy.background;
  }
  if (policy.backgroundPreset && BACKGROUND_PRESETS.some((p) => p.value === policy.backgroundPreset)) {
    beauty.backgroundPreset = policy.backgroundPreset as BeautyOptions["backgroundPreset"];
  }
  if (policy.sticker && stickerTemplates.value.some((s) => s.code === policy.sticker)) {
    beauty.sticker = policy.sticker as BeautyOptions["sticker"];
  }
  beautyPolicyName.value = policy.name || "";
}

/** 采集到的原始流 → 实际推出去的流（美颜开启时套一层 WebGL 画布） */
async function buildPublishStream(raw: MediaStream): Promise<MediaStream> {
  stopBeauty();
  if (!beauty.enabled || !beautyReady.value) {
    return raw;
  }
  try {
    beautyPipeline = await startBeauty(raw, beauty);
    beautyPipeline.setTemplates(effectTemplates.value, stickerTemplates.value);
    return beautyPipeline.stream;
  } catch (e: any) {
    beautyReady.value = false;
    showToast(e?.message || "美颜开启失败，已按原画质推流");
    return raw;
  }
}

function stopBeauty() {
  beautyPipeline?.stop();
  beautyPipeline = null;
}

/** 推流中切美颜开关：换一条轨道接上，不重新握手 */
async function syncBeautyTrack() {
  if (!publishing.value || sourceMode.value === "server" || !localStream) {
    return;
  }
  const sender = publishHandle?.pc.getSenders().find((s) => s.track?.kind === "video");
  if (!sender) {
    return;
  }
  if (!beauty.enabled) {
    stopBeauty();
    const rawTrack = localStream.getVideoTracks()[0];
    if (rawTrack) {
      await sender.replaceTrack(rawTrack).catch(() => undefined);
    }
    if (previewVideoRef.value) {
      previewVideoRef.value.srcObject = localStream;
    }
    return;
  }
  if (!beautyPipeline && beautyReady.value) {
    try {
      beautyPipeline = await startBeauty(localStream, beauty);
      beautyPipeline.setTemplates(effectTemplates.value, stickerTemplates.value);
      const track = beautyPipeline.stream.getVideoTracks()[0];
      if (track) {
        await sender.replaceTrack(track);
      }
      if (previewVideoRef.value) {
        previewVideoRef.value.srcObject = beautyPipeline.stream;
      }
    } catch (e: any) {
      beautyReady.value = false;
      showToast(e?.message || "美颜开启失败");
      return;
    }
  }
  beautyPipeline?.update(beauty);
}

/** 背景选择：无 / 虚化 / 四种内置背景，UI 上是一组单选项 */
const bgKey = computed(() =>
    beauty.background === "none" ? "none" : beauty.background === "blur" ? "blur" : beauty.backgroundPreset,
);

function setBackground(key: string) {
  if (key === "none") {
    beauty.background = "none";
  } else if (key === "blur") {
    beauty.background = "blur";
  } else {
    beauty.background = "image";
    beauty.backgroundPreset = key as typeof beauty.backgroundPreset;
  }
}

watch(
    () => [
      beauty.enabled,
      beauty.smooth,
      beauty.whiten,
      beauty.rosy,
      beauty.bigEye,
      beauty.thinFace,
      beauty.filter,
      beauty.background,
      beauty.backgroundPreset,
      beauty.sticker,
    ],
    () => {
      void syncBeautyTrack();
    },
);

/** 触发模板特效：推流中直接走管线，未开播时给个提示 */
function fireEffect(id: EffectKind, origin?: {x: number; y: number}) {
  if (!beautyPipeline) {
    showToast(beauty.enabled ? "开播后才能放特效" : "先打开美颜特效");
    return;
  }
  beautyPipeline.triggerEffect(id, origin);
}

/** 预览区点击：在点击位置炸一下 */
function onStageClick(event: MouseEvent) {
  if (!beautyPipeline) {
    return;
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  fireEffect("boom", {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  });
}

/** 推流源：摄像头 / 上传视频本机推流 / 上传视频后台推流（服务端起 ffmpeg） */
const sourceMode = ref<"camera" | "file" | "server">("camera");
const videoFileName = ref("");
let videoObjectUrl = "";
/** 后台推流时保留原始 File，点了开始才上传 */
let pickedFile: File | null = null;
/** 后台推流任务信息（房间 / 已推时长 / RTMP 地址 / 状态） */
const serverTask = ref<{ room: string; seconds: number; rtmpUrl?: string; status?: string } | null>(null);
let serverTimer: number | undefined;
/** 后台推流用的协议：webrtc 低延迟无声音 / hls 有声音 / rtmp 等外部推流 */
const protocol = ref<"webrtc" | "hls" | "rtmp">("hls");

const startButtonText = computed(() => {
  if (sourceMode.value !== "server") {
    return "开始推流";
  }
  if (protocol.value === "rtmp" && !pickedFile) {
    return "开启 RTMP 收流";
  }
  return protocol.value === "rtmp" ? "上传并开播（RTMP）" : "上传并开播";
});

function openPublish() {
  view.value = "publish";
  stopPolling();
  publishForm.room = publishForm.room || `live_${identity.value}`;
  publishForm.name = publishForm.name || nickname.value;
}

/** 选视频文件，选中后直接在同一块预览区播放；后台推流时只做预览，上传由服务端处理 */
function pickFile(mode: "file" | "server") {
  if (publishing.value) {
    return;
  }
  pendingMode = mode;
  const input = fileInputRef.value;
  if (!input) {
    return;
  }
  input.value = "";
  input.click();
}

/** 选完文件：本地预览 + 记住 File，后台推流时点「上传并开播」才真正上传 */
async function onFileChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) {
    return;
  }
  if (file.size > 500 * 1024 * 1024) {
    showToast("视频不要超过 500MB");
    return;
  }
  releaseVideoFile();
  videoObjectUrl = URL.createObjectURL(file);
  videoFileName.value = file.name;
  pickedFile = file;
  // 已经切到后台推流时，选文件不应该把模式拽回本机推流
  sourceMode.value = pendingMode === "server" || sourceMode.value === "server" ? "server" : "file";

  const video = previewVideoRef.value;
  if (!video) {
    return;
  }
  video.srcObject = null;
  video.muted = false;
  video.src = videoObjectUrl;
  publishHint.value = "正在加载视频…";
  try {
    // 用户刚选完文件，通常允许播放；被拦截时留到点「开始推流」再播
    await video.play();
    publishHint.value = "";
  } catch {
    publishHint.value = "点「开始推流」后开始播放";
  }
}

function switchSource(mode: "camera" | "file" | "server") {
  if (publishing.value || sourceMode.value === mode) {
    return;
  }
  if (mode === "file") {
    pickFile(mode);
    return;
  }
  if (mode === "server") {
    // 后台推流先只切模式：RTMP 可以完全不选文件，等外部 OBS 推
    sourceMode.value = "server";
    publishHint.value = "";
    return;
  }
  releaseVideoFile();
  sourceMode.value = mode;
  publishHint.value = "";
  const video = previewVideoRef.value;
  if (video) {
    video.srcObject = null;
    video.removeAttribute("src");
    video.load();
  }
}

/** 上传的视频循环播放，相当于无人直播；什么时候下播由主播决定 */
function releaseVideoFile() {
  if (videoObjectUrl) {
    URL.revokeObjectURL(videoObjectUrl);
    videoObjectUrl = "";
  }
  videoFileName.value = "";
  pickedFile = null;
}

/** 取推流用的 MediaStream：摄像头 or 视频文件的 captureStream */
async function acquireStream(): Promise<MediaStream> {
  if (sourceMode.value === "file") {
    const video = previewVideoRef.value;
    if (!video || !videoObjectUrl) {
      throw new Error("请先选择一个视频文件");
    }
    if (!("captureStream" in video)) {
      throw new Error("当前浏览器不支持视频文件推流，请用 Chrome/Edge，或改用摄像头");
    }
    // 声音来自 video 元素本身，静音状态下 captureStream 抓到的是静音轨
    video.muted = false;
    try {
      if (video.paused) {
        await video.play();
      }
    } catch {
      video.muted = true;
      await video.play().catch(() => undefined);
      showToast("浏览器拦截了视频声音，本次直播将没有声音");
    }
    const stream = (video as HTMLVideoElement & {
      captureStream: () => MediaStream
    }).captureStream();
    if (!stream.getVideoTracks().length) {
      throw new Error("视频还没解码出画面，稍等再点开始");
    }
    return stream;
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: {width: {ideal: 1280}, height: {ideal: 720}},
    audio: true,
  });
  if (previewVideoRef.value) {
    previewVideoRef.value.srcObject = stream;
  }
  return stream;
}

async function startPublish() {
  const room = publishForm.room.trim();
  if (!room) {
    showToast("请填写房间号");
    return;
  }
  if (sourceMode.value === "server") {
    await startServerPublishFlow(room);
    return;
  }
  starting.value = true;
  publishHint.value = sourceMode.value === "file" ? "正在准备视频…" : "正在申请摄像头…";
  try {
    localStream = await acquireStream();

    publishHint.value = "正在建立推流…";
    const publishStream = await buildPublishStream(localStream);
    if (sourceMode.value === "camera" && previewVideoRef.value) {
      // 预览也走处理后的流，主播看到的就是观众看到的
      previewVideoRef.value.srcObject = publishStream;
    }
    const token = await fetchPublishUrl({
      room,
      identity: identity.value,
      name: publishForm.name.trim() || undefined,
    });
    if (!token.publishUrl) {
      throw new Error("服务端未返回推流地址");
    }
    publishHandle = await publishWhip(token.publishUrl, publishStream);
    publishing.value = true;
    publishHint.value = "";
    void beginAdmin(room);
    showToast("已开播");
  } catch (e: any) {
    const msg = e?.name === "NotAllowedError"
        ? "没有摄像头/麦克风权限，请在浏览器地址栏允许"
        : (e?.message || "开播失败");
    publishHint.value = msg;
    showToast(msg);
    await releasePublish(true);
  } finally {
    starting.value = false;
  }
}

/** 后台推流：上传 → 服务端起 ffmpeg 推流（HLS/RTMP/WHIP）→ 轮询状态展示时长 */
async function startServerPublishFlow(room: string) {
  const onlyReceive = protocol.value === "rtmp" && !pickedFile;
  if (!pickedFile && !onlyReceive) {
    showToast("请先选择视频文件");
    return;
  }
  starting.value = true;
  publishHint.value = "正在上传视频…";
  try {
    let fileId: string | undefined;
    if (pickedFile) {
      const media = await uploadLiveVideo(pickedFile);
      fileId = media.fileId;
    }
    publishHint.value = onlyReceive ? "正在开启 RTMP 收流端…" : "正在启动服务端推流…";
    const task = await startServerPublish({
      room,
      identity: identity.value,
      name: publishForm.name.trim() || undefined,
      fileId,
      protocol: protocol.value,
      loop: true,
    });
    publishing.value = true;
    publishHint.value = task?.status === "WAITING" ? "等待外部推流（OBS 等）推上来…" : "";
    serverTask.value = {room, seconds: 0, rtmpUrl: task?.rtmpUrl || undefined, status: task?.status};
    watchServerTask(room);
    void beginAdmin(room);
    showToast(task?.status === "WAITING" ? "收流已就绪，等待推流" : "已开播（后台推流）");
  } catch (e: any) {
    publishHint.value = e?.message || "开播失败";
    showToast(publishHint.value);
  } finally {
    starting.value = false;
  }
}

/** 开播还没成功时可以随时取消：服务端会杀掉正在启动的 ffmpeg */
async function cancelStart() {
  const room = publishForm.room.trim();
  publishHint.value = "正在取消…";
  try {
    await stopLive(room);
    showToast("已取消开播");
  } catch (e: any) {
    // 开播请求本身会返回「开播已取消」，这里不重复提示
    console.warn("取消开播", e?.message);
  } finally {
    stopWatchServerTask();
    publishing.value = false;
    starting.value = false;
    publishHint.value = "";
    endAdmin();
  }
}

function copyRtmp(url?: string) {
  if (!url) {
    return;
  }
  navigator.clipboard?.writeText(url).then(
      () => showToast("推流地址已复制"),
      () => showToast(url),
  );
}

/** 每 5 秒刷一次房间状态，页面关掉也不影响服务端继续推 */
function watchServerTask(room: string) {
  // 只重置定时器，别清 serverTask：清掉会把刚拿到的 rtmpUrl 一起丢了
  if (serverTimer) {
    window.clearInterval(serverTimer);
    serverTimer = undefined;
  }
  serverTimer = window.setInterval(async () => {
    try {
      const status = await fetchLiveStatus(room);
      if (!serverTask.value) {
        serverTask.value = {room, seconds: 0};
      }
      serverTask.value.seconds += 5;
      if (status.rtmpUrl) {
        serverTask.value.rtmpUrl = status.rtmpUrl;
      }
      if (status.live) {
        serverTask.value.status = "RUNNING";
        publishHint.value = "";
      } else if (serverTask.value.status === "WAITING") {
        publishHint.value = "等待外部推流（OBS 等）推上来…";
      } else {
        publishHint.value = "画面中断，服务端正在重连或已停止";
      }
    } catch (e: any) {
      publishHint.value = "直播服务暂时不可用";
    }
  }, 5000);
}

function stopWatchServerTask() {
  if (serverTimer) {
    window.clearInterval(serverTimer);
    serverTimer = undefined;
  }
  serverTask.value = null;
}

async function stopPublish() {
  const room = publishForm.room.trim();
  endAdmin();
  if (sourceMode.value === "server") {
    stopWatchServerTask();
    try {
      await stopLive(room);
      showToast("已下播");
    } catch (e: any) {
      showToast(e?.message || "停播失败");
    }
    publishing.value = false;
    backToList();
    return;
  }
  await releasePublish(false);
  try {
    await stopLive(room);
    showToast("已下播");
  } catch (e: any) {
    showToast(e?.message || "停播失败");
  }
  backToList();
}

async function releasePublish(silent: boolean) {
  try {
    await publishHandle?.stop();
  } catch (e) {
    if (!silent) {
      console.warn("结束推流失败", e);
    }
  }
  publishHandle = null;
  stopBeauty();
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }
  if (sourceMode.value === "file") {
    previewVideoRef.value?.pause();
  }
  publishing.value = false;
}

/* ---------------------------------------------------------------- 开播页管理台 */
const adminRoom = ref("");
const adminMembers = ref<LiveRoomMember[]>([]);
const adminMessages = ref<LiveChatMessage[]>([]);
const noticeText = ref("");
const showMembers = ref(false);
const showNotice = ref(false);
const noticeDraft = ref("");
const showMute = ref(false);
const muteTarget = ref<{ memberId: string; name: string; mutedSeconds?: number } | null>(null);
let adminTimer: number | undefined;

const mutedCount = computed(() => adminMembers.value.filter((u) => !!u.mutedSeconds).length);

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

/** 开播成功后认领主播并开始轮询成员/公屏，让「推送页面」也能管理 */
async function beginAdmin(room: string) {
  adminRoom.value = room;
  try {
    await enterLiveRoom({
      room,
      memberId: identity.value,
      name: publishForm.name.trim() || undefined,
      host: true,
    });
  } catch (e: any) {
    showToast(e?.message || "认领主播身份失败，管理操作可能不可用");
  }
  await refreshAdmin();
  stopAdminTimer();
  adminTimer = window.setInterval(() => {
    void refreshAdmin();
  }, 5000);
}

function stopAdminTimer() {
  if (adminTimer) {
    window.clearInterval(adminTimer);
    adminTimer = undefined;
  }
}

function endAdmin() {
  stopAdminTimer();
  adminRoom.value = "";
  adminMembers.value = [];
  adminMessages.value = [];
  noticeText.value = "";
  showMembers.value = false;
  showMute.value = false;
  showNotice.value = false;
}

async function refreshAdmin() {
  const room = adminRoom.value;
  if (!room) {
    return;
  }
  try {
    const [members, messages, notice] = await Promise.all([
      fetchLiveMembers(room, identity.value),
      fetchLiveMessages(room, 0, 8),
      fetchLiveNotice(room),
    ]);
    adminMembers.value = members;
    adminMessages.value = messages
        .filter((m) => m.type === "chat")
        .slice(-6)
        .reverse();
    noticeText.value = notice?.content || "";
  } catch {
    // 轮询失败不打扰主播
  }
}

function toggleMembers() {
  showMembers.value = !showMembers.value;
  if (showMembers.value) {
    void refreshAdmin();
  }
}

function openMuteSheet(u: LiveRoomMember) {
  if (u.mutedSeconds) {
    void unmute(u);
    return;
  }
  muteTarget.value = {memberId: u.memberId, name: u.name || u.memberId};
  showMute.value = true;
}

/** 从公屏消息直接禁言：按 memberId 对回成员记录 */
function openMuteByMessage(m: LiveChatMessage) {
  const memberId = m.memberId || "";
  if (!memberId || memberId === identity.value) {
    showToast("这条消息没有可管理的发言人");
    return;
  }
  const u = adminMembers.value.find((x) => x.memberId === memberId);
  if (!u) {
    showToast("对方已离开直播间");
    return;
  }
  if (u.role === 1) {
    showToast("不能禁言主播");
    return;
  }
  if (u.banned) {
    showToast("该观众已被拉黑");
    return;
  }
  openMuteSheet(u);
}

async function doMute(minutes: number) {
  const target = muteTarget.value;
  if (!target) {
    return;
  }
  try {
    await muteLiveMember({
      room: adminRoom.value,
      operatorId: identity.value,
      targetId: target.memberId,
      targetName: target.name,
      minutes,
      reason: minutes === 0 ? "违反直播间规则" : undefined,
    });
    showMute.value = false;
    showToast(minutes === 0 ? `${target.name} 已被本场禁言` : `${target.name} 已被禁言 ${minutes} 分钟`);
    await refreshAdmin();
  } catch (e: any) {
    showToast(e?.message || "禁言失败");
  }
}

async function unmute(u: LiveRoomMember) {
  try {
    await unmuteLiveMember({room: adminRoom.value, operatorId: identity.value, targetId: u.memberId});
    showToast(`已解除 ${u.name || u.memberId} 的禁言`);
    await refreshAdmin();
  } catch (e: any) {
    showToast(e?.message || "解除禁言失败");
  }
}

async function kickMember(u: LiveRoomMember) {
  try {
    await kickLiveMember({room: adminRoom.value, operatorId: identity.value, targetId: u.memberId});
    showToast(`已将 ${u.name || u.memberId} 移出直播间`);
    await refreshAdmin();
  } catch (e: any) {
    showToast(e?.message || "踢出失败");
  }
}

async function clearChat() {
  try {
    const deleted = await clearLiveMessages(adminRoom.value);
    adminMessages.value = [];
    showToast(`已清屏，删除 ${deleted} 条消息`);
  } catch (e: any) {
    showToast(e?.message || "清屏失败");
  }
}

function openNoticeEditor() {
  noticeDraft.value = noticeText.value;
  showNotice.value = true;
}

async function saveNotice(clear: boolean) {
  const content = clear ? "" : noticeDraft.value.trim();
  if (!clear && !content) {
    showToast("公告内容不能为空");
    return;
  }
  try {
    const notice = await setLiveNotice({
      room: adminRoom.value,
      operatorId: identity.value,
      content,
    });
    noticeText.value = notice?.content || "";
    showNotice.value = false;
    showToast(clear ? "公告已清空" : "公告已发布");
  } catch (e: any) {
    showToast(e?.message || "发布公告失败");
  }
}

/* ---------------------------------------------------------------- 通用 */
function backToList() {
  void releasePublish(true);
  releaseVideoFile();
  endAdmin();
  sourceMode.value = "camera";
  view.value = "list";
  publishHint.value = "";
  void loadRooms();
  startPolling();
}

void loadRooms();
startPolling();
// 从「我的-我要直播」入口进入时带 ?publish=1，直接打开开播台，省去再点一次
const liveRoute = useRoute();
if (String(liveRoute.query.publish || '') === '1') {
  openPublish();
}
// 管理端配置的默认美颜档位与特效模板
void applyEffectTemplates().then(() => applyBeautyPolicy());

onBeforeUnmount(() => {
  stopPolling();
  stopWatchServerTask();
  stopAdminTimer();
  void releasePublish(true);
  releaseVideoFile();
});
</script>

<style lang="scss" scoped>
.live-page {
  padding: 0 0.5rem 1rem;

  &__hero {
    position: relative;
    overflow: hidden;
    padding: 0.75rem 0.8rem 0.7rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #722ed1 0%, #d63aa0 55%, #eb2f96 100%);
    color: #fff;

    &::after {
      content: "";
      position: absolute;
      right: -1.6rem;
      top: -1.8rem;
      width: 5rem;
      height: 5rem;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.12);
    }
  }

  &__hero-title {
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.3;
  }

  &__hero-sub {
    margin-top: 0.15rem;
    font-size: 0.62rem;
    opacity: 0.85;
  }

  &__hero-btn {
    position: absolute;
    right: 0.7rem;
    top: 0.72rem;
    z-index: 1;
    display: inline-block;
    padding: 0.28rem 0.7rem;
    border-radius: 1rem;
    background: rgba(255, 255, 255, 0.22);
    font-size: 0.7rem;
    font-weight: 600;
    backdrop-filter: blur(4px);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
    margin-top: 0.6rem;
  }

  &__empty,
  &__tip,
  &__error {
    margin-top: 0.6rem;
    padding: 0.8rem 0.4rem;
    border-radius: 0.8rem;
    background: #fff;
  }

  &__empty-title {
    margin: 0;
    color: #323233;
    font-size: 0.85rem;
    font-weight: 600;
  }

  &__empty-desc {
    margin: 0.4rem 0 0;
    padding: 0 0.6rem;
    color: #969799;
    font-size: 0.68rem;
    line-height: 1.6;
  }

  &__tip {
    color: #969799;
    font-size: 0.72rem;
    text-align: center;
  }

  &__error {
    color: #ee0a24;
    font-size: 0.72rem;
    text-align: center;
  }
}

.hero-head {
  position: relative;
  z-index: 1;
}

.hero-stats {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-top: 0.65rem;
  padding-top: 0.55rem;
  border-top: 1px solid rgba(255, 255, 255, 0.18);

  &__line {
    width: 1px;
    height: 0.85rem;
    background: rgba(255, 255, 255, 0.2);
  }
}

.hero-stat {
  display: flex;
  flex-direction: column;
  gap: 0.02rem;

  strong {
    font-size: 0.85rem;
    font-weight: 700;
    line-height: 1.2;
  }

  span {
    font-size: 0.56rem;
    opacity: 0.8;
  }
}

.live-card {
  overflow: hidden;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.98);
  }

  &__cover {
    position: relative;
    height: 4.6rem;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  &__initial {
    color: rgba(255, 255, 255, 0.9);
    font-size: 1.9rem;
    font-weight: 800;
    text-shadow: 0 0.15rem 0.4rem rgba(0, 0, 0, 0.2);
  }

  &__badge {
    position: absolute;
    left: 0.35rem;
    top: 0.35rem;
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    padding: 0.05rem 0.32rem;
    border-radius: 0.5rem;
    background: rgba(0, 0, 0, 0.32);
    color: #fff;
    font-size: 0.56rem;
    font-weight: 600;

    i {
      width: 0.26rem;
      height: 0.26rem;
      border-radius: 50%;
      background: #ff3b6b;
      box-shadow: 0 0 0.2rem #ff3b6b;
      animation: card-live-pulse 1.6s ease-in-out infinite;
    }
  }

  &__proto {
    position: absolute;
    left: 0.35rem;
    top: 1.35rem;
    padding: 0.02rem 0.26rem;
    border-radius: 0.4rem;
    background: rgba(114, 46, 209, 0.85);
    color: #fff;
    font-size: 0.5rem;
    font-weight: 700;
  }

  &__viewers {
    position: absolute;
    right: 0.35rem;
    bottom: 0.3rem;
    display: inline-flex;
    align-items: center;
    gap: 0.12rem;
    padding: 0.02rem 0.28rem;
    border-radius: 0.5rem;
    background: rgba(0, 0, 0, 0.28);
    color: #fff;
    font-size: 0.54rem;
  }

  &__wave {
    position: absolute;
    right: 0.5rem;
    bottom: 0.32rem;
    display: none;
  }

  &__body {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.45rem 0.45rem;
  }

  &__ava {
    flex: 0 0 auto;
    width: 1.3rem;
    height: 1.3rem;
    border-radius: 50%;
    color: #fff;
    font-size: 0.6rem;
    font-weight: 700;
    line-height: 1.3rem;
    text-align: center;
  }

  &__text {
    min-width: 0;
  }

  &__title {
    overflow: hidden;
    color: #323233;
    font-size: 0.72rem;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__meta {
    margin-top: 0.05rem;
    color: #969799;
    font-size: 0.58rem;
  }
}

@keyframes card-live-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
}

/* 美颜面板：和表单卡片同一套语言，浅色底 + 主色描边 */
.beauty {
  margin: 0.2rem 0.55rem 0.1rem;
  padding: 0.45rem 0.6rem 0.5rem;
  border: 0.02rem solid #f0e6ff;
  border-radius: 0.6rem;
  background: linear-gradient(180deg, #fbf7ff 0%, #ffffff 100%);

  &__head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__title {
    flex: 0 0 auto;
    color: #323233;
    font-size: 0.72rem;
    font-weight: 600;
  }

  &__disabled {
    flex: 1;
    color: #c8a8ff;
    font-size: 0.58rem;
  }

  &__policy {
    flex: 0 0 auto;
    margin-left: 0.3rem;
    padding: 0.04rem 0.28rem;
    border-radius: 999px;
    background: #f3ecff;
    color: #7b5cff;
    font-size: 0.52rem;
  }

  &__head .van-switch {
    margin-left: auto;
  }

  &__body {
    margin-top: 0.35rem;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.14rem 0;

    .van-slider {
      flex: 1;
      min-width: 0;
    }
  }

  &__label {
    flex: 0 0 auto;
    width: 1.6rem;
    color: #646566;
    font-size: 0.62rem;
  }

  &__value {
    flex: 0 0 auto;
    width: 1.4rem;
    color: #7b5cff;
    font-size: 0.6rem;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  &__group {
    padding: 0.3rem 0 0.18rem;
    border-top: 0.02rem dashed #f2ecff;

    &:first-child {
      padding-top: 0;
      border-top: 0;
    }
  }

  &__group-title {
    display: block;
    margin-bottom: 0.16rem;
    color: #9a8cc4;
    font-size: 0.56rem;
    letter-spacing: 0.04rem;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  &__filter {
    flex: 0 0 auto;
    padding: 0.16rem 0.5rem;
    border: 0.02rem solid #eee3ff;
    border-radius: 999px;
    background: #fff;
    color: #646566;
    font-size: 0.6rem;

    &.is-active {
      border-color: transparent;
      background: linear-gradient(135deg, #7b5cff 0%, #e0479e 100%);
      color: #fff;
      font-weight: 600;
    }
  }

  &__filter--effect:not(.is-active) {
    border-color: #ffe1ef;
    background: linear-gradient(135deg, #fff6fb 0%, #ffffff 100%);
    color: #d64c95;
  }

  &__hint {
    display: block;
    margin-top: 0.2rem;
    color: #b6b7ba;
    font-size: 0.54rem;
  }

  &__tip {
    margin-top: 0.3rem;
    color: #b6b7ba;
    font-size: 0.56rem;
  }
}

.live-stage {
  position: relative;
  margin-top: 0.6rem;
  border-radius: 0.8rem;
  overflow: hidden;
  background: #000;
  aspect-ratio: 16 / 9;

  &__video {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #000;
  }

  &__hint {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 1rem;
    text-align: center;
    color: #fff;
    font-size: 0.74rem;
    background: rgba(0, 0, 0, 0.45);
  }

  &__bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0.5rem;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.6), transparent);
  }

  &__title {
    color: #fff;
    font-size: 0.74rem;
    max-width: 70%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__tag {
    padding: 0.03rem 0.3rem;
    border-radius: 0.4rem;
    background: #eb2f96;
    color: #fff;
    font-size: 0.6rem;

    &.is-off {
      background: #969799;
    }
  }
}

.live-form {
  margin-top: 0.6rem;
  /* 底部有全局迷你播放条 + 导航，留出空间避免开播按钮被压住 */
  margin-bottom: 5rem;
  padding: 0.3rem 0;
  background: #fff;
  border-radius: 0.8rem;

  &__source {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.45rem 0.8rem 0.2rem;
  }

  &__source-item {
    padding: 0.18rem 0.6rem;
    border-radius: 1rem;
    background: #f7f8fa;
    color: #646566;
    font-size: 0.7rem;

    &.is-active {
      background: linear-gradient(135deg, #722ed1 0%, #eb2f96 100%);
      color: #fff;
      font-weight: 600;
    }
  }

  &__file-input {
    display: none;
  }

  &__pick {
    padding: 0.16rem 0.55rem;
    border-radius: 1rem;
    border: 1px dashed #d3adf7;
    color: #722ed1;
    font-size: 0.66rem;
  }

  &__protocol {
    display: flex;
    gap: 0.35rem;
    margin: 0.15rem 0 0.35rem;
  }

  &__protocol-item {
    flex: 1;
    padding: 0.24rem 0;
    border-radius: 0.45rem;
    border: 1px solid #ebedf0;
    background: #fafbfc;
    color: #646566;
    font-size: 0.68rem;
    font-weight: 600;
    text-align: center;

    &.is-active {
      border-color: #722ed1;
      background: rgba(114, 46, 209, 0.08);
      color: #722ed1;
    }
  }

  &__rtmp {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin: 0.3rem 0;
    padding: 0.4rem 0.5rem;
    border-radius: 0.5rem;
    background: #f7f8fa;
    font-size: 0.62rem;
  }

  &__rtmp-label {
    flex-shrink: 0;
    color: #969799;
  }

  &__rtmp-url {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #323233;
    font-family: Menlo, Consolas, monospace;
  }

  &__rtmp-copy {
    flex-shrink: 0;
    padding: 0 0.3rem;
    color: #722ed1;
    font-weight: 600;
  }

  &__cancel {
    margin-top: 0.4rem;
    color: #969799;
  }

  &__file {
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: #969799;
    font-size: 0.64rem;
  }

  &__tip {
    padding: 0.3rem 0.8rem 0.5rem;
    color: #969799;
    font-size: 0.64rem;
    line-height: 1.5;
  }

  :deep(.van-button) {
    margin: 0.2rem 0.8rem 0.6rem;
    width: calc(100% - 1.6rem);
  }
}

/* ---------------------------------------------------------------- 开播页管理台 */
.live-console {
  margin: 0.6rem 0 0;
  padding: 0.7rem 0.75rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 0.15rem 0.6rem rgba(114, 46, 209, 0.08);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.55rem;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    font-size: 0.74rem;
    font-weight: 600;
    color: #1f1633;

    i {
      width: 0.42rem;
      height: 0.42rem;
      border-radius: 50%;
      background: #eb2f96;
      box-shadow: 0 0 0 0.16rem rgba(235, 47, 150, 0.16);
      animation: live-pulse 1.6s infinite;
    }
  }

  &__stat {
    font-size: 0.56rem;
    color: #969799;
  }

  &__notice {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.34rem 0.45rem;
    border-radius: 0.5rem;
    background: #fff8e6;
    border: 1px solid #ffe2a8;
    font-size: 0.6rem;
  }

  &__notice-tag {
    flex: none;
    padding: 0 0.24rem;
    border-radius: 0.22rem;
    background: linear-gradient(135deg, #ffd75e, #f0a500);
    color: #4a2a00;
    font-size: 0.48rem;
    line-height: 1.35;
    font-weight: 600;
  }

  &__notice-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: #8a6d2f;
  }

  &__notice-btn {
    flex: none;
    padding: 0.1rem 0.34rem;
    border-radius: 0.3rem;
    background: #fff;
    border: 1px solid #f0c46a;
    color: #b57700;
    font-size: 0.52rem;
  }

  &__ops {
    display: flex;
    gap: 0.35rem;
    margin-top: 0.5rem;
  }

  &__op {
    padding: 0.24rem 0.5rem;
    border-radius: 0.4rem;
    background: #f5f2fd;
    color: #6b4bbd;
    font-size: 0.58rem;

    &.on {
      background: linear-gradient(135deg, #8e54e9, #d63aa0);
      color: #fff;
    }

    &--danger {
      margin-left: auto;
      background: #fff1f2;
      color: #e5484d;
    }
  }

  &__members {
    margin-top: 0.5rem;
    border-radius: 0.5rem;
    background: #faf8ff;
    overflow: hidden;
  }

  &__chat {
    margin-top: 0.5rem;
    padding-top: 0.45rem;
    border-top: 1px dashed #eee;
  }

  &__chat-head {
    margin-bottom: 0.25rem;
    font-size: 0.56rem;
    color: #b0aec0;
  }

  &__empty {
    padding: 0.45rem 0;
    text-align: center;
    font-size: 0.58rem;
    color: #c8c6d4;
  }
}

.console-member {
  display: flex;
  align-items: center;
  gap: 0.34rem;
  padding: 0.3rem 0.42rem;
  border-bottom: 1px solid #f2eefb;

  &:last-child {
    border-bottom: none;
  }

  &__ava {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #8e54e9, #d63aa0);
    color: #fff;
    font-size: 0.55rem;
    line-height: 1.25rem;
    text-align: center;
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.62rem;
    color: #1f1633;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    em {
      margin-left: 0.22rem;
      padding: 0 0.18rem;
      border-radius: 0.2rem;
      background: linear-gradient(135deg, #ff9a3c, #ff4d6d);
      color: #fff;
      font-size: 0.44rem;
      font-style: normal;
    }
  }

  &__sub {
    margin-top: 0.04rem;
    font-size: 0.5rem;
    color: #a8a4b8;
  }

  &__btn {
    flex: none;
    padding: 0.1rem 0.34rem;
    border-radius: 0.4rem;
    background: #efe9fb;
    color: #6b4bbd;
    font-size: 0.52rem;
    line-height: 1.5;

    &--danger {
      background: #fff1f2;
      color: #e5484d;
    }
  }
}

.console-msg {
  display: flex;
  align-items: baseline;
  gap: 0.24rem;
  padding: 0.16rem 0;
  font-size: 0.58rem;

  &__name {
    flex: none;
    max-width: 30%;
    color: #8e54e9;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__text {
    flex: 1;
    min-width: 0;
    color: #4a4458;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__act {
    flex: none;
    padding: 0 0.24rem;
    border-radius: 0.3rem;
    background: #fff1f2;
    color: #e5484d;
    font-size: 0.48rem;
  }
}

.console-sheet {
  padding: 0.6rem 0.7rem calc(0.7rem + env(safe-area-inset-bottom));
  border-radius: 0.9rem 0.9rem 0 0;
  background: #fff;

  &__title {
    margin-bottom: 0.5rem;
    font-size: 0.72rem;
    font-weight: 600;
    color: #1f1633;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.35rem;
  }

  &__item {
    padding: 0.55rem 0;
    border-radius: 0.5rem;
    background: #f5f2fd;
    color: #6b4bbd;
    font-size: 0.64rem;
    text-align: center;

    &--danger {
      background: #fff1f2;
      color: #e5484d;
    }
  }

  &__textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.4rem 0.5rem;
    border: 1px solid #ece8f7;
    border-radius: 0.5rem;
    background: #faf8ff;
    color: #1f1633;
    font-size: 0.62rem;
    line-height: 1.5;
    resize: none;
    outline: none;
  }

  &__count {
    margin-top: 0.18rem;
    text-align: right;
    font-size: 0.5rem;
    color: #c0bdd0;
  }

  &__ops {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.45rem;
  }

  &__cancel,
  &__save {
    flex: 1;
    padding: 0.45rem 0;
    border-radius: 0.5rem;
    font-size: 0.64rem;
    text-align: center;
  }

  &__cancel {
    background: #f5f5f7;
    color: #6b6880;
  }

  &__save {
    background: linear-gradient(135deg, #8e54e9, #d63aa0);
    color: #fff;
    font-weight: 600;
  }
}

@keyframes live-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
</style>