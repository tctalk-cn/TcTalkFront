<template>
  <!-- 全局迷你播放条：常驻在底部导航之上，切页不中断 -->
  <div v-if="player.hasTrack && !player.expanded" class="mini-player"
       :class="{ 'no-tabbar': hideTabBar }" @click="player.toggleExpanded(true)">
    <div class="mini-progress" :style="{ width: player.progress + '%' }"/>
    <img class="mini-cover" :src="player.track?.cover" :alt="player.track?.title"/>
    <div class="mini-info">
      <div class="mini-title">{{ player.track?.title }}</div>
      <div class="mini-sub">{{ player.loading ? '加载中…' : (player.track?.creator || '正在播放') }}</div>
    </div>
    <button class="mini-control" type="button" :aria-label="player.playing ? '暂停' : '播放'"
            @click.stop="player.toggle()">
      <van-icon :name="player.playing ? 'pause-circle' : 'play-circle'" size="1.9rem" color="#ff7a1a"/>
    </button>
  </div>

  <!-- 全屏播放页 -->
  <van-popup :show="player.expanded" @update:show="player.toggleExpanded($event)" position="bottom"
             :style="{ height: '100%' }" class="audio-player-popup">
    <div class="audio-player" :class="{ 'demo-mode': player.demo }">
      <div class="player-backdrop" :style="{ backgroundImage: `url(${player.track?.cover || ''})` }"/>
      <div class="player-header">
        <van-icon name="arrow-down" size="1.4rem" @click="player.toggleExpanded(false)"/>
        <span>正在播放</span>
        <van-icon name="ellipsis" size="1.4rem" @click="showMore = true"/>
      </div>

      <div class="player-cover-wrap">
        <img class="player-cover" :class="{ rotating: player.playing }"
             :src="player.track?.cover" :alt="player.track?.title"/>
      </div>

      <div class="player-meta">
        <h2>{{ player.track?.title }}</h2>
        <p>{{ player.track?.creator || ' TcTalk 听书' }}</p>
      </div>

      <div class="player-progress">
        <van-slider v-model="progressValue" :min="0" :max="100" :show-tooltip="false"
                    active-color="#ff7a1a" inactive-color="rgba(255,255,255,.3)"
                    @change="onSeek"/>
        <div class="time-row">
          <span>{{ formatTime(player.currentTime) }}</span>
          <span>{{ formatTime(player.duration) }}</span>
        </div>
      </div>

      <div class="player-controls">
        <van-icon name="backward" size="2rem" @click="skipPrev()"/>
        <div class="play-main" @click="player.toggle()">
          <van-icon :name="player.playing ? 'pause-circle' : 'play-circle'" size="4.2rem" color="#fff"/>
        </div>
        <van-icon name="forward" size="2rem" @click="skipNext()"/>
      </div>

      <div class="player-extra">
        <button class="speed-btn" @click="cycleSpeed">{{ player.speed }}x</button>
        <div class="volume-wrap">
          <van-icon name="volume-o" size="1.1rem"/>
          <van-slider v-model="volumeValue" :min="0" :max="1" :step="0.05" :show-tooltip="false"
                      active-color="#fff" inactive-color="rgba(255,255,255,.3)" @change="onVolume"/>
        </div>
        <button class="speed-btn" @click="player.toggleExpanded(false)">返回首页</button>
      </div>

      <p v-if="player.demo" class="demo-tip">演示模式：后端音频服务未连接，界面进度模拟播放</p>
      <p v-if="player.error" class="demo-tip">{{ player.error }}</p>
    </div>

    <van-action-sheet v-model:show="showMore" :actions="moreActions" @select="onMoreSelect" cancel-text="取消"/>
  </van-popup>

  <audio ref="audioRef" preload="none" @timeupdate="onTimeUpdate" @loadedmetadata="onMeta"
         @ended="onEnded" @play="onPlay" @pause="player.setPlaying(false)"/>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import Hls from "hls.js";
import {useRoute} from "vue-router";
import {useAudioPlayerStore, type AudioTrack} from "@/stores/audio_player_store.ts";
import {NativeAudio, isNativeShell} from "@/plugins/native_audio";

