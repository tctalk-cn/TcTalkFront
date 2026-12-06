<template>
  <div class="live-page">
    <div class="live-page__hero">
      <div class="live-page__hero-title">直播</div>
      <div class="live-page__hero-sub">主播实时开播内容</div>
      <div class="live-page__hero-actions">
        <span v-if="view === 'list'" class="live-page__hero-btn" @click="openPublish">我要开播</span>
        <span v-else class="live-page__hero-btn" @click="backToList">返回列表</span>
      </div>
    </div>

    <!-- 列表 -->
    <template v-if="view === 'list'">
      <div v-if="loading && !rooms.length" class="live-page__tip">正在加载直播列表…</div>

      <div v-else-if="rooms.length" class="live-page__grid">
        <div v-for="item in rooms" :key="item.room" class="live-room" @click="enterRoom(item)">
          <div class="live-room__cover">
            <span class="live-room__badge">直播中</span>
            <span class="live-room__viewers">{{ item.viewers ?? 0 }} 人在看</span>
            <div class="live-room__avatar">{{ (item.hostName || '主').slice(0, 1) }}</div>
          </div>
          <div class="live-room__title">{{ item.hostName || item.hostIdentity }}</div>
          <div class="live-room__meta">{{ formatStarted(item.startedAt) }}</div>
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

    <!-- 观看 -->
    <template v-else-if="view === 'play'">
      <div class="live-stage">
        <video ref="playVideoRef" class="live-stage__video" autoplay playsinline/>
        <div v-if="playHint" class="live-stage__hint">{{ playHint }}</div>
        <div class="live-stage__bar">
          <span class="live-stage__title">{{ playing?.hostName || playing?.room }}</span>
          <span class="live-stage__tag" :class="{'is-off': !playing?.live}">
            {{ playing?.live ? '直播中' : '已结束' }}
          </span>
        </div>
      </div>
    </template>

    <!-- 开播 -->
    <template v-else>
      <div class="live-stage">
        <video ref="previewVideoRef" class="live-stage__video" autoplay muted playsinline/>
        <div v-if="publishHint" class="live-stage__hint">{{ publishHint }}</div>
        <div class="live-stage__bar">
          <span class="live-stage__title">{{ publishing ? '推流中' : '未开播' }}</span>
          <span class="live-stage__tag" :class="{'is-off': !publishing}">
            {{ publishing ? 'LIVE' : '预览' }}
          </span>
        </div>
      </div>

      <div class="live-form">
        <van-field v-model="publishForm.room" label="房间号" placeholder="如 live_1001" :readonly="publishing"/>
        <van-field v-model="publishForm.name" label="昵称" placeholder="主播昵称" :readonly="publishing"/>
        <div class="live-form__tip">
          房间号被占用时会提示，同一个人重复进入会沿用原房间。
        </div>
        <van-button v-if="!publishing" type="primary" block round :loading="starting" @click="startPublish">
          开始推流
        </van-button>
        <van-button v-else type="danger" block round @click="stopPublish">下播</van-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, reactive, ref} from "vue";
import {showToast} from "vant";
import {useProfileStore} from "@/stores/member_store";
import {
  fetchLiveRooms,
  fetchLiveStatus,
  fetchPlayUrl,
  fetchPublishUrl,
  stopLive,
} from "@/utils/live_api";
import {playWhep, publishWhip, type PublishHandle} from "@/utils/live_rtc";
import type {LiveRoomSummary} from "@/models/live";

const profileStore = useProfileStore();

type View = "list" | "play" | "publish";
const view = ref<View>("list");

const rooms = ref<LiveRoomSummary[]>([]);
const loading = ref(false);
const error = ref("");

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
const playVideoRef = ref<HTMLVideoElement>();
const playing = ref<LiveRoomSummary | null>(null);
const playHint = ref("");
let playPc: RTCPeerConnection | null = null;
let playTimer: number | undefined;

async function enterRoom(item: LiveRoomSummary) {
    view.value = "play";
    playing.value = item;
    playHint.value = "正在连接直播…";
    stopPolling();

    try {
        const token = await fetchPlayUrl({room: item.room, identity: identity.value, name: nickname.value});
        const handle = await playWhep(token.playUrl, (stream) => {
            if (playVideoRef.value) {
                playVideoRef.value.srcObject = stream;
                playVideoRef.value.play().catch(() => undefined);
            }
            playHint.value = "";
        });
        playPc = handle.pc;
    } catch (e: any) {
        playHint.value = e?.message || "拉流失败";
        showToast(playHint.value);
    }

    // 主播下播后自动提示
    playTimer = window.setInterval(async () => {
        if (!playing.value) {
            return;
        }
        try {
            const status = await fetchLiveStatus(playing.value.room);
            if (!status.live) {
                playHint.value = "主播已经下播";
                window.clearInterval(playTimer);
            }
        } catch {
            // 轮询失败不打扰用户
        }
    }, 5000);
}

