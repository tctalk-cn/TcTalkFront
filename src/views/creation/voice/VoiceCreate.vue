<!-- 创作中心：我要录音 / 读短文 / 声音小记 -->
<template>
  <div class="voice-create">
    <van-nav-bar
        :title="modeInfo.title"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <div class="vc-switch">
      <button
          v-for="item in modeOptions"
          :key="item.key"
          type="button"
          class="vc-switch__item"
          :class="{active: mode === item.key}"
          @click="switchMode(item.key)"
      >
        <van-icon :name="item.icon"/>
        <span>{{ item.label }}</span>
      </button>
    </div>

    <div class="vc-intro">
      <b>{{ modeInfo.title }}</b>
      <span>{{ modeInfo.desc }}</span>
    </div>

    <!-- 读短文：文稿与提词器 -->
    <template v-if="mode === 'read'">
      <section class="vc-card">
        <div class="vc-card__head">
          <span class="vc-card__title">短文内容</span>
          <div class="vc-card__tools">
            <button type="button" @click="loadSample">填入示例</button>
            <button type="button" @click="openTxtPicker">导入 TXT</button>
            <button type="button" @click="manuscript = ''">清空</button>
          </div>
        </div>
        <van-field
            v-model="manuscript"
            type="textarea"
            rows="5"
            autosize
            maxlength="5000"
            placeholder="粘贴或输入要朗读的短文，一行一段，录制时会自动滚动提示"
        />
        <input ref="txtInput" type="file" accept=".txt,text/plain" class="vc-hidden-input" @change="importTxt"/>
        <div class="vc-card__foot">
          <span>{{ charCount }} 字 · 预计 {{ estimatedMinutes }} 分钟</span>
          <span>草稿已自动保存在本机</span>
        </div>
      </section>

      <section v-if="paragraphs.length" class="vc-card vc-tele">
        <div class="vc-card__head">
          <span class="vc-card__title">提词器</span>
          <div class="vc-tele__settings">
            <button type="button" @click="fontSize = Math.max(15, fontSize - 1)">A-</button>
            <span>{{ fontSize }}px</span>
            <button type="button" @click="fontSize = Math.min(26, fontSize + 1)">A+</button>
          </div>
        </div>
        <div class="vc-tele__speed">
          <span>跟读速度</span>
          <van-slider v-model="readSpeed" :min="100" :max="320" :step="10" active-color="#2f7cf6"/>
          <b>{{ readSpeed }} 字/分钟</b>
        </div>
        <div ref="teleprompterRef" class="vc-tele__viewport" :style="{fontSize: `${fontSize}px`}">
          <p
              v-for="(paragraph, index) in paragraphs"
              :key="index"
              :class="{active: index === currentParagraph}"
          >{{ paragraph }}</p>
        </div>
        <div class="vc-tele__progress">
          <div class="vc-tele__bar"><i :style="{width: `${teleProgress}%`}"/></div>
          <span>{{ teleProgress }}%</span>
        </div>
      </section>
    </template>

    <!-- 声音小记：快速记录灵感 -->
    <section v-if="mode === 'note'" class="vc-card vc-note">
      <div class="vc-card__head">
        <span class="vc-card__title">此刻想说点什么？</span>
        <span class="vc-note__hint">标题自动生成</span>
      </div>
      <van-field
          v-model="description"
          type="textarea"
          rows="3"
          autosize
          maxlength="200"
          placeholder="一句话、一段灵感都可以，发布后作为声音简介"
      />
    </section>

    <!-- 录音面板 -->
    <section class="vc-card vc-recorder">
      <div class="vc-recorder__head">
        <div>
          <b>录制声音</b>
          <span class="vc-status" :class="`vc-status--${recorderState}`">{{ statusText }}</span>
        </div>
        <span class="vc-timer">{{ formattedTime }}</span>
      </div>

      <canvas ref="waveCanvas" class="vc-wave"/>

      <p class="vc-recorder__tip">请在安静环境录制，距离麦克风约 20cm；最长 20 分钟</p>

      <van-button
          v-if="!isActive && !hasRecording"
          type="primary"
          round
          block
          :loading="uploading"
          @click="startRecording"
      >
        开始录音
      </van-button>
      <div v-else class="vc-recorder__buttons">
        <van-button v-if="recorderState === 'recording'" round @click="pauseRecording">暂停</van-button>
        <van-button v-if="recorderState === 'paused'" type="primary" round @click="resumeRecording">继续录音</van-button>
        <van-button
            v-if="recorderState === 'recording' || recorderState === 'paused'"
            type="primary"
            round
            :loading="uploading"
            @click="stopRecording"
        >
          完成录制
        </van-button>
        <van-button v-if="recorderState !== 'idle'" round :disabled="uploading" @click="resetRecord(true)">重录</van-button>
      </div>

      <div v-if="uploading" class="vc-recorder__uploading">
        <van-loading size="1rem"/>
        <span>正在处理并上传音频…</span>
      </div>

      <audio v-if="previewUrl" :src="previewUrl" controls preload="metadata" class="vc-audio"/>
    </section>

    <!-- 发布信息 -->
    <section class="vc-card">
      <div class="vc-card__head">
        <span class="vc-card__title">发布信息</span>
      </div>
      <van-field
          v-model="title"
          label="标题"
          placeholder="给这段声音起个名字"
          maxlength="40"
          show-word-limit
          @input="userEditedTitle = true"
      />
      <van-field
          v-if="mode !== 'note'"
          v-model="description"
          label="简介"
          type="textarea"
          rows="2"
          autosize
          maxlength="200"
          show-word-limit
          placeholder="补充一点介绍（选填）"
          @input="userEditedDescription = true"
      />
      <div class="vc-row" @click="openAlbumPicker">
        <span>归属专辑</span>
        <div class="vc-row__value">
          <template v-if="selectedAlbum">
            <img :src="selectedAlbum.coverUrl" alt=""/>
            <span>{{ selectedAlbum.name }}</span>
          </template>
          <span v-else class="vc-row__placeholder">请选择专辑</span>
          <van-icon name="arrow"/>
        </div>
      </div>
      <div v-if="!albums.length && albumsLoaded" class="vc-empty">
        <span>你还没有创建专辑</span>
        <van-button size="small" type="primary" round @click="goCreateAlbum">创建专辑</van-button>
      </div>
      <div class="vc-row vc-row--cover">
        <span>封面</span>
        <div class="vc-row__value">
          <span class="vc-row__placeholder">默认使用专辑封面</span>
        </div>
      </div>
      <van-uploader v-model="coverList" accept="image/*" :max-count="1" :after-read="afterReadCover">
        <div class="vc-cover-uploader">
          <van-icon name="photograph"/>
          <span>自定义封面</span>
        </div>
      </van-uploader>
    </section>

    <div class="vc-actions">
      <van-button
          type="primary"
          round
          block
          :disabled="!canPublish || uploading"
          :loading="submitting"
          @click="publish"
      >
        发布{{ modeInfo.title }}
      </van-button>
    </div>

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" round position="bottom" :style="{height: '60%'}">
      <div class="vc-picker">
        <div class="vc-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </div>
        <div class="vc-picker__body">
          <van-empty v-if="!albums.length" description="还没有专辑">
            <van-button size="small" type="primary" round @click="goCreateAlbum">去创建专辑</van-button>
          </van-empty>
          <div
              v-for="album in albums"
              :key="album.id"
              class="vc-picker__item"
              :class="{active: selectedAlbum?.id === album.id}"
              @click="selectAlbum(album)"
          >
            <img :src="album.coverUrl" alt=""/>
            <div class="vc-picker__info">
              <div class="vc-picker__name">{{ album.name }}</div>
              <div class="vc-picker__meta">发布声音到这个专辑</div>
            </div>
            <van-icon v-if="selectedAlbum?.id === album.id" name="success" class="vc-picker__check"/>
          </div>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showConfirmDialog, showToast} from "vant";