const player = useAudioPlayerStore();
const route = useRoute();
const hideTabBar = computed(() => route.matched.some(record => record.meta.showTabBar === false));
const audioRef = ref<HTMLAudioElement | null>(null);
const showMore = ref(false);
const moreActions = [
  {name: '加入播放列表'},
  {name: '定时关闭'},
  {name: '查看专辑详情'},
];
let hls: Hls | null = null;
let demoTimer: number | undefined;
let lastProgressReportAt = 0;
let playReported = false;
let restoreSeekPending = false;
const reportedMilestones = new Set<number>();

const progressValue = computed({
  get: () => Math.round(player.progress),
  set: (v: number) => player.setTime((v / 100) * player.duration),
});
const volumeValue = computed({
  get: () => player.volume,
  set: (v: number) => { player.volume = v; },
});

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const stopDemo = () => {
  if (demoTimer) window.clearInterval(demoTimer);
  demoTimer = undefined;
};
const startDemo = () => {
  stopDemo();
  demoTimer = window.setInterval(() => {
    if (!player.playing || !player.demo) return;
    if (player.currentTime >= player.duration) {
      player.next();
      return;
    }
    player.setTime(player.currentTime + 1);
  }, 1000);
};

const destroyHls = () => {
  hls?.destroy();
  hls = null;
};

const doPlay = () => {
  const audio = audioRef.value;
  if (!audio) return;
  audio.volume = player.volume;
  audio.playbackRate = player.speed;
  audio.play().catch(() => {
    if (import.meta.env.DEV) {
      // 无真实音频源时进入演示模式
      player.demo = true;
      player.duration = player.duration || 900;
      startDemo();
    }
  });
};

const setupSource = async (src: string) => {
  const audio = audioRef.value;
  if (!audio) return;
  destroyHls();
  stopDemo();
  if (!src) {
    player.demo = true;
    player.duration = player.duration || 900;
    if (player.playing) startDemo();
    return;
  }
  if (src.includes('.m3u8') && Hls.isSupported()) {
    hls = new Hls({enableWorker: true, lowLatencyMode: false});
    hls.attachMedia(audio);
    hls.on(Hls.Events.MANIFEST_PARSED, () => { if (player.playing) doPlay(); });
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR && import.meta.env.DEV) {
        player.demo = true;
        startDemo();
      }
    });
    hls.loadSource(src);
  } else {
    audio.src = src;
    audio.load();
    if (player.playing) doPlay();
  }
};

// ---------------------------------------------------------------------------
// 原生壳播放内核：App 内由 ExoPlayer 播放，后台播放 / 锁屏 / 耳机线控由系统接管
// ---------------------------------------------------------------------------
let nativeBound = false;

const playNative = (track: AudioTrack, positionSec = 0) => {
  void NativeAudio.play({
    src: track.src || '',
    title: track.title,
    artist: track.creator,
    artwork: track.cover,
    positionMs: Math.round(positionSec * 1000),
    autoPlay: true,
  }).catch((e: unknown) => {
    player.error = `原生播放失败：${String(e)}`;
  });
};

const reportNativeProgress = () => {
  if (player.duration <= 0) return;
  const ratio = player.currentTime / player.duration;
  for (const milestone of [0.25, 0.5, 0.8]) {
    if (ratio >= milestone && !reportedMilestones.has(milestone)) {
      reportedMilestones.add(milestone);
      void player.reportBehavior('MEMBER_PLAY_PROGRESS_EVENT');
    }
  }
  const now = Date.now();
  if (now - lastProgressReportAt >= 30000) {
    lastProgressReportAt = now;
    void player.reportBehavior('MEMBER_PLAY_PROGRESS_EVENT');
  }
};

