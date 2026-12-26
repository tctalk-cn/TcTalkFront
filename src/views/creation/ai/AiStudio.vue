<!-- AiStudio.vue 本地大模型 AI 创作工作台：封面生成 / 智能剪辑 / 音色画像 -->
<template>
  <div class="ai-studio">
    <van-nav-bar
        title="AI 创作工作台"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <div class="ai-hero">
      <p class="ai-hero__title">本地大模型，随时开工</p>
      <p class="ai-hero__desc">封面排版、精彩片段剪辑、声音画像与脚本，全部在本机完成</p>
    </div>

    <van-tabs v-model:active="activeTab" sticky offset-top="46" color="#2f7cf6" animated>
      <!-- 1. AI 封面生成 -->
      <van-tab title="AI 封面" name="cover">
        <div class="ai-panel">
          <div class="ai-field">
            <label class="ai-field__label">作品标题 <span class="req">*</span></label>
            <van-field
                v-model="coverForm.title"
                placeholder="输入书名或专辑标题，例如：深夜电台"
                maxlength="60"
                clearable
            />
          </div>
          <div class="ai-field">
            <label class="ai-field__label">作品简介（选填）</label>
            <van-field
                v-model="coverForm.description"
                type="textarea"
                rows="2"
                autosize
                placeholder="一句话介绍内容，帮助生成更贴切的封面文案"
                maxlength="160"
            />
          </div>
          <div class="ai-field">
            <label class="ai-field__label">期望风格（选填）</label>
            <div class="ai-chips">
              <span
                  v-for="s in styleOptions"
                  :key="s"
                  class="ai-chip"
                  :class="{active: coverForm.style === s}"
                  @click="coverForm.style = coverForm.style === s ? '' : s"
              >{{ s }}</span>
            </div>
          </div>
          <div class="ai-field">
            <label class="ai-field__label">出图方式</label>
            <div class="ai-chips">
              <span
                  class="ai-chip"
                  :class="{active: coverMode === 'ai'}"
                  @click="coverMode = 'ai'"
              >真实 AI 文生图（ComfyUI）</span>
              <span
                  class="ai-chip"
                  :class="{active: coverMode === 'fast'}"
                  @click="coverMode = 'fast'"
              >快速排版（Canvas）</span>
            </div>
            <p class="ai-tip ai-tip--compact">
              AI 模式用本机 ComfyUI 绘制 4 张插画背景，再由前端叠加清晰标题；约需数分钟，可稍后回来查看。
            </p>
          </div>

          <van-button
              type="primary"
              block
              round
              :loading="coverLoading"
              :loading-text="coverMode === 'ai' ? (coverMessage || 'ComfyUI 绘制中…') : '本地模型生成中…'"
              @click="onGenerateCovers"
          >{{ coverMode === 'ai' ? '生成 4 张 AI 插画封面' : '生成 4 张排版封面' }}</van-button>

          <van-progress
              v-if="coverLoading && coverMode === 'ai'"
              :percentage="coverProgress"
              :show-pivot="false"
              color="#2f7cf6"
              class="cover-progress"
          />
          <p v-if="coverError" class="ai-error">{{ coverError }}</p>
          <p v-if="coverMessage && !coverLoading" class="ai-tip ai-tip--compact">{{ coverMessage }}</p>

          <div v-if="covers.length" class="cover-grid">
            <div v-for="(item, index) in covers" :key="index" class="cover-card">
              <img class="cover-card__img" :src="coverImages[index]" :alt="item.style"/>
              <div class="cover-card__meta">
                <span class="cover-card__style">{{ item.style }}</span>
                <span class="cover-card__motif">{{ item.imageUrl ? 'AI 插画' : 'Canvas 排版' }}</span>
              </div>
              <div class="cover-card__actions">
                <van-button size="mini" plain type="primary" @click="downloadCover(index)">下载</van-button>
                <van-button
                    size="mini"
                    type="primary"
                    :loading="uploadingCover === index"
                    @click="onUseCover(index)"
                >用作封面</van-button>
              </div>
            </div>
          </div>
        </div>
      </van-tab>

      <!-- 2. AI 智能剪辑 -->
      <van-tab title="智能剪辑" name="clip">
        <div class="ai-panel">
          <div class="ai-tip">上传一段视频，用一句话告诉 AI 想剪什么，本机自动定位高能片段、配字幕并合成成片。</div>

          <div class="ai-field">
            <label class="ai-field__label">选择视频</label>
            <input
                ref="videoInput"
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
                class="ai-file-input"
                @change="onVideoSelected"
            />
            <p v-if="videoFile" class="ai-file-name">已选择：{{ videoFile.name }}（{{ formatSize(videoFile.size) }}）</p>
          </div>

          <div class="ai-field">
            <label class="ai-field__label">一句话需求</label>
            <van-field
                v-model="clipPrompt"
                type="textarea"
                rows="2"
                autosize
                placeholder="例如：剪出最燃的 3 段，台词要清楚"
                maxlength="100"
            />
          </div>

          <van-button
              type="primary"
              block
              round
              :loading="clipSubmitting"
              :disabled="!videoFile"
              loading-text="上传视频中…"
              @click="onSubmitClip"
          >开始智能剪辑</van-button>

          <p v-if="clipError" class="ai-error">{{ clipError }}</p>

          <div v-if="clipTask" class="clip-result">
            <div class="clip-result__head">
              <span class="clip-result__title">{{ clipTask.title || 'AI 智能剪辑' }}</span>
              <van-tag :type="clipTask.status === 'DONE' ? 'success' : (clipTask.status === 'FAILED' ? 'danger' : 'primary')">
                {{ statusText(clipTask.status) }}
              </van-tag>
            </div>
            <van-progress
                v-if="clipTask.status !== 'DONE' && clipTask.status !== 'FAILED'"
                :percentage="clipTask.progress"
                stroke-width="8"
            />
            <p class="clip-result__msg">{{ clipTask.message }}</p>

            <div v-if="clipTask.segments.length" class="seg-list">
              <p class="seg-list__title">选中片段</p>
              <div v-for="(seg, i) in clipTask.segments" :key="i" class="seg-item">
                <span class="seg-item__time">{{ formatSec(seg.startSec) }} - {{ formatSec(seg.endSec) }}</span>
                <span class="seg-item__text">{{ seg.subtitle }}</span>
              </div>
            </div>

            <template v-if="clipTask.status === 'DONE'">
              <video
                  class="clip-result__video"
                  :src="clipTask.resultUrl"
                  controls
                  playsinline
                  preload="metadata"
              />
              <div class="clip-result__actions">
                <van-button size="small" plain type="primary" :href="clipTask.resultUrl" download="ai-highlight.mp4">
                  下载成片
                </van-button>
                <van-button v-if="clipTask.srtUrl" size="small" plain :href="clipTask.srtUrl" download="subtitles.srt">
                  下载字幕
                </van-button>
              </div>
            </template>
          </div>
        </div>
      </van-tab>

      <!-- 3. AI 声音画像（声音克隆降级方案） -->
      <van-tab title="声音画像" name="voice">
        <div class="ai-panel">
          <van-notice-bar
              wrapable
              :scrollable="false"
              text="本机暂无声纹克隆与 TTS 模型：可分析音色特征、生成声音画像与有声书脚本，暂不提供真实音色复刻。"
          />

          <div class="ai-field">
            <label class="ai-field__label">上传声音样本（建议 10~30 秒清晰人声）</label>
            <input
                ref="audioInput"
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                class="ai-file-input"
                @change="onAudioSelected"
            />
            <p v-if="audioFile" class="ai-file-name">已选择：{{ audioFile.name }}（{{ formatSize(audioFile.size) }}）</p>
          </div>

          <div class="ai-field">
            <label class="ai-field__label">书名 / 朗读主题</label>
            <van-field v-model="voiceForm.bookTitle" placeholder="例如：深夜电台·第一集" maxlength="60" clearable/>
          </div>

          <div class="ai-field">
            <label class="ai-field__label">期望风格（选填）</label>
            <div class="ai-chips">
              <span
                  v-for="s in voiceStyles"
                  :key="s"
                  class="ai-chip"
                  :class="{active: voiceForm.style === s}"
                  @click="voiceForm.style = voiceForm.style === s ? '' : s"
              >{{ s }}</span>
            </div>
          </div>

          <van-button
              type="primary"
              block
              round
              :loading="voiceLoading"
              :disabled="!audioFile"
              loading-text="分析音色与生成脚本中…"
              @click="onAnalyzeVoice"
          >生成声音画像与脚本</van-button>

          <p v-if="voiceError" class="ai-error">{{ voiceError }}</p>

          <div v-if="voiceProfile" class="voice-result">
            <div class="voice-result__head">
              <span class="voice-result__nickname">{{ voiceProfile.nickname }}</span>
              <van-tag plain type="primary">非声纹克隆</van-tag>
            </div>
            <p class="voice-result__summary">{{ voiceProfile.summary }}</p>
            <div class="voice-tags">
              <span v-for="(tag, i) in voiceProfile.toneTags" :key="i" class="voice-tag">{{ tag }}</span>
            </div>
            <div class="voice-metrics">
              <div><span>时长</span><b>{{ formatSec(voiceProfile.durationSec) }}</b></div>
              <div><span>采样率</span><b>{{ voiceProfile.sampleRate }} Hz</b></div>
              <div><span>平均响度</span><b>{{ voiceProfile.meanVolumeDb.toFixed(1) }} dB</b></div>
              <div><span>估算语速</span><b>{{ voiceProfile.estimatedSpeechRate }} 字/分</b></div>
            </div>
            <div class="voice-script">
              <div class="voice-script__head">
                <span>有声书开篇脚本</span>
                <van-button size="mini" plain type="primary" @click="copyScript">复制</van-button>
              </div>
              <p class="voice-script__text">{{ voiceProfile.scriptText }}</p>
            </div>
            <p class="voice-notice">{{ voiceProfile.notice }}</p>
          </div>
        </div>
      </van-tab>
    </van-tabs>
  </div>