import type {Album} from "@/models/album.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import {useManuscriptPublish} from "@/composables/useManuscriptPublish.ts";
import type {MemberManuscriptDraft} from "@/api/creation/media_api.ts";
import {Pages} from "@/router/pages.ts";
import {
  convertToWavBlob,
  isRecorderSupported,
  VoiceRecorder,
  type VoiceRecordingState,
} from "@/utils/audio_recorder.ts";

type VoiceMode = 'record' | 'read' | 'note';

const MANUSCRIPT_DRAFT_KEY = 'tc-voice-manuscript-draft';
const LAST_ALBUM_KEY = 'tc-last-upload-album';
const MAX_RECORD_MS = 20 * 60 * 1000;

interface ModeOption {
  key: VoiceMode;
  label: string;
  icon: string;
  title: string;
  desc: string;
}

const modeOptions: ModeOption[] = [
  {key: 'record', label: '录音', icon: 'volume-o', title: '我要录音', desc: '打开麦克风自由录制，录完即可发布到专辑'},
  {key: 'read', label: '读短文', icon: 'edit', title: '读短文', desc: '粘贴短文，提词器自动滚动，像录有声书一样轻松'},
  {key: 'note', label: '声音小记', icon: 'notes-o', title: '声音小记', desc: '随手记录灵感和心情，一键生成标题，快速发布'},
];

