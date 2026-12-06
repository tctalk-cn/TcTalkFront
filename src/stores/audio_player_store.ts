import {defineStore} from "pinia";
import {useListMediaByAlbum, useQueryMediaById} from "@/api/creation/video_api.ts";
import {reportMemberBehavior} from "@/api/member/behavior_api.ts";
import {getBehaviorAttribution, type BehaviorAttribution} from "@/utils/behavior_tracking.ts";

/** 本地预览时接口可能挂起，短超时后直接模拟播放 */
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);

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
      if (this.track?.id === track.id && this.track.src === track.src) {
        this.toggle();
        return;
      }
      this.track = {...track, attribution: track.attribution || this.track?.attribution || getBehaviorAttribution()};
      this.currentTime = 0;
      this.duration = track.duration || 0;
      this.error = "";
      this.demo = false;
      this.loading = true;
      this.playing = true;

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
        const {data} = await withTimeout(
          useQueryMediaById(track.creatorMemberId, track.mediaId),
          import.meta.env.DEV ? 2500 : 20000,
        );
        const src = data?.fullHlsUrl || data?.playUrl || "";
        this.track = {...this.track, src};
        this.duration = (data?.durationInMs || 0) / 1000 || this.duration;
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
        const {data} = await withTimeout(
          useListMediaByAlbum(payload.albumId, "", 1, 1),
          import.meta.env.DEV ? 2500 : 20000,
        );
        const first = data?.list?.[0];
        if (!first) throw new Error("empty album");
        await this.playTrack({
          id: first.id,
          mediaId: first.id,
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
    toggle() {
      if (!this.track) return;
      this.playing = !this.playing;
    },
    /**
     * 刷新后从本地缓存恢复的播放地址通常已过期，
     * 播放前重新按 mediaId 换取一次真实地址（失败时保持原状态，由组件走演示兜底）。
     */
    async ensureSource() {
      const track = this.track;
      if (!track || track.src || !track.mediaId || !track.creatorMemberId) return;
      try {
        const {data} = await withTimeout(
          useQueryMediaById(track.creatorMemberId, track.mediaId),
          import.meta.env.DEV ? 2500 : 20000,
        );
        const src = data?.fullHlsUrl || data?.playUrl || "";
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
    },
    setDuration(d: number) {
      if (Number.isFinite(d) && d > 0) this.duration = d;
    },
    setPlaying(v: boolean) {
      this.playing = v;
    },
    /** 上报听书行为；未登录、演示播放或接口失败时静默跳过。 */
    async reportBehavior(event: string, positionMs?: number, durationMs?: number) {
      const track = this.track;
      if (!track?.albumId || this.demo) return;
      try {
        const profile = JSON.parse(localStorage.getItem('userProfile') || '{}');
        const memberId = Number(profile?.memberInfo?.id ?? profile?.id ?? 0);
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
    stop() {
      this.track = null;
      this.playing = false;
      this.currentTime = 0;
      this.demo = false;
      this.expanded = false;
    },
  },
  persist: {
    key: "tc-audio-player",
    // 记住上次播放的内容与进度，刷新后仍能在底部「播放」入口看到；playing 不持久化，恢复后保持暂停
    paths: ["volume", "speed", "track", "currentTime", "duration", "playlist"],
  },
});