</template>

<script setup lang="ts">
import {onMounted, onUnmounted, reactive, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {showSuccessToast, showToast} from 'vant';
import {
  aiCoverImageUrl,
  analyzeAiVoice,
  generateAiCovers,
  getAiClipTask,
  getAiCoverTask,
  submitAiClip,
  submitAiCovers,
  uploadAiCover,
  type AiClipTask,
  type AiCoverProposal,
  type AiCoverTask,
  type AiVoiceProfile,
} from '@/api/creation/ai_creation_api.ts';

const router = useRouter();
const route = useRoute();

const activeTab = ref<string>('cover');
const styleOptions = ['不限', '暖阳手绘', '深夜霓虹', '清晨薄荷', '暮色星河'];
const voiceStyles = ['自然', '温柔', '沉稳', '明快', '磁性'];

// 封面生成
const coverForm = reactive({title: '', description: '', style: ''});
const coverMode = ref<'ai' | 'fast'>('ai');
const coverLoading = ref(false);
const coverError = ref('');
const coverProgress = ref(0);
const coverMessage = ref('');
const coverEngine = ref('');
const covers = ref<AiCoverProposal[]>([]);
const coverImages = ref<string[]>([]);
const uploadingCover = ref<number | null>(null);
let coverPollTimer: number | undefined;

// 智能剪辑
const videoInput = ref<HTMLInputElement | null>(null);
const videoFile = ref<File | null>(null);
const clipPrompt = ref('剪出最精彩的片段');
const clipSubmitting = ref(false);
const clipError = ref('');
const clipTask = ref<AiClipTask | null>(null);
let pollTimer: number | undefined;

// 声音画像
const audioInput = ref<HTMLInputElement | null>(null);
const audioFile = ref<File | null>(null);
const voiceForm = reactive({bookTitle: '', style: ''});
const voiceLoading = ref(false);
const voiceError = ref('');
const voiceProfile = ref<AiVoiceProfile | null>(null);

onMounted(() => {
  const tab = String(route.query.tab || 'cover');
  if (['cover', 'clip', 'voice'].includes(tab)) {
    activeTab.value = tab;
  }
});

onUnmounted(() => {
  if (pollTimer) window.clearInterval(pollTimer);
  if (coverPollTimer) window.clearInterval(coverPollTimer);
});

function goBack() {
  router.back();
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function statusText(status: AiClipTask['status']): string {
  return status === 'DONE' ? '已完成' : status === 'FAILED' ? '失败' : status === 'RUNNING' ? '剪辑中' : '排队中';
}

function onVideoSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  videoFile.value = input.files?.[0] || null;
  clipTask.value = null;
  clipError.value = '';
}

function onAudioSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  audioFile.value = input.files?.[0] || null;
  voiceProfile.value = null;
  voiceError.value = '';
}