const route = useRoute();
const router = useRouter();
const albumStore = useAlbumStore();
const videoStore = useVideoStore();

const normalizeMode = (value: unknown): VoiceMode =>
    value === 'read' || value === 'note' ? value : 'record';

const mode = ref<VoiceMode>(normalizeMode(route.query.mode));
const modeInfo = computed(() => modeOptions.find((item) => item.key === mode.value) ?? modeOptions[0]);

/* ---------------- 录音核心 ---------------- */
const recorder = new VoiceRecorder();
const recorderState = ref<VoiceRecordingState>(recorder.getState());
const elapsedMs = ref(0);
const uploaded = ref(false);
const previewUrl = ref('');
const recordedFile = ref<File | null>(null);
const uploading = ref(false);
const submitting = ref(false);

let timerId = 0;

const statusText = computed(() => ({
  idle: '准备开始',
  recording: '录音中',
  paused: '已暂停',
  stopped: uploaded.value ? '已上传' : '录制完成',
}[recorderState.value]));

const isActive = computed(() => recorderState.value === 'recording' || recorderState.value === 'paused');
const hasRecording = computed(() => !!recordedFile.value || recorderState.value === 'stopped');

const formattedTime = computed(() => {
  const total = Math.floor(elapsedMs.value / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
});

const clearTimer = () => {
  if (timerId) {
    window.clearInterval(timerId);
    timerId = 0;
  }
};

const startTimer = () => {
  clearTimer();
  timerId = window.setInterval(() => {
    elapsedMs.value = recorder.getElapsedMs();
    if (elapsedMs.value >= MAX_RECORD_MS) {
      showToast('已达 20 分钟上限，正在处理录音');
      void stopRecording();
    }
  }, 200);
};

/* ---------------- 实时波形 ---------------- */
const waveCanvas = ref<HTMLCanvasElement | null>(null);
let audioContext: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let sourceNode: MediaStreamAudioSourceNode | null = null;
let waveRaf = 0;

const startWaveform = (stream: MediaStream) => {
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass || !waveCanvas.value) return;
  try {
    audioContext = new AudioContextClass() as AudioContext;
    sourceNode = audioContext.createMediaStreamSource(stream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    sourceNode.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const draw = () => {
      waveRaf = window.requestAnimationFrame(draw);
      const canvas = waveCanvas.value;
      if (!canvas || !analyser) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = canvas.clientWidth || 300;
      const height = canvas.clientHeight || 70;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      analyser.getByteTimeDomainData(data);

      ctx.beginPath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#2f7cf6';
      const slice = width / data.length;
      for (let i = 0; i < data.length; i += 1) {
        const y = (data[i] / 128) * (height / 2);
        const x = i * slice;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    draw();
  } catch (e) {
    // 波形只是辅助展示，失败不影响录音
    console.warn('波形初始化失败：', e);
  }
};

const stopWaveform = () => {
  if (waveRaf) {
    window.cancelAnimationFrame(waveRaf);
    waveRaf = 0;
  }
  sourceNode?.disconnect();
  sourceNode = null;
  analyser = null;
  if (audioContext) {
    Promise.resolve(audioContext.close()).catch(() => undefined);
    audioContext = null;
  }
};

/* ---------------- 读短文 / 提词器 ---------------- */
const manuscript = ref(localStorage.getItem(MANUSCRIPT_DRAFT_KEY) || '');
const txtInput = ref<HTMLInputElement | null>(null);
const teleprompterRef = ref<HTMLElement | null>(null);
const fontSize = ref(18);
const readSpeed = ref(180);
const teleProgress = ref(0);
const currentParagraph = ref(0);

let teleRaf = 0;
let teleBaseScroll = 0;
let teleStartedAt = 0;
let teleDurationMs = 0;

const paragraphs = computed(() => manuscript.value.split(/\n+/).map((line) => line.trim()).filter(Boolean));
const charCount = computed(() => manuscript.value.replace(/\s/g, '').length);
const estimatedMinutes = computed(() => Math.max(1, Math.ceil(charCount.value / readSpeed.value)));

const sampleTexts = [
  '清晨的光落在窗前，城市还没有完全醒来。\n我们总以为远方才有答案，其实答案常常藏在日常的细节里。\n一杯热茶、一段对话、一次认真的倾听，都是生活发给我们的提示。\n慢一点走，才能听见自己心里的声音。',
  '有一座小城，街角开着一家旧书店。\n店主是一位老人，他总说，每一本书都在等一个合适的人。\n有一天，一个孩子走进店里，翻开了一本泛黄的童话。\n那一刻，时间好像停了下来，故事从纸页里慢慢走了出来。',
];

watch(manuscript, (value) => {
  localStorage.setItem(MANUSCRIPT_DRAFT_KEY, value);
});

const loadSample = () => {
  manuscript.value = sampleTexts[Math.floor(Math.random() * sampleTexts.length)];
  showToast('已填入示例短文');
};

const openTxtPicker = () => txtInput.value?.click();

const importTxt = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    manuscript.value = (await file.text()).slice(0, 5000);
    showToast('短文已导入');
  } catch (e) {
    showToast('导入失败，请重试');
  } finally {
    input.value = '';
  }
};

const updateCurrentParagraph = () => {
  const el = teleprompterRef.value;
  if (!el) return;
  const containerTop = el.getBoundingClientRect().top;
  const lines = Array.from(el.querySelectorAll('p'));
  let index = 0;
  lines.forEach((line, i) => {
    if (line.getBoundingClientRect().top - containerTop <= el.clientHeight / 3) {
      index = i;
    }
  });
  currentParagraph.value = index;
};

const runTeleprompter = (durationMs: number) => {
  if (teleRaf) window.cancelAnimationFrame(teleRaf);
  const el = teleprompterRef.value;
  if (!el || mode.value !== 'read' || !paragraphs.value.length) return;
  teleBaseScroll = el.scrollTop;
  teleStartedAt = performance.now();
  teleDurationMs = Math.max(1500, durationMs);

  const tick = () => {
    if (recorderState.value !== 'recording') return;
    const elapsed = performance.now() - teleStartedAt;
    const progress = Math.min(1, elapsed / teleDurationMs);
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = teleBaseScroll + progress * Math.max(0, maxScroll - teleBaseScroll);
    teleProgress.value = Math.round(progress * 100);
    updateCurrentParagraph();
    if (progress < 1) teleRaf = window.requestAnimationFrame(tick);
  };
  teleRaf = window.requestAnimationFrame(tick);
};

const startTeleprompter = () => {
  teleProgress.value = 0;
  currentParagraph.value = 0;
  if (teleprompterRef.value) teleprompterRef.value.scrollTop = 0;
  runTeleprompter((charCount.value / readSpeed.value) * 60_000);
};

const pauseTeleprompter = () => {
  if (teleRaf) window.cancelAnimationFrame(teleRaf);
  teleRaf = 0;
};

const resumeTeleprompter = () => {
  if (mode.value !== 'read' || !paragraphs.value.length) return;
  runTeleprompter(teleDurationMs * (1 - teleProgress.value / 100));
};

/* ---------------- 录音操作 ---------------- */
const resetRecord = (confirmDiscard = false) => {
  if (confirmDiscard && hasRecording.value) {
    showConfirmDialog({
      title: '重新录制',
      message: '已录制的声音将被替换，确定重录吗？',
    }).then(() => resetRecord(false)).catch(() => undefined);
    return;
  }

  clearTimer();
  stopWaveform();
  pauseTeleprompter();
  // 停录后 recorder 内部仍停在 stopped：这里无条件复位到 idle。
  // 若只在录音中 cancel，停录后重录会让 hasRecording 恒为 true，界面卡在“已录制”按钮组，看起来重录没生效
  recorder.cancel();
  recorderState.value = 'idle';
  elapsedMs.value = 0;
  teleProgress.value = 0;
  currentParagraph.value = 0;
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = '';
  recordedFile.value = null;
  uploaded.value = false;
  playUrl.value = '';
  durationInMs.value = 0;
  sizeInBytes.value = 0;
};

const startRecording = async () => {
  if (!isRecorderSupported()) {
    showToast('当前环境不支持录音，请使用 HTTPS 或 localhost 访问');
    return;
  }
  if (mode.value === 'read' && !manuscript.value.trim()) {
    showToast('请先输入要朗读的短文');
    return;
  }

  // 重新录制前清掉上一次的音频与上传结果
  resetRecord(false);

  try {
    const stream = await recorder.start();
    recorderState.value = 'recording';
    startWaveform(stream);
    startTimer();
    if (mode.value === 'read') startTeleprompter();
  } catch (e: any) {
    recorderState.value = recorder.getState();
    const message = e?.name === 'NotAllowedError'
        ? '请允许浏览器使用麦克风'
        : e?.message || '无法启动录音，请检查设备';
    showToast(message);
  }
};

const pauseRecording = () => {
  if (!recorder.pause()) {
    showToast('当前浏览器不支持暂停，可继续录制或完成录制');
    return;
  }
  recorderState.value = 'paused';
  elapsedMs.value = recorder.getElapsedMs();
  clearTimer();
  pauseTeleprompter();
};

const resumeRecording = () => {
  if (!recorder.resume()) return;
  recorderState.value = 'recording';
  startTimer();
  resumeTeleprompter();
};

const stopRecording = async () => {
  if (!isActive.value) return;
  clearTimer();
  stopWaveform();
  pauseTeleprompter();
  uploading.value = true;
  try {
    const result = await recorder.stop();
    recorderState.value = 'stopped';
    elapsedMs.value = result.durationMs;

    let audioBlob = result.blob;
    try {
      audioBlob = await convertToWavBlob(result.blob);
    } catch (e) {
      console.warn('WAV 转换失败，使用原始录音格式：', e);
    }

    const extension = audioBlob.type === 'audio/wav'
        ? 'wav'
        : audioBlob.type.includes('mp4')
            ? 'm4a'
            : audioBlob.type.includes('ogg')
                ? 'ogg'
                : 'webm';
    const file = new File([audioBlob], `voice-${Date.now()}.${extension}`, {
      type: audioBlob.type || 'audio/webm',
    });
    recordedFile.value = file;
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = URL.createObjectURL(audioBlob);

    // 开始上传即落一条「上传中」稿件，刷新后稿件页还能看到状态并继续编辑
    await manuscriptFlow.saveDraft(3, true);
    const response = await videoStore.uploadVideo(file);
    if (!response?.objectKey) {
      throw new Error('上传失败，未获取到音频地址');
    }
    uploaded.value = true;
    // 只存对象路径（不含域名），发布/草稿接口入库时由服务端补成对外地址
    playUrl.value = response.objectKey;
    durationInMs.value = response.durationInSec
        ? Math.round(response.durationInSec * 1000)
        : result.durationMs;
    sizeInBytes.value = response.sizeInBytes || file.size;
    applyAutoText();
    // 上传完成转草稿，发布时复用同一条稿件
    await manuscriptFlow.saveDraft(2, true);
    showToast('录音上传成功');
  } catch (e: any) {
    recorder.cancel();
    recorderState.value = recorder.getState();
    recordedFile.value = null;
    uploaded.value = false;
    showToast(e?.message || '录音处理失败，请重试');
  } finally {
    uploading.value = false;
  }
};

/* ---------------- 发布信息 ---------------- */
const title = ref('');
const description = ref('');
const userEditedTitle = ref(false);
const userEditedDescription = ref(false);
const playUrl = ref('');
const durationInMs = ref(0);
const sizeInBytes = ref(0);

const formatNow = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(now.getMonth() + 1)}月${pad(now.getDate())}日 ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

