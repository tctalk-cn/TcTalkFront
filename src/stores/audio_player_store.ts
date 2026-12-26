import {defineStore} from "pinia";
import {useIncrPlayCount, useListMediaByAlbum, useQueryMediaById} from "@/api/creation/video_api.ts";
import {usePlayAuth} from "@/api/creation/charge_api.ts";
import type {AlbumPlayAuth} from "@/models/charge.ts";
import {reportMemberBehavior} from "@/api/member/behavior_api.ts";
import {useAddListenHistory} from "@/api/member/listen_history_api.ts";
import type {MemberListenHistoryCreator} from "@/models/member_listen_history.ts";
import {getBehaviorAttribution, type BehaviorAttribution} from "@/utils/behavior_tracking.ts";
import {normalizeMediaSrc} from "@/utils/media_url.ts";
import {useProfileStore} from "@/stores/member_store.ts";

/** 同一次会话里，同一个作品只上报一次播放数，避免暂停/续播/来回切页重复计数 */
const reportedPlayIds = new Set<string>();

/** 播放鉴权结果缓存：同一集短时间内只问一次后端，会员状态变化后最多 60 秒自动失效 */
const playAuthCache = new Map<string, { auth: AlbumPlayAuth; expireAt: number }>();

/**
 * 收听历史写库节流（模块级，不进 persist）。
 * 音频播放原先不写历史，导致专辑页「继续播放」一直停留在很久以前那一集，
 * 和下方「正在播放」对不上；这里按 15 秒 + 换集/暂停/停止各补写一次。
 */
const HISTORY_THROTTLE_MS = 15_000;
let lastHistoryMediaId = '';
let lastHistoryWriteAt = 0;
const PLAY_AUTH_CACHE_MILLIS = 60_000;

/**
 * 取播放鉴权；接口异常时返回 null，让调用方按原有逻辑兜底，
 * 避免鉴权服务抖动把免费内容也拦下来
 */
const getPlayAuthCached = async (albumId?: string, mediaId?: string): Promise<AlbumPlayAuth | null> => {
  if (!albumId || !mediaId) return null;
  const key = `${albumId}:${mediaId}`;
  const cached = playAuthCache.get(key);
  if (cached && cached.expireAt > Date.now()) return cached.auth;
  try {
    const {data} = await usePlayAuth(albumId, mediaId);
    if (data) {
      playAuthCache.set(key, {auth: data, expireAt: Date.now() + PLAY_AUTH_CACHE_MILLIS});
      return data;
    }
  } catch {
    // 鉴权接口失败不阻塞播放
  }
  return null;
};

/** 付费墙状态：DENY 时由页面据此弹出会员/购买引导 */
export interface AudioPaywall {
  albumId: string;
  mediaId: string;
  reason: string;
  feeType?: string;
  price?: number;
}

/** 本地预览时接口可能挂起，短超时后直接模拟播放 */
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);

/** 播放地址带 expire 签名：快过期或已过期时当作失效，重新换取 */
const isStaleSrc = (src: string): boolean => {
  const matched = /[?&]expire=(\d+)/.exec(src);
  if (!matched) return false;
  return Number(matched[1]) * 1000 <= Date.now() + 60_000;
};

/**
 * 取一条真正能播的地址。
 * 详情接口只回 HLS 网关地址（要登录态，会被浏览器弹 Basic 登录框），
 * 专辑列表接口则带 MinIO 上的原始音频——所以没 playUrl 时回专辑列表里捞一次。
 */