async function onGenerateCovers() {
  if (!coverForm.title.trim()) {
    showToast('请先填写作品标题');
    return;
  }
  if (coverPollTimer) window.clearInterval(coverPollTimer);
  coverLoading.value = true;
  coverError.value = '';
  coverProgress.value = 0;
  coverMessage.value = '';
  coverEngine.value = '';
  const payload = {
    title: coverForm.title.trim(),
    description: coverForm.description.trim(),
    style: coverForm.style === '不限' ? '' : coverForm.style,
  };
  try {
    if (coverMode.value === 'fast') {
      coverMessage.value = '本地模型生成排版方案中…';
      const data = await generateAiCovers(payload);
      const taskId = '';
      covers.value = data;
      coverImages.value = await Promise.all(data.map((p) => renderCover(p, taskId, 0)));
      showSuccessToast('已生成 4 张排版封面');
      return;
    }
    const task = await submitAiCovers(payload);
    coverProgress.value = task.progress;
    coverMessage.value = task.message;
    const finished = await waitForCoverTask(task.taskId);
    covers.value = finished.proposals || [];
    coverEngine.value = finished.engine;
    coverMessage.value = finished.message;
    coverImages.value = await Promise.all(
      finished.proposals.map((p, i) => renderCover(p, finished.taskId, i)),
    );
    showSuccessToast('已生成 4 张封面');
  } catch (e: any) {
    coverError.value = e?.message || '封面生成失败，请稍后重试';
  } finally {
    coverLoading.value = false;
  }
}