const defaultTitleFor = (target: VoiceMode) => {
  if (target === 'note') return `声音小记 · ${formatNow()}`;
  if (target === 'read') return manuscript.value.replace(/\s+/g, '').slice(0, 20) || `朗读 · ${formatNow()}`;
  return `录音 · ${formatNow()}`;
};

const applyAutoText = () => {
  if (!userEditedTitle.value && !title.value) {
    title.value = defaultTitleFor(mode.value);
  }
  if (!userEditedDescription.value && !description.value && mode.value === 'read') {
    description.value = manuscript.value.replace(/\s+/g, ' ').slice(0, 200);
  }
};

const switchMode = async (next: VoiceMode) => {
  if (next === mode.value) return;
  if (isActive.value) {
    try {
      await showConfirmDialog({
        title: '切换创作方式',
        message: '切换后当前录音会被丢弃，确定继续吗？',
      });
    } catch (e) {
      return;
    }
    resetRecord(false);
  }
  mode.value = next;
  if (!userEditedTitle.value) {
    title.value = defaultTitleFor(next);
  }
};

const albums = ref<Album[]>([]);
const albumsLoaded = ref(false);
const selectedAlbum = ref<Album | null>(null);
const lastSelectedAlbumId = ref('');
const showAlbumPicker = ref(false);
const coverList = ref<any[]>([]);
const coverUrl = ref('');