const resolvePlayableSrc = async (
  creatorMemberId: string,
  mediaId: string,
  albumId?: string,
): Promise<string> => {
  let playSrc = "";
  let hlsSrc = "";
  // 作者ID缺失（收听历史/外链常见）时不要拿空值去打详情接口：后端要求 creatorMemberId，
  // 直接走下面的专辑列表兜底，按 mediaId 匹配到同一条作品
  if (creatorMemberId) {
    try {
      const {data} = await useQueryMediaById(creatorMemberId, mediaId);
      playSrc = normalizeMediaSrc(data?.playUrl || "");
      hlsSrc = normalizeMediaSrc(data?.fullHlsUrl || "");
    } catch {
      // 详情接口失败时继续尝试专辑列表
    }
  }
  if (!playSrc && albumId) {
    try {
      const {data} = await useListMediaByAlbum(String(albumId), "0", 50, -1);
      const item = (data?.list || []).find((m: any) => String(m.id) === String(mediaId));
      playSrc = normalizeMediaSrc(item?.playUrl || "");
      if (!hlsSrc) hlsSrc = normalizeMediaSrc(item?.fullHlsUrl || "");
    } catch {
      // 列表接口失败时退回 HLS
    }
  }
  return playSrc || hlsSrc;
};

/** 归一化后指向网关的地址（/creation_api/hls/...）需要登录态，能换 minio 原始音频就别用 */
const isGatewaySrc = (src: string): boolean => /^\/creation_api\/hls\//i.test(normalizeMediaSrc(src)) || /\.m3u8/i.test(src);

export interface AudioTrack {
  id: string;
  title: string;
  cover: string;
  creator?: string;
  mediaId?: string;
  creatorMemberId?: string;
  albumId?: string;
  duration?: number;
  src?: string;
  attribution?: BehaviorAttribution;
}

/**
 * 全局听书播放器状态。
 * 组件只负责 <audio> 与 HLS 实例，状态集中在这里，切页不中断。
 */