/** 轮询 ComfyUI 文生图封面任务直到完成或失败，最长等待 12 分钟 */
function waitForCoverTask(taskId: string): Promise<AiCoverTask> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 12 * 60 * 1000;
    const tick = async () => {
      try {
        const task = await getAiCoverTask(taskId);
        coverProgress.value = task.progress;
        coverMessage.value = task.message;
        if (task.status === 'DONE') {
          window.clearInterval(coverPollTimer);
          resolve(task);
          return;
        }
        if (task.status === 'FAILED') {
          window.clearInterval(coverPollTimer);
          reject(new Error(task.message || '封面生成失败'));
          return;
        }
        if (Date.now() > deadline) {
          window.clearInterval(coverPollTimer);
          reject(new Error('AI 出图等待超时，请稍后重试或改用快速排版'));
        }
      } catch (e) {
        window.clearInterval(coverPollTimer);
        reject(e);
      }
    };
    void tick();
    coverPollTimer = window.setInterval(tick, 3000);
  });
}

/**
 * 合成 600x800 PNG 封面：优先加载 ComfyUI 真实插画作为背景，叠加暗角渐变保证文字可读，
 * 再由 Canvas 精准绘制角标/标题/副标题，避免 AI 直接生成中文出现错字；
 * 插画缺失或加载失败时降级为原 Canvas 渐变与几何装饰。
 */