/* ------------------------------ 稿件三态 ------------------------------ */
/** 把录音打包成稿件草稿字段，发布时复用同一条稿件 */
const buildDraft = (status: 2 | 3): MemberManuscriptDraft => ({
  status,
  title: (title.value.trim() || '录音').slice(0, 100),
  description: description.value.slice(0, 512),
  coverUrl: coverUrl.value || selectedAlbum.value?.coverUrl || '',
  playUrl: playUrl.value || '',
  fullHlsUrl: '',
  albumId: selectedAlbum.value?.id ?? null,
  albumName: selectedAlbum.value?.name || '',
  mediaType: 1,
  durationInMs: Math.round(durationInMs.value || 0),
});
// 注意：本页已有提词器文本变量 manuscript，这里用 manuscriptFlow 区分稿件发布流程
const manuscriptFlow = useManuscriptPublish(buildDraft);

const loadAlbums = async () => {
  try {
    const data = await albumStore.loadAlbums('0', 30);
    albums.value = Array.isArray(data) ? data : [];
  } catch (e) {
    albums.value = [];
  } finally {
    albumsLoaded.value = true;
  }
};

const initDefaultAlbum = async () => {
  const queryAlbumId = String(route.query.albumId || '');
  const localLast = localStorage.getItem(LAST_ALBUM_KEY) || '';
  let serverLast: Album | null = null;
  try {
    serverLast = await albumStore.queryLastSelected();
  } catch (e) {
    serverLast = null;
  }
  lastSelectedAlbumId.value = String(serverLast?.id || localLast || '');
  selectedAlbum.value = albums.value.find((a) => String(a.id) === queryAlbumId)
      || albums.value.find((a) => String(a.id) === lastSelectedAlbumId.value)
      || albums.value[0]
      || null;
};

