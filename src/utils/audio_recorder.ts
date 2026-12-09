/**
 * 浏览器麦克风录音工具：基于 MediaRecorder，支持暂停/继续，录制结束统一转成 WAV。
 * WAV 是为了兼容现有音频播放器与服务端 FFprobe 转码链路（webm/opus 在部分端无法播放）。
 */

export type VoiceRecordingState = 'idle' | 'recording' | 'paused' | 'stopped';

export interface VoiceRecordingResult {
  blob: Blob;
  durationMs: number;
  mimeType: string;
}

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

export const isRecorderSupported = () =>
    typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

const pickMimeType = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) || '';
};

export class VoiceRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private mimeType = '';
  private state: VoiceRecordingState = 'idle';
  private accumulatedMs = 0;
  private startedAt = 0;

  getState = () => this.state;

  getElapsedMs = () =>
      this.accumulatedMs + (this.state === 'recording' ? Math.max(0, performance.now() - this.startedAt) : 0);

  /** 实时波形需要拿到原始媒体流 */
  getStream = () => this.stream;

  async start() {
    if (!isRecorderSupported()) {
      throw new Error('当前浏览器不支持录音，请使用 HTTPS 或 localhost 访问');
    }
    if (this.state === 'recording' || this.state === 'paused') {
      throw new Error('正在录音中');
    }

    this.chunks = [];
    this.accumulatedMs = 0;
    this.mimeType = pickMimeType();

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    try {
      this.recorder = this.mimeType
          ? new MediaRecorder(this.stream, {mimeType: this.mimeType})
          : new MediaRecorder(this.stream);
    } catch (e) {
      this.releaseStream();
      throw e;
    }

    this.recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.startedAt = performance.now();
    this.state = 'recording';
    this.recorder.start(500);
    return this.stream;
  }

  pause(): boolean {
    if (this.state !== 'recording' || !this.recorder) return false;
    // 部分 WebView 不支持 pause，此时保持 recording，避免计时重复累计
    if (typeof this.recorder.pause !== 'function') return false;
    this.accumulatedMs += Math.max(0, performance.now() - this.startedAt);
    this.recorder.pause();
    this.state = 'paused';
    return true;
  }

  resume(): boolean {
    if (this.state !== 'paused' || !this.recorder) return false;
    this.startedAt = performance.now();
    if (typeof this.recorder.resume === 'function') {
      this.recorder.resume();
    }
    this.state = 'recording';
    return true;
  }

  async stop(): Promise<VoiceRecordingResult> {
    if (!this.recorder || (this.state !== 'recording' && this.state !== 'paused')) {
      throw new Error('当前没有正在进行的录音');
    }
    if (this.state === 'recording') {
      this.accumulatedMs += Math.max(0, performance.now() - this.startedAt);
    }

    const recorder = this.recorder;
    const durationMs = Math.max(1, Math.round(this.accumulatedMs));
    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(this.chunks, {type: recorder.mimeType || this.mimeType || 'audio/webm'}));
      recorder.onerror = () => reject(new Error('录音失败，请重试'));
      recorder.stop();
    });

    this.releaseStream();
    this.recorder = null;
    this.state = 'stopped';
    return {blob, durationMs, mimeType: blob.type || this.mimeType};
  }

  cancel() {
    if (this.recorder && (this.state === 'recording' || this.state === 'paused')) {
      try {
        this.recorder.onstop = null;
        this.recorder.stop();
      } catch (e) {
        // 忽略重复停止
      }
    }
    this.releaseStream();
    this.recorder = null;
    this.chunks = [];
    this.accumulatedMs = 0;
    this.state = 'idle';
  }

  private releaseStream() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

/** 将 MediaRecorder 生成的压缩音频解码为 16bit PCM WAV */
export async function convertToWavBlob(blob: Blob): Promise<Blob> {
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass) return blob;

  const context = new AudioContextClass() as AudioContext;
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    return new Blob([encodeWav(buffer)], {type: 'audio/wav'});
  } finally {
    // Safari 上 close 可能返回 rejected promise，不影响主流程
    Promise.resolve(context.close()).catch(() => undefined);
  }
}

const writeAscii = (view: DataView, offset: number, value: string) => {
  for (let i = 0; i < value.length; i += 1) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
};

const encodeWav = (buffer: AudioBuffer): ArrayBuffer => {
  const channels = Math.min(buffer.numberOfChannels, 2);
  const sampleRate = buffer.sampleRate;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataLength = buffer.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  const channelData = Array.from({length: channels}, (_, index) => buffer.getChannelData(index));
  let offset = 44;
  for (let i = 0; i < buffer.length; i += 1) {
    let sample = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      sample += channelData[channel][i];
    }
    sample /= channels;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return arrayBuffer;
};