async function renderCover(p: AiCoverProposal, taskId: string, index: number): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imageUrl = p.imageUrl || (taskId ? aiCoverImageUrl(taskId, index) : '');
  const aiImage = imageUrl ? await loadImage(imageUrl) : null;
  if (aiImage) {
    // 居中裁切铺满 3:4 画布，保持插画构图不变形
    const scale = Math.max(canvas.width / aiImage.width, canvas.height / aiImage.height);
    const w = aiImage.width * scale;
    const h = aiImage.height * scale;
    ctx.drawImage(aiImage, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    const shade = ctx.createLinearGradient(0, 0, 0, canvas.height);
    shade.addColorStop(0, 'rgba(12,16,28,0.42)');
    shade.addColorStop(0.45, 'rgba(12,16,28,0.08)');
    shade.addColorStop(1, 'rgba(12,16,28,0.78)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    p.textColor = '#ffffff';
  } else {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, p.bgFrom);
    grad.addColorStop(1, p.bgTo);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 装饰图形：用半透明几何元素撑起画面层次，避免纯色渐变过于单调
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = p.accent;
    if (p.motif === 'orbs') {
      [[480, 180, 150], [120, 660, 190], [520, 650, 90]].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (p.motif === 'rays') {
      ctx.translate(300, 300);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillRect(-12, -450, 24, 450);
      }
    } else if (p.motif === 'grid') {
      for (let x = 0; x < 600; x += 60) ctx.fillRect(x, 0, 2, 800);
      for (let y = 0; y < 800; y += 60) ctx.fillRect(0, y, 600, 2);
    } else {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 560 + i * 60);
        ctx.bezierCurveTo(180, 490 + i * 60, 420, 660 + i * 60, 600, 560 + i * 60);
        ctx.lineTo(600, 800);
        ctx.lineTo(0, 800);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 角标
  drawRoundedRect(ctx, 44, 48, Math.max(110, p.badge.length * 28 + 36), 48, 24, p.accent);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.badge, 62, 73);

  // 主标题：按宽度自动折行，最多 2 行
  ctx.fillStyle = p.textColor;
  ctx.font = 'bold 64px "Microsoft YaHei", sans-serif';
  ctx.textBaseline = 'top';
  const lines = wrapText(ctx, p.title, 512, 2);
  lines.forEach((line, i) => ctx.fillText(line, 44, 220 + i * 84));

  // 强调线 + 副标题
  ctx.fillStyle = p.accent;
  ctx.fillRect(44, 410, 76, 8);
  ctx.fillStyle = p.textColor;
  ctx.globalAlpha = 0.82;
  ctx.font = '28px "Microsoft YaHei", sans-serif';
  wrapText(ctx, p.subtitle, 512, 2).forEach((line, i) => ctx.fillText(line, 44, 446 + i * 42));
  ctx.globalAlpha = 1;

  // 底部关键词与风格名；AI 插画背景上改用半透明深色条保证白字可读
  ctx.fillStyle = p.accent;
  drawRoundedRect(ctx, 44, 690, 512, 66, 18,
    p.textColor === '#ffffff' ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.55)');
  ctx.fillStyle = p.textColor;
  ctx.font = '22px "Microsoft YaHei", sans-serif';
  ctx.fillText((p.keywords || []).join('  ·  ') || p.style, 66, 709);

  return canvas.toDataURL('image/png');
}