export const useAudioPlayerStore = defineStore("audioPlayer", {
  state: () => ({
    track: null as AudioTrack | null,
    playlist: [] as AudioTrack[],
    playing: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    speed: 1,
    loading: false,
    expanded: false,
    /** 开发环境接口不可用时，仅模拟进度，不播放声音 */
    demo: false,
    error: "",
    /** 是否运行在原生壳内：为 true 时播放由原生播放器接管 */
    native: false,
    /** 组件监听该值执行跳转 */
    seekRequest: -1,
    /** 当前播放内容被付费墙挡住（DENY）时的信息 */
    paywall: null as AudioPaywall | null,
    /** 当前播放的是试听片段（TRAIL） */
    trial: false,
  }),
  getters: {
    hasTrack: (state) => !!state.track,
    progress: (state) => state.duration > 0 ? (state.currentTime / state.duration) * 100 : 0,
  },
  actions: {
    setPlaylist(tracks: AudioTrack[]) {
      this.playlist = tracks;
    },
    /** 标记当前运行在原生壳内，播放内核切换为原生播放器 */
    setNative(v: boolean) {
      this.native = v;
    },
    async playTrack(track: AudioTrack) {
      // 换集前先把上一集的进度落到历史，否则切曲后这段进度就丢了
      if (this.track && String(this.track.mediaId) !== String(track.mediaId)) {
        void this.syncListenHistory(true);
      }
      // 付费内容先过一遍播放鉴权：列表/详情接口里的原始音源不能成为绕开付费墙的入口
      const auth = await getPlayAuthCached(track.albumId, track.mediaId);
      if (auth?.authType === 'DENY') {
        this.track = {...track, src: ''};
        this.currentTime = 0;
        this.duration = track.duration || 0;
        this.playing = false;
        this.loading = false;
        this.error = '';
        this.demo = false;
        this.trial = false;
        this.paywall = {
          albumId: String(track.albumId || ''),
          mediaId: String(track.mediaId || ''),
          reason: auth.reason || '',
          feeType: auth.feeType,
          price: auth.price,
        };
        return;
      }
      if (auth) {
        this.paywall = null;
        this.trial = auth.authType === 'TRAIL';
        // 试听片段：优先用列表里已下发的签名 HLS（解析器会按同一套鉴权切片），没有再退回后端给的试听地址
        if (auth.authType === 'TRAIL' && auth.playUrl && !track.src) {
          track = {...track, src: auth.playUrl};
        }
      }
      // 同一集：接着上次的位置播放/暂停，不因为传入的 src 变了就从头开始
      if (this.track
          && String(this.track.id) === String(track.id)
          && (!this.track.mediaId || !track.mediaId || String(this.track.mediaId) === String(track.mediaId))) {
        if (!this.track.src) {
          await this.ensureSource();
        }
        this.toggle();
        return;
      }
      this.track = {
        ...track,
        src: track.src ? normalizeMediaSrc(track.src) : track.src,
        attribution: track.attribution || this.track?.attribution || getBehaviorAttribution(),
      };
      this.currentTime = 0;
      this.duration = track.duration || 0;
      this.error = "";
      this.demo = false;
      this.loading = true;
      this.playing = true;
      void this.markPlayed();

      if (track.src) {
        this.loading = false;
        return;
      }
      if (!track.mediaId || !track.creatorMemberId) {
        // 演示数据没有真实媒体 ID：开发环境模拟播放进度
        this.demo = !!import.meta.env.DEV;
        this.duration = track.duration || 900;
        this.loading = false;
        return;
      }
      try {
        const src = await withTimeout(
          resolvePlayableSrc(track.creatorMemberId, track.mediaId, track.albumId),
          import.meta.env.DEV ? 4000 : 20000,
        );
        this.track = {...this.track, src};
        if (!src) throw new Error("没有可用的播放地址");
      } catch (e) {
        if (!import.meta.env.DEV) {
          this.error = "播放地址获取失败";
          this.playing = false;
        } else {
          // 后端未连接时，演示模式下用计时器推进 UI
          this.demo = true;
          this.duration = this.duration || 900;
        }
      } finally {
        this.loading = false;
      }
    },
    /** 从专辑首条声音开始播放：先给出即时反馈，再尝试拉取真实音频 */
    async playAlbum(payload: {albumId: string, creatorMemberId?: string, title: string, cover: string, creator?: string}) {
      // 点的是同一个专辑：接着上次的位置放，不要从头开始
      if (this.track && String(this.track.albumId) === String(payload.albumId) && this.track.mediaId) {
        if (this.playing) {
          this.pause();
          return;
        }
        await this.ensureSource();
        this.playing = true;
        return;
      }
      const placeholder: AudioTrack = {
        id: `album-${payload.albumId}`,
        albumId: payload.albumId,
        title: payload.title,
        cover: payload.cover,
        creator: payload.creator || "",
        duration: 960,
        attribution: getBehaviorAttribution(),
      };
      this.track = placeholder;
      this.currentTime = 0;
      this.duration = 960;
      this.error = "";
      this.loading = true;
      this.playing = true;
      this.demo = false;
      try {
        // beginMediaId 必须传 0（空串会让后端 Long 转换 400）；mediaType -1 表示音视频一起取
        const {data} = await withTimeout(
          useListMediaByAlbum(payload.albumId, "0", 20, -1),
          import.meta.env.DEV ? 2500 : 20000,
        );
        const list = data?.list || [];
        // 优先音频，专辑里没有音频才退回第一条
        const first = list.find((m: any) => Number(m.mediaType) === 1) || list[0];
        if (!first) throw new Error("empty album");
        await this.playTrack({
          id: first.id,
          mediaId: first.id,
          albumId: payload.albumId,
          creatorMemberId: first.creatorMemberId || payload.creatorMemberId,
          title: first.title || payload.title,
          cover: first.coverUrl || payload.cover,
          creator: first.creatorNickname || payload.creator || "",
          duration: (first.durationInMs || 0) / 1000,
        });
      } catch (e) {
        if (!import.meta.env.DEV) {
          this.error = "播放地址获取失败";
          this.playing = false;
        } else {
          // 演示数据 / 接口不可用时，保留专辑信息并模拟播放
          this.demo = true;
          this.duration = 960;
        }
      } finally {
        this.loading = false;
      }
    },
    /** 只把内容装进播放器，不自动播放（详情页进页面时用），保留全局播放器的队列与进度 */
    loadTrack(track: AudioTrack) {
      if (this.track && String(this.track.id) === String(track.id)) {
        if (track.src && !this.track.src) this.track = {...this.track, src: normalizeMediaSrc(track.src)};
        return;
      }
      this.track = {...track, attribution: track.attribution || this.track?.attribution || getBehaviorAttribution()};
      this.currentTime = 0;
      this.duration = track.duration || 0;
      this.playing = false;
      this.demo = false;
      this.error = "";
      this.loading = false;
      // 换集时先清掉上一集的付费墙状态，本集的鉴权结果在真正播放时再拉
      this.paywall = null;
      this.trial = false;
    },
    /** 播放/暂停：按钮永远可点。恢复播放时先清掉上次的错误，必要时重新换取音源地址 */
    async toggle() {
      if (!this.track) return;
      if (this.playing) {
        this.playing = false;
        return;
      }
      this.error = "";
      if (!this.track.src || isStaleSrc(this.track.src) || isGatewaySrc(this.track.src)) {
        await this.ensureSource();
      }
      // 换源时又被打回 DENY（仍是未解锁状态）：保持暂停，把引导交给页面
      if (this.paywall && String(this.paywall.mediaId) === String(this.track.mediaId)) {
        this.playing = false;
        return;
      }
      this.playing = true;
      void this.markPlayed();
    },
    /**
     * 刷新后从本地缓存恢复的播放地址通常已过期，
     * 播放前重新按 mediaId 换取一次真实地址（失败时保持原状态，由组件走演示兜底）。
     */
    async ensureSource() {
      const track = this.track;
      if (!track || !track.mediaId || !track.creatorMemberId) return;
      // 换源前再确认一次权限：会员到期、退款等情况下缓存里的原始地址不能继续用
      const auth = await getPlayAuthCached(track.albumId, track.mediaId);
      if (auth?.authType === 'DENY') {
        this.paywall = {
          albumId: String(track.albumId || ''),
          mediaId: String(track.mediaId || ''),
          reason: auth.reason || '',
          feeType: auth.feeType,
          price: auth.price,
        };
        this.trial = false;
        this.playing = false;
        this.track = {...this.track, src: ''};
        return;
      }
      if (auth) {
        this.paywall = null;
        this.trial = auth.authType === 'TRAIL';
        // 试听：已有签名 HLS 就继续用，没有才退回后端下发的试听地址
        if (this.trial && auth.playUrl && !track.src) {
          if (this.track?.id === track.id) {
            this.track = {...this.track, src: normalizeMediaSrc(auth.playUrl)};
          }
          return;
        }
        // 试听且已有地址：交给解析器限制，不覆盖
        if (this.trial) return;
      }
      if (track.src && !isStaleSrc(track.src) && !isGatewaySrc(track.src)) return;
      try {
        const src = await withTimeout(
          resolvePlayableSrc(track.creatorMemberId, track.mediaId, track.albumId),
          import.meta.env.DEV ? 4000 : 20000,
        );
        if (src && this.track?.id === track.id) {
          this.track = {...this.track, src};
        }
      } catch {
        // 取不到地址时不阻断 UI，交给播放器的演示兜底
      }
    },
    pause() {
      this.playing = false;
    },
    next() {
      if (!this.playlist.length || !this.track) return;
      const index = this.playlist.findIndex(t => t.id === this.track!.id);
      const next = this.playlist[(index + 1) % this.playlist.length];
      this.playTrack(next);
    },
    prev() {
      if (!this.playlist.length || !this.track) return;
      const index = this.playlist.findIndex(t => t.id === this.track!.id);
      const prev = this.playlist[(index - 1 + this.playlist.length) % this.playlist.length];
      this.playTrack(prev);
    },
    seek(seconds: number) {
      this.currentTime = Math.max(0, Math.min(seconds, this.duration || 0));
      this.seekRequest = this.currentTime;
    },
    setTime(t: number) {
      this.currentTime = t;
      // 边听边写：节流到 15 秒一次，刷新/换页后「继续播放」才跟得上真实进度
      void this.syncListenHistory();
    },
    setDuration(d: number) {
      if (Number.isFinite(d) && d > 0) this.duration = d;
    },
    setPlaying(v: boolean) {
      this.playing = v;
      if (v) {
        void this.markPlayed();
        // 起播立刻落一次历史：专辑页返回时能马上看到这一集是"正在/上次听到"
        void this.syncListenHistory(true);
      } else {
        void this.syncListenHistory(true);
      }
    },
    /**
     * 播放数上报。
     *
     * 后端 `/media/creation/incrPlayCount` 已按主键自增作品播放数并同步累加专辑播放量；
     * 这里只在真正开始播放时打一次，计入失败（网络/未登录）不影响播放，允许下次重试。
     */
    async markPlayed() {
      const track = this.track;
      if (!track?.mediaId) return;
      const key = String(track.mediaId);
      if (reportedPlayIds.has(key)) return;
      reportedPlayIds.add(key);
      try {
        await useIncrPlayCount(Number(track.mediaId));
      } catch {
        reportedPlayIds.delete(key);
      }
    },
    /** 上报听书行为；未登录、演示播放或接口失败时静默跳过。 */
    async reportBehavior(event: string, positionMs?: number, durationMs?: number) {
      const track = this.track;
      if (!track?.albumId || this.demo) return;
      try {
        // 会员 id 走 store：持久化里只留 token，localStorage 读不到 memberInfo
        const memberId = Number(useProfileStore().memberInfo?.id ?? 0);
        if (!memberId || memberId <= 0) return;
        await reportMemberBehavior({
          event,
          albumId: track.albumId,
          creatorMemberId: track.creatorMemberId,
          mediaId: track.mediaId,
          positionMs: positionMs ?? Math.round(this.currentTime * 1000),
          durationMs: durationMs ?? Math.round(this.duration * 1000),
          ...(track.attribution || getBehaviorAttribution()),
        });
      } catch {
        // 埋点属于旁路，不能影响播放体验。
      }
    },
    toggleExpanded(v?: boolean) {
      this.expanded = v ?? !this.expanded;
    },
    /**
     * 写/续写收听历史（后端按 albumId + mediaId 覆盖进度）。
     * - force=false 时按 15 秒节流，避免每次 timeupdate 都打接口；
     * - 换集、暂停、停止这类"离开这一刻"的时机传 force，保证进度落到最新；
     * - 未登录、演示播放、缺 albumId/mediaId 时静默跳过，历史属于旁路能力。
     */
    async syncListenHistory(force = false) {
      const track = this.track;
      if (!track?.mediaId || !track.albumId) return;
      const now = Date.now();
      const mediaId = String(track.mediaId);
      const sameTrack = mediaId === lastHistoryMediaId;
      if (!force && sameTrack && now - lastHistoryWriteAt < HISTORY_THROTTLE_MS) return;
      lastHistoryMediaId = mediaId;
      lastHistoryWriteAt = now;
      try {
        const memberId = Number(useProfileStore().memberInfo?.id ?? 0);
        if (!memberId || memberId <= 0) return;
        const creatorMemberId = track.creatorMemberId || '';
        const payload = {
          albumId: String(track.albumId),
          mediaId,
          creatorMemberId,
          // 与本页展示口径一致：非 0 表示音频
          mediaType: 1,
          mediaTitle: track.title || '',
          mediaCoverUrl: track.cover || '',
          mediaListenTo: Math.max(0, Math.floor(this.currentTime || 0)),
          mediaTotalDuration: Math.max(0, Math.floor(this.duration || track.duration || 0)),
        } as MemberListenHistoryCreator;
        await useAddListenHistory(payload);
      } catch {
        // 历史写入失败不影响播放，下次节流窗口再试
        lastHistoryWriteAt = 0;
      }
    },
    stop() {
      void this.syncListenHistory(true);
      this.track = null;
      this.playing = false;
      this.currentTime = 0;
      this.demo = false;
      this.expanded = false;
      this.paywall = null;
      this.trial = false;
    },
  },
  persist: {
    key: "tc-audio-player",
    // 记住上次播放的内容与进度，刷新后仍能在底部「播放」入口看到；playing 不持久化，恢复后保持暂停
    paths: ["volume", "speed", "track", "currentTime", "duration", "playlist"],
  },
});