const openAlbumPicker = () => {
  if (!albums.value.length) {
    showToast('还没有专辑，请先创建专辑');
    return;
  }
  showAlbumPicker.value = true;
};

const selectAlbum = (album: Album) => {
  selectedAlbum.value = album;
  showAlbumPicker.value = false;
};

const goCreateAlbum = () => {
  showAlbumPicker.value = false;
  router.push({name: Pages.albumCreate});
};

const afterReadCover = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  try {
    coverUrl.value = await videoStore.uploadCover(file);
  } catch (e) {
    showToast('封面上传失败');
  }
};

const canPublish = computed(() => !!playUrl.value && !!title.value.trim() && !!selectedAlbum.value);

const publish = async () => {
  if (!playUrl.value) {
    showToast('请先完成录制');
    return;
  }
  if (!title.value.trim()) {
    showToast('请填写标题');
    return;
  }
  if (!selectedAlbum.value) {
    showToast('请选择归属专辑');
    openAlbumPicker();
    return;
  }
  submitting.value = true;
  try {
    const album = selectedAlbum.value;
    // 统一走稿件三态：复用同一条稿件与作品，不再只建作品不留稿件
    await manuscriptFlow.publishWithManuscript({
      title: title.value.trim(),
      description: description.value,
      coverUrl: coverUrl.value || album.coverUrl || '',
      playUrl: playUrl.value,
      height: 0,
      width: 0,
      sizeInBytes: sizeInBytes.value,
      durationInMs: durationInMs.value,
      permissions: 0,
      albumId: String(album.id),
      albumName: album.name,
      mediaType: 1,
      tags: '',
    });
    localStorage.setItem(LAST_ALBUM_KEY, String(album.id));
    showToast('声音已发布');
    // 发布完回稿件页：三态都在同一处管理
    window.setTimeout(() => router.replace({name: Pages.manuscripts}), 600);
  } catch (e: any) {
    showToast(e?.message || '发布失败，请重试');
  } finally {
    submitting.value = false;
  }
};