const bindNative = async () => {
  if (nativeBound) return;
  nativeBound = true;
  player.setNative(true);

  await NativeAudio.addListener('progress', (s) => {
    player.setTime(s.positionMs / 1000);
    player.setDuration(s.durationMs / 1000);
    player.loading = !!s.buffering;
    reportNativeProgress();
  });

  await NativeAudio.addListener('stateChange', (s) => {
    player.setPlaying(!!s.playing);
    if (s.playing && !playReported) {
      playReported = true;
      void player.reportBehavior('MEMBER_PLAY_EVENT');
    }
    // 播放到结尾：切下一集
    if (!s.playing && s.durationMs > 0 && s.positionMs >= s.durationMs - 500) {
      void player.reportBehavior('MEMBER_PLAY_COMPLETE_EVENT');
      player.next();
    }
  });

  // 锁屏 / 通知栏 / 耳机线控触发的指令回传
  await NativeAudio.addListener('remoteCommand', (e) => {
    if (e.action === 'play') player.playing = true;
    if (e.action === 'pause') player.playing = false;
    if (e.action === 'next') skipNext();
    if (e.action === 'prev') skipPrev();
  });

  // 恢复上次收听内容与进度
  const track = player.track;
  if (track?.src) {
    playNative(track, player.currentTime);
  }
};

watch(() => player.track, (track) => {
  lastProgressReportAt = 0;
  playReported = false;
  reportedMilestones.clear();
  if (!track) {
    destroyHls();
    stopDemo();
    if (player.native) {
      void NativeAudio.stop();
    } else if (audioRef.value) {
      audioRef.value.removeAttribute('src');
    }
    return;
  }
  if (player.native) {
    // 原生壳：直接交给原生播放器，HLS 切片由 ExoPlayer 解析
    if (track.src) playNative(track, 0);
    return;
  }
  setupSource(track.src || '');
});

watch(() => player.playing, (playing) => {
  if (player.native) {
    void (playing ? NativeAudio.resume() : NativeAudio.pause());
    return;
  }
  const audio = audioRef.value;
  if (player.demo) {
    playing ? startDemo() : stopDemo();
    return;
  }
  // 刷新后恢复上次播放内容：此时 <audio> 还没有源，先挂载再播放
  if (audio && !audio.src && player.track) {
    setupSource(player.track.src || '');
    return;
  }
  if (!audio || !audio.src) return;
  playing ? doPlay() : audio.pause();
});

watch(() => player.seekRequest, (value) => {
  if (value < 0) return;
  if (player.native) {
    void NativeAudio.seek({positionMs: Math.round(value * 1000)});
    player.seekRequest = -1;
    return;
  }
  if (!audioRef.value || !audioRef.value.src) return;
  audioRef.value.currentTime = value;
  player.seekRequest = -1;
});

watch(() => player.volume, (v) => {
  if (player.native) {
    void NativeAudio.setVolume({volume: v});
    return;
  }
  if (audioRef.value) audioRef.value.volume = v;
});
watch(() => player.speed, (v) => {
  if (player.native) {
    void NativeAudio.setRate({rate: v});
    return;
  }
  if (audioRef.value) audioRef.value.playbackRate = v;
});

// 首屏挂载：如果 store 里已有上次播放的内容（持久化恢复），把音频源接上但不自动播放
onMounted(() => {
  if (isNativeShell()) {
    void bindNative();
    return;
  }
  const track = player.track;
  if (!track?.src) return;
  restoreSeekPending = player.currentTime > 0;
  setupSource(track.src);
});

const onPlay = () => {
  player.setPlaying(true);
  if (!playReported) {
    playReported = true;
    void player.reportBehavior('MEMBER_PLAY_EVENT');
  }
};
const onTimeUpdate = () => {
  if (!audioRef.value) return;
  player.setTime(audioRef.value.currentTime);
  if (player.demo || player.duration <= 0) return;
  const ratio = player.currentTime / player.duration;
  for (const milestone of [0.25, 0.5, 0.8]) {
    if (ratio >= milestone && !reportedMilestones.has(milestone)) {
      reportedMilestones.add(milestone);
      void player.reportBehavior('MEMBER_PLAY_PROGRESS_EVENT');
    }
  }
  const now = Date.now();
  if (now - lastProgressReportAt >= 30000) {
    lastProgressReportAt = now;
    void player.reportBehavior('MEMBER_PLAY_PROGRESS_EVENT');
  }
};
const onEnded = () => {
  void player.reportBehavior('MEMBER_PLAY_COMPLETE_EVENT');
  player.next();
};
const reportSkip = () => {
  if (player.currentTime > 5 && player.progress < 80) {
    void player.reportBehavior('MEMBER_PLAY_SKIP_EVENT');
  }
};
const skipNext = () => { reportSkip(); player.next(); };
const skipPrev = () => { reportSkip(); player.prev(); };
const onMeta = () => {
  if (audioRef.value) {
    player.setDuration(audioRef.value.duration);
    // 恢复上次播放进度（只在元数据加载完成后设置一次）
    if (restoreSeekPending && player.currentTime > 0 && player.currentTime < audioRef.value.duration) {
      audioRef.value.currentTime = player.currentTime;
    }
    restoreSeekPending = false;
  }
};
const onSeek = (value: number) => player.seek((value / 100) * player.duration);
const onVolume = (value: number) => { player.volume = value; };
const cycleSpeed = () => {
  const speeds = [0.75, 1, 1.25, 1.5, 2];
  player.speed = speeds[(speeds.indexOf(player.speed) + 1) % speeds.length];
};
const onMoreSelect = (action: { name: string }) => {
  showMore.value = false;
  if (action.name === '查看专辑详情' && player.track?.albumId) {
    window.location.hash = `#/album/albumDetail?albumId=${player.track.albumId}`;
    player.toggleExpanded(false);
  }
};