/** 加载 AI 插画；同源代理下不设置 crossOrigin 也可安全导出 Canvas */
function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRect(
    ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const result: string[] = [];
  let line = '';
  for (const char of text || '') {
    if (ctx.measureText(line + char).width > maxWidth && line) {
      result.push(line);
      line = char;
      if (result.length === maxLines - 1) break;
    } else {
      line += char;
    }
  }
  if (line && result.length < maxLines) result.push(line);
  return result;
}

function downloadCover(index: number) {
  const url = coverImages.value[index];
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = `${coverForm.title.trim() || '封面'}-${covers.value[index].style}.png`;
  a.click();
}

async function onUseCover(index: number) {
  const url = coverImages.value[index];
  if (!url) return;
  uploadingCover.value = index;
  try {
    const blob = await (await fetch(url)).blob();
    await uploadAiCover(blob);
    showSuccessToast('封面已上传，可在发布作品时选用');
  } catch (e: any) {
    showToast(e?.message || '上传封面失败');
  } finally {
    uploadingCover.value = null;
  }
}

async function onSubmitClip() {
  if (!videoFile.value) return;
  clipSubmitting.value = true;
  clipError.value = '';
  try {
    const task = await submitAiClip(videoFile.value, clipPrompt.value.trim());
    clipTask.value = task;
    startPoll(task.taskId);
    showSuccessToast('已提交，AI 正在分析精彩片段');
  } catch (e: any) {
    clipError.value = e?.message || '提交剪辑失败';
  } finally {
    clipSubmitting.value = false;
  }
}

function startPoll(taskId: string) {
  if (pollTimer) window.clearInterval(pollTimer);
  pollTimer = window.setInterval(async () => {
    try {
      const task = await getAiClipTask(taskId);
      clipTask.value = task;
      if (task.status === 'DONE' || task.status === 'FAILED') {
        window.clearInterval(pollTimer);
        pollTimer = undefined;
      }
    } catch (e: any) {
      clipError.value = e?.message || '查询剪辑进度失败';
    }
  }, 2000);
}

async function onAnalyzeVoice() {
  if (!audioFile.value) return;
  voiceLoading.value = true;
  voiceError.value = '';
  try {
    voiceProfile.value = await analyzeAiVoice({
      file: audioFile.value,
      bookTitle: voiceForm.bookTitle.trim(),
      style: voiceForm.style,
    });
    showSuccessToast('声音画像已生成');
  } catch (e: any) {
    voiceError.value = e?.message || '音色分析失败';
  } finally {
    voiceLoading.value = false;
  }
}

async function copyScript() {
  if (!voiceProfile.value?.scriptText) return;
  try {
    await navigator.clipboard.writeText(voiceProfile.value.scriptText);
    showSuccessToast('脚本已复制');
  } catch {
    showToast('复制失败，请手动选择文本');
  }
}
</script>

<style scoped lang="scss">
.ai-studio {
  min-height: 100vh;
  padding-bottom: 1.5rem;
  background: #f6f8fb;
}