const goBack = () => {
  // 用 vue-router 记录的上一页判断，而不是 window.history.length：
  // 后者含浏览器外部历史，新标签直接打开时也会 >1，back() 会退出应用到空白页
  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.replace({name: Pages.myAlbum});
};

onMounted(async () => {
  if (mode.value === 'note' && !userEditedTitle.value) {
    title.value = defaultTitleFor('note');
  }
  await loadAlbums();
  await initDefaultAlbum();
});

onUnmounted(() => {
  clearTimer();
  stopWaveform();
  pauseTeleprompter();
  if (isActive.value) recorder.cancel();
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
});
</script>

<style scoped lang="scss">
.voice-create {
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: 5rem;
  background: #f5f7fa;
}

.vc-switch {
  display: flex;
  gap: 0.35rem;
  margin: 0.6rem 0.6rem 0;
  padding: 0.25rem;
  border-radius: 0.8rem;
  background: #e8edf5;

  &__item {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    padding: 0.45rem 0.2rem;
    border: 0;
    border-radius: 0.6rem;
    background: transparent;
    font-size: 0.75rem;
    color: #5e6b7d;
    cursor: pointer;

    &.active {
      color: #2f7cf6;
      background: #fff;
      font-weight: 600;
      box-shadow: 0 1px 5px rgba(31, 43, 61, 0.08);
    }
  }
}

.vc-intro {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  margin: 0.6rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, #eef5ff 0%, #e4efff 100%);

  b {
    font-size: 0.9rem;
    color: #1f2b3d;
  }

  span {
    font-size: 0.7rem;
    color: #6b7789;
    line-height: 1.4;
  }
}

.vc-card {
  margin: 0.6rem;
  padding: 0.75rem 0.8rem;
  border-radius: 0.8rem;
  background: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  &__title {
    font-size: 0.85rem;
    font-weight: 600;
    color: #1f2b3d;
  }

  &__tools {
    display: flex;
    gap: 0.5rem;

    button {
      padding: 0;
      border: 0;
      background: transparent;
      color: #2f7cf6;
      font-size: 0.68rem;
      cursor: pointer;
    }
  }

  &__foot {
    display: flex;
    justify-content: space-between;
    margin-top: 0.35rem;
    font-size: 0.65rem;
    color: #9aa4b2;
  }
}

.vc-hidden-input {
  display: none;
}