onUnmounted(() => {
  destroyHls();
  stopDemo();
});
</script>

<style lang="scss" scoped>
.mini-player {
  position: fixed;
  left: 0.5rem;
  right: 0.5rem;
  bottom: 5.2rem;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  height: 3.6rem;
  padding: 0 0.7rem;
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 1.8rem;
  box-shadow: 0 0.3rem 1rem rgba(0, 0, 0, 0.14);
  overflow: hidden;

  &.no-tabbar {
    bottom: 1rem;
  }

  .mini-progress {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 2px;
    background: #ff7a1a;
    transition: width 0.6s linear;
  }

  .mini-cover {
    width: 2.7rem;
    height: 2.7rem;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;
  }

  .mini-info {
    flex: 1;
    min-width: 0;

    .mini-title {
      font-size: 0.9rem;
      font-weight: 600;
      color: #222;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .mini-sub {
      font-size: 0.7rem;
      color: #999;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .mini-control {
    flex: none;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: 0;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    cursor: pointer;

    :deep(.van-icon) {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }
}

.audio-player-popup {
  background: #2b2b38;
}

.audio-player {
  position: relative;
  height: 100%;
  padding: 1.2rem 1.4rem 2rem;
  box-sizing: border-box;
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
  background: linear-gradient(160deg, #4a3a52 0%, #2b2b38 55%, #1c1c26 100%);

  .player-backdrop {
    position: absolute;
    inset: -3rem;
    background-size: cover;
    background-position: center;
    filter: blur(3rem) saturate(1.4);
    opacity: 0.22;
    pointer-events: none;
  }

  .player-header {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.9rem;
    letter-spacing: 0.1rem;
  }

  .player-cover-wrap {
    position: relative;
    margin-top: 3rem;
    width: 13rem;
    height: 13rem;
    border-radius: 1.2rem;
    overflow: hidden;
    box-shadow: 0 1rem 2.5rem rgba(0, 0, 0, 0.45);

    .player-cover {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: inherit;
    }
  }

  .player-meta {
    position: relative;
    margin-top: 1.6rem;
    text-align: center;

    h2 {
      font-size: 1.15rem;
      margin: 0 0 0.3rem;
    }

    p {
      margin: 0;
      font-size: 0.8rem;
      color: rgba(255, 255, 255, 0.6);
    }
  }

  .player-progress {
    position: relative;
    width: 100%;
    margin-top: 2rem;

    .time-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.7rem;
      color: rgba(255, 255, 255, 0.6);
      margin-top: 0.4rem;
    }
  }

  .player-controls {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    margin-top: 1.2rem;

    .play-main {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  .player-extra {
    position: relative;
    width: 100%;
    margin-top: 1.6rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;

    .speed-btn {
      background: rgba(255, 255, 255, 0.14);
      border: 0;
      color: #fff;
      border-radius: 1rem;
      padding: 0.25rem 0.6rem;
      font-size: 0.75rem;
    }

    .volume-wrap {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex: 1;
    }
  }

  .demo-tip {
    position: relative;
    margin-top: auto;
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.5);
  }
}
</style>