.ai-hero {
  padding: 0.9rem 1rem 0.7rem;
  background: linear-gradient(140deg, #eaf1ff 0%, #f6efff 100%);

  &__title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__desc {
    margin: 0.25rem 0 0;
    font-size: 0.72rem;
    color: #6c7b93;
  }
}

.ai-panel {
  padding: 0.9rem;
}

.ai-field {
  margin-bottom: 0.85rem;

  &__label {
    display: block;
    margin-bottom: 0.35rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: #35435a;
  }

  .van-field {
    border: 1px solid #e3e8f0;
    border-radius: 0.55rem;
    padding: 0.45rem 0.6rem;
  }
}

.req {
  color: #ee5b3f;
}

.ai-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.ai-chip {
  padding: 0.28rem 0.7rem;
  border-radius: 999px;
  border: 1px solid #dce3ee;
  background: #fff;
  color: #53627a;
  font-size: 0.72rem;
  cursor: pointer;

  &.active {
    border-color: #2f7cf6;
    background: #eaf2ff;
    color: #2f7cf6;
    font-weight: 600;
  }
}

.ai-tip {
  margin-bottom: 0.85rem;
  padding: 0.55rem 0.7rem;
  border-radius: 0.55rem;
  background: #eef4ff;
  color: #4d6487;
  font-size: 0.72rem;
  line-height: 1.5;
}

.ai-tip--compact {
  margin: 0.45rem 0 0;
  padding: 0;
  background: transparent;
}

.cover-progress {
  margin-top: 0.55rem;
}

.ai-file-input {
  display: block;
  width: 100%;
  padding: 0.6rem;
  border: 1px dashed #b9c9e6;
  border-radius: 0.6rem;
  background: #fff;
  font-size: 0.75rem;
  color: #53627a;
}

.ai-file-name {
  margin: 0.35rem 0 0;
  font-size: 0.7rem;
  color: #2f7cf6;
  word-break: break-all;
}

.ai-error {
  margin: 0.6rem 0;
  padding: 0.5rem 0.65rem;
  border-radius: 0.5rem;
  background: #fff1ef;
  color: #d94835;
  font-size: 0.72rem;
}

.cover-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.6rem;
  margin-top: 0.9rem;
}

.cover-card {
  overflow: hidden;
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 43, 61, 0.06);

  &__img {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    object-fit: cover;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    padding: 0.4rem 0.5rem 0.1rem;
    font-size: 0.68rem;
    color: #5d6a7e;
  }

  &__actions {
    display: flex;
    gap: 0.35rem;
    padding: 0.35rem 0.5rem 0.5rem;
  }
}

.clip-result,
.voice-result {
  margin-top: 0.9rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 43, 61, 0.06);
}

.clip-result {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
  }

  &__title {
    font-size: 0.85rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__msg {
    margin: 0.45rem 0 0;
    font-size: 0.72rem;
    color: #7b889c;
  }

  &__video {
    display: block;
    width: 100%;
    margin-top: 0.65rem;
    border-radius: 0.5rem;
    background: #111;
  }

  &__actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.65rem;
  }
}

.seg-list {
  margin-top: 0.65rem;

  &__title {
    margin: 0 0 0.3rem;
    font-size: 0.74rem;
    font-weight: 600;
    color: #35435a;
  }
}

.seg-item {
  display: flex;
  gap: 0.5rem;
  padding: 0.3rem 0;
  border-bottom: 1px solid #f0f2f7;
  font-size: 0.72rem;
  color: #5d6a7e;

  &__time {
    flex-shrink: 0;
    color: #2f7cf6;
    font-variant-numeric: tabular-nums;
  }
}

.voice-result {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__nickname {
    font-size: 0.95rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__summary {
    margin: 0.4rem 0 0.6rem;
    font-size: 0.75rem;
    line-height: 1.5;
    color: #5d6a7e;
  }
}

.voice-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.voice-tag {
  padding: 0.16rem 0.55rem;
  border-radius: 999px;
  background: #eaf2ff;
  color: #2f7cf6;
  font-size: 0.68rem;
}

.voice-metrics {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.45rem;
  margin-top: 0.75rem;

  div {
    display: flex;
    justify-content: space-between;
    padding: 0.4rem 0.55rem;
    border-radius: 0.45rem;
    background: #f6f8fb;
    font-size: 0.7rem;
    color: #7b889c;
  }

  b {
    color: #35435a;
  }
}

.voice-script {
  margin-top: 0.75rem;

  &__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.76rem;
    font-weight: 600;
    color: #35435a;
  }

  &__text {
    margin: 0.4rem 0 0;
    padding: 0.6rem;
    border-radius: 0.5rem;
    background: #fafbfe;
    font-size: 0.74rem;
    line-height: 1.7;
    color: #4d5a70;
    white-space: pre-wrap;
  }
}

.voice-notice {
  margin: 0.65rem 0 0;
  font-size: 0.68rem;
  line-height: 1.5;
  color: #9a6a2c;
}
</style>