function leavePlay() {
    if (playTimer) {
        window.clearInterval(playTimer);
        playTimer = undefined;
    }
    playPc?.close();
    playPc = null;
    playing.value = null;
    playHint.value = "";
}

/* ---------------------------------------------------------------- 开播 */
const previewVideoRef = ref<HTMLVideoElement>();
const publishing = ref(false);
const starting = ref(false);
const publishHint = ref("");
const publishForm = reactive({room: "", name: ""});
let localStream: MediaStream | null = null;
let publishHandle: PublishHandle | null = null;

function openPublish() {
    view.value = "publish";
    stopPolling();
    publishForm.room = publishForm.room || `live_${identity.value}`;
    publishForm.name = publishForm.name || nickname.value;
}

async function startPublish() {
    const room = publishForm.room.trim();
    if (!room) {
        showToast("请填写房间号");
        return;
    }
    starting.value = true;
    publishHint.value = "正在申请摄像头…";
    try {
        localStream = await navigator.mediaDevices.getUserMedia({
            video: {width: {ideal: 1280}, height: {ideal: 720}},
            audio: true,
        });
        if (previewVideoRef.value) {
            previewVideoRef.value.srcObject = localStream;
        }

        publishHint.value = "正在建立推流…";
        const token = await fetchPublishUrl({
            room,
            identity: identity.value,
            name: publishForm.name.trim() || undefined,
        });
        if (!token.publishUrl) {
            throw new Error("服务端未返回推流地址");
        }
        publishHandle = await publishWhip(token.publishUrl, localStream);
        publishing.value = true;
        publishHint.value = "";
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

async function stopPublish() {
    const room = publishForm.room.trim();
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
    if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        localStream = null;
    }
    publishing.value = false;
}

/* ---------------------------------------------------------------- 通用 */
function backToList() {
    leavePlay();
    void releasePublish(true);
    view.value = "list";
    publishHint.value = "";
    void loadRooms();
    startPolling();
}

void loadRooms();
startPolling();

onBeforeUnmount(() => {
    stopPolling();
    leavePlay();
    void releasePublish(true);
});
</script>

<style lang="scss" scoped>
.live-page {
  padding: 0 0.5rem 1rem;

  &__hero {
    position: relative;
    padding: 0.7rem 0.8rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #722ed1 0%, #eb2f96 100%);
    color: #fff;
  }

  &__hero-title {
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.3;
  }

  &__hero-sub {
    margin-top: 0.15rem;
    font-size: 0.68rem;
    opacity: 0.9;
  }

  &__hero-actions {
    position: absolute;
    right: 0.6rem;
    top: 50%;
    transform: translateY(-50%);
  }

  &__hero-btn {
    display: inline-block;
    padding: 0.28rem 0.7rem;
    border-radius: 1rem;
    background: rgba(255, 255, 255, 0.22);
    font-size: 0.72rem;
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
    background: #fff;
    border-radius: 0.8rem;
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

.live-room {
  overflow: hidden;
  background: #fff;
  border-radius: 0.7rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);

  &__cover {
    position: relative;
    height: 4.6rem;
    background: linear-gradient(135deg, #f9f0ff 0%, #fff0f6 100%);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #722ed1 0%, #eb2f96 100%);
    color: #fff;
    font-size: 0.9rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__badge {
    position: absolute;
    left: 0.35rem;
    top: 0.35rem;
    padding: 0.05rem 0.3rem;
    border-radius: 0.5rem;
    background: #eb2f96;
    color: #fff;
    font-size: 0.6rem;
    font-weight: 600;
  }

  &__viewers {
    position: absolute;
    right: 0.35rem;
    bottom: 0.3rem;
    color: #722ed1;
    font-size: 0.6rem;
  }

  &__title {
    padding: 0.35rem 0.45rem 0;
    color: #323233;
    font-size: 0.76rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    padding: 0.1rem 0.45rem 0.4rem;
    color: #969799;
    font-size: 0.62rem;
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
  padding: 0.3rem 0;
  background: #fff;
  border-radius: 0.8rem;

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
</style>