.vc-tele {
  &__settings {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.68rem;
    color: #75808f;

    button {
      width: 1.5rem;
      height: 1.5rem;
      border: 1px solid #e4e8ef;
      border-radius: 0.4rem;
      background: #fff;
      color: #2f7cf6;
      cursor: pointer;
    }
  }

  &__speed {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.6rem;
    font-size: 0.68rem;
    color: #75808f;

    :deep(.van-slider) {
      flex: 1;
    }

    b {
      flex: none;
      color: #2f7cf6;
    }
  }

  &__viewport {
    height: 9rem;
    overflow-y: auto;
    padding: 0.6rem 0.7rem;
    border-radius: 0.6rem;
    background: #f8fafd;
    line-height: 1.8;
    color: #8791a1;
    scroll-behavior: auto;

    p {
      margin: 0 0 0.7rem;
      transition: color 0.2s ease;

      &.active {
        color: #1f2b3d;
        font-weight: 600;
      }
    }
  }

  &__progress {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.55rem;
    font-size: 0.65rem;
    color: #75808f;
  }

  &__bar {
    flex: 1;
    height: 0.25rem;
    border-radius: 999px;
    background: #e8edf5;
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      background: #2f7cf6;
    }
  }
}

.vc-note {
  &__hint {
    font-size: 0.66rem;
    color: #9aa4b2;
  }
}

.vc-recorder {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.6rem;

    b {
      font-size: 0.9rem;
      color: #1f2b3d;
    }
  }

  &__tip {
    margin: 0.4rem 0 0.7rem;
    font-size: 0.66rem;
    color: #9aa4b2;
  }

  &__buttons {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;

    :deep(.van-button) {
      flex: 1;
      min-width: 5.5rem;
      height: 2.2rem;
      font-size: 0.75rem;
    }
  }

  &__uploading {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.6rem;
    font-size: 0.7rem;
    color: #75808f;
  }
}

.vc-status {
  margin-left: 0.4rem;
  padding: 0.08rem 0.4rem;
  border-radius: 999px;
  font-size: 0.62rem;
  background: #f1f3f6;
  color: #75808f;

  &--recording {
    color: #d5493f;
    background: #fff0ee;
  }

  &--paused {
    color: #d8880a;
    background: #fff7e8;
  }

  &--stopped {
    color: #12a175;
    background: #eaf9f3;
  }
}

.vc-timer {
  font-size: 1.1rem;
  font-weight: 700;
  color: #1f2b3d;
  font-variant-numeric: tabular-nums;
}

.vc-wave {
  display: block;
  width: 100%;
  height: 4.2rem;
  border-radius: 0.6rem;
  background: #f5f9ff;
}

.vc-audio {
  display: block;
  width: 100%;
  margin-top: 0.7rem;
}

.vc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.7rem 0 0.35rem;
  font-size: 0.8rem;
  color: #333;
  cursor: pointer;

  &__value {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    max-width: 70%;
    font-size: 0.78rem;
    color: #333;

    img {
      width: 1.4rem;
      height: 1.4rem;
      border-radius: 0.25rem;
      object-fit: cover;
    }

    .van-icon {
      color: #ccc;
    }
  }

  &__placeholder {
    color: #bbb;
    font-size: 0.75rem;
  }
}

.vc-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0.4rem 0;
  padding: 0.45rem 0.6rem;
  border-radius: 0.5rem;
  background: #fff9f0;
  font-size: 0.7rem;
  color: #b26a00;
}

.vc-cover-uploader {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.7rem;
  border: 1px dashed #d9d9d9;
  border-radius: 0.5rem;
  font-size: 0.72rem;
  color: #888;
}

.vc-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.06);
}

.vc-picker {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem;
    border-bottom: 1px solid #f2f2f2;
    font-size: 0.9rem;
    font-weight: 600;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0.4rem 0.6rem 1rem;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.55rem 0.4rem;
    border-radius: 0.5rem;

    &.active {
      background: #fff5ec;
    }

    img {
      width: 2.4rem;
      height: 2.4rem;
      border-radius: 0.35rem;
      object-fit: cover;
      background: #eee;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.82rem;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    font-size: 0.66rem;
    color: #999;
  }

  &__check {
    color: #ee5b3f;
  }
}
</style>
