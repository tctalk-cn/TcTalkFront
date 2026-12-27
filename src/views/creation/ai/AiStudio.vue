<!-- AiStudio.vue 本地大模型 AI 创作工作台：封面生成 / 智能剪辑 / 音色画像 -->
<template>
  <div class="ai-studio">
    <!-- 顶栏是全页唯一一块大面积品牌色：只留一条 46px 的橙条，正文回到浅底，
         避免"橙条 + 橙色大 banner"两层色块叠在一起显重 -->
    <van-nav-bar
        title="AI 创作工作台"
        left-arrow
        fixed
        placeholder
        class="studio-nav"
        @click-left="goBack"
    />

    <div class="ai-hero">
      <p class="ai-hero__title">本地大模型，随时开工</p>
      <p class="ai-hero__desc">封面排版、精彩片段剪辑、声音画像与脚本，全部在本机完成</p>
    </div>

    <van-tabs v-model:active="activeTab" sticky offset-top="46" color="#ee5b3f" animated>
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
                  :class="{active: (coverForm.style || '不限') === s}"
                  @click="selectCoverStyle(s)"
              >{{ s }}</span>
            </div>
            <p class="ai-tip ai-tip--compact">
              选定后 4 张方案统一按这个画风出图；不想被框住就留「不限」，让 4 张各走一种情绪。
            </p>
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
              AI 模式分两步：先生成 4 个具体场景供你挑选/修改，确认后再由本机 ComfyUI 逐张绘制，
              每张约数十秒；只画出你选中的场景，标题由前端叠加。
            </p>
          </div>

          <!-- 出图能力预检：ComfyUI 没起时先说明「这次只会得到排版封面」，别让用户以为是提示词不行 -->
          <div v-if="coverMode === 'ai' && coverEngineReason" class="engine-warn">
            <p class="engine-warn__text">
              绘图服务未就绪：{{ coverEngineReason }}。现在生成只会得到排版封面，画面里不会有插画。
            </p>
            <div class="engine-warn__actions">
              <span class="engine-warn__how">启动 D:/ComfyUI/启动ComfyUI.bat 后点右侧重新检测</span>
              <span
                  class="engine-warn__retry"
                  :class="{loading: coverCapabilityChecking}"
                  @click="refreshCoverCapability"
              >{{ coverCapabilityChecking ? '检测中…' : '重新检测' }}</span>
            </div>
          </div>

          <!-- 快速排版：一步生成 4 张 Canvas 封面 -->
          <van-button
              v-if="coverMode === 'fast'"
              type="primary"
              block
              round
              :loading="coverLoading"
              loading-text="本地模型生成中…"
              @click="onGenerateFastCovers"
          >生成 4 张排版封面</van-button>

          <!-- 真实 AI 出图：两步式，先把用户情绪拆成具体场景让人挑/改，再按确认的场景出图 -->
          <template v-else>
            <!-- 空态：只留一个主 CTA，不堆说明 -->
            <div v-if="!sceneDrafts.length" class="step-cta">
              <van-button
                  type="primary"
                  block
                  round
                  :loading="sceneLoading"
                  loading-text="正在拆解画面…"
                  @click="onDraftScenes(false)"
              >生成场景方案</van-button>
              <p class="step-cta__sub">先把一句话拆成 4 个具体画面，选好再出图，比直接出图更像</p>
            </div>

            <div v-else class="scene-panel">
              <div class="scene-panel__head">
                <span class="scene-panel__title">选择要出图的场景</span>
                <span class="scene-panel__count">{{ sceneSelected.length }} / {{ sceneDrafts.length }}</span>
              </div>

              <div class="scene-list">
                <div
                    v-for="(item, index) in sceneDrafts"
                    :key="index"
                    class="scene-item"
                    :class="{active: sceneSelected.includes(index)}"
                    @click="toggleScene(index)"
                >
                  <!-- 缩略图不铺原色（深夜霓虹类配色接近黑），只留淡色底 + 序号 + 场景名 -->
                  <div class="scene-item__thumb" :style="sceneThumbStyle(item)">
                    <span class="scene-item__thumb-no">{{ String(index + 1).padStart(2, '0') }}</span>
                    <span class="scene-item__thumb-name">{{ item.title }}</span>
                  </div>
                  <div class="scene-item__main">
                    <p class="scene-item__text">{{ item.imageScene || '（该方案暂无画面描述，点右侧编辑补充）' }}</p>
                    <div class="scene-item__foot">
                      <span class="scene-item__tag">{{ item.style }}</span>
                      <span v-if="item.mood" class="scene-item__tag">{{ item.mood }}</span>
                      <span class="scene-item__edit" @click.stop="openSceneEditor(index)">编辑画面</span>
                    </div>
                  </div>
                  <span class="scene-item__pick" :class="{on: sceneSelected.includes(index)}"></span>
                </div>
              </div>

              <div class="scene-panel__actions">
                <van-button
                    size="small"
                    round
                    plain
                    class="scene-panel__refresh"
                    :disabled="coverLoading"
                    @click="onDraftScenes(true)"
                >换一批</van-button>
                <van-button
                    type="primary"
                    round
                    class="scene-panel__go"
                    :loading="coverLoading"
                    loading-text="绘制中…"
                    :disabled="!sceneSelected.length"
                    @click="onGenerateFromScenes"
                >生成 {{ sceneSelected.length }} 张插画</van-button>
              </div>

              <div v-if="coverLoading" class="scene-progress">
                <p class="scene-progress__msg">{{ coverMessage || '正在准备出图…' }}</p>
                <van-progress :percentage="coverProgress" :show-pivot="false" stroke-width="6" color="#ee5b3f"/>
              </div>
              <p v-else-if="coverMessage" class="ai-tip ai-tip--compact">{{ coverMessage }}</p>
            </div>
          </template>

          <p v-if="coverError" class="ai-error">{{ coverError }}</p>

          <p v-if="coverImageBroken" class="ai-tip ai-tip--warn">
            AI 插画已经画好了，但图片没取回来（识别为未登录或图片接口报错），当前展示的是渐变兜底封面。
            刷新登录态后重新出图即可看到真实插画。
          </p>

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

          <!-- 出图只是半成品：这里把"接下来做什么"写成三步，避免用户对着 4 张图不知道往下点 -->
          <div v-if="covers.length" class="cover-next">
            <p class="cover-next__title">下一步</p>
            <p class="cover-next__desc">
              ① 挑一张点「用作封面」，存进你的素材库<br/>
              ② 跳转后补上作品标题，选择音频/视频文件<br/>
              ③ 保存草稿，或直接发布
            </p>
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

    <!-- 弹层必须放在 van-tabs 之外：animated 的 tabs 会给内容轨道加 transform，
         而 transform 会成为 fixed 后代的包含块并被内容轨道裁剪，
         弹层被裁成半屏、说明文字和「保存」被切掉就是这个原因 -->
    <van-popup v-model:show="sceneEditorVisible" position="bottom" round>
      <div class="scene-editor">
        <p class="scene-editor__title">修改场景画面</p>
        <van-field
            v-model="sceneEditorText"
            type="textarea"
            rows="3"
            autosize
            maxlength="120"
            placeholder="写清主体、环境、光线，例如：橘猫蜷在旧木箱上，午后斜阳落在毛发"
        />
        <p class="ai-tip ai-tip--compact">
          越具体越准：只写「一只流浪的猫」这种泛词，模型只能自己发挥，出来的图往往不像。
        </p>
        <div class="scene-editor__actions">
          <van-button plain round @click="sceneEditorVisible = false">取消</van-button>
          <van-button type="primary" round @click="applySceneEdit">保存</van-button>
        </div>
      </div>
    </van-popup>

    <!-- 封面已存进素材库后的下一步：直接带着封面去上传页，不用用户自己回忆入口 -->
    <van-popup v-model:show="usedCoverPopup" position="bottom" round>
      <div class="cover-use">
        <p class="cover-use__title">封面已存进素材库</p>
        <p class="cover-use__desc">下一步去上传页：封面已帮你填好，只需补作品标题并选择文件。</p>
        <van-button type="primary" block round @click="goPublishWithCover('audio')">去做音频作品</van-button>
        <van-button class="cover-use__second" plain block round @click="goPublishWithCover('video')">去做视频作品</van-button>
        <div class="cover-use__links">
          <span @click="copyUsedCover">复制封面地址</span>
          <span @click="downloadCover(usedCoverIndex)">下载到本地</span>
          <span @click="usedCoverPopup = false">先放着</span>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, onUnmounted, reactive, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {showSuccessToast, showToast} from 'vant';
import {
  analyzeAiVoice,
  generateAiCovers,
  getAiClipTask,
  getAiCoverCapability,
  submitAiClip,
  submitAiCovers,
  uploadAiCover,
  type AiClipTask,
  type AiCoverProposal,
  type AiVoiceProfile,
} from '@/api/creation/ai_creation_api.ts';
// 封面的 Canvas 合成与出图轮询抽到 utils：上传页的「AI 生成」弹层用的是同一套
import {
  AI_COVER_STYLES,
  renderAiCover,
  softenHex,
  waitAiCoverTask,
} from '@/utils/ai_cover_render.ts';

const router = useRouter();
const route = useRoute();

const activeTab = ref<string>('cover');
// 风格预设（含「不限」）与后端 styleHint() 的中文关键词一一对应，见 utils/ai_cover_render.ts
const styleOptions = AI_COVER_STYLES;
const voiceStyles = ['自然', '温柔', '沉稳', '明快', '磁性'];

// 封面生成
const coverForm = reactive({title: '', description: '', style: ''});
/**
 * 选择封面风格标签。
 * 「不限」等于不指定风格：必须清成空串，否则会被后端当成风格词命中兜底的极简编辑风，
 * 4 张方案全变成同一种画面（用户感知为"换了风格没区别"）。再点一次已选中的标签视为取消。
 */
function selectCoverStyle(s: string) {
  const target = s === '不限' ? '' : s;
  coverForm.style = coverForm.style === target ? '' : target;
}
const coverMode = ref<'ai' | 'fast'>('ai');
const coverLoading = ref(false);
const coverError = ref('');
const coverProgress = ref(0);
const coverMessage = ref('');
const coverEngine = ref('');
const covers = ref<AiCoverProposal[]>([]);
const coverImages = ref<string[]>([]);
const uploadingCover = ref<number | null>(null);
/** 插画已生成但取图失败（网关鉴权/网络），用于提示而不是静默降级成渐变 */
const coverImageBroken = ref(false);
/** 第一步产出的场景草稿（后端 /covers），是用户可挑选、可编辑的中间产物 */
const sceneDrafts = ref<AiCoverProposal[]>([]);
/** 勾选的场景下标，默认全选，用户可只留想要的几个 */
const sceneSelected = ref<number[]>([]);
/** 「用作封面」上传成功后拿到的封面地址，用于去上传页预填 / 复制 */
const usedCoverUrl = ref('');
/** 本次用作封面的候选下标，供"下载到本地"复用 */
const usedCoverIndex = ref(-1);
/** 封面落库后的下一步引导弹层 */
const usedCoverPopup = ref(false);
const sceneLoading = ref(false);
const sceneEditorVisible = ref(false);
const sceneEditorText = ref('');
const sceneEditorIndex = ref(-1);
/** 出图轮询的取消句柄：页面卸载时 abort，避免离开后还每秒打一次任务查询 */
let coverPollAbort: AbortController | undefined;
/**
 * 出图能力探活结果（空串 = 可以正常出插画）。
 *
 * <p>本机 ComfyUI 没启动时后端不会报错，而是静默降级成 Canvas 排版封面（磁盘上连 PNG 都没有），
 * 用户看到的只是「一张没插画的封面」，很难联想到是绘图服务没起。所以在点生成之前就把原因写出来。</p>
 */
const coverEngineReason = ref('');
const coverCapabilityChecking = ref(false);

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
  void refreshCoverCapability();
});

/**
 * 探活本机文生图能力，把「现在生成会不会有插画」提前告诉用户。
 * 失败（接口不可达等）不提示：不能让探活本身挡住出图主流程。
 */
async function refreshCoverCapability() {
  if (coverCapabilityChecking.value) return;
  coverCapabilityChecking.value = true;
  try {
    const capability = await getAiCoverCapability();
    coverEngineReason.value = capability.ready ? '' : (capability.reason || '绘图服务未就绪');
  } catch {
    coverEngineReason.value = '';
  } finally {
    coverCapabilityChecking.value = false;
  }
}

onUnmounted(() => {
  if (pollTimer) window.clearInterval(pollTimer);
  coverPollAbort?.abort();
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

/** 统一的请求体：标题必填，风格"不限"转为空串让后端自由发挥 */
function coverPayload() {
  return {
    title: coverForm.title.trim(),
    description: coverForm.description.trim(),
    style: coverForm.style === '不限' ? '' : coverForm.style,
  };
}

/** 直接出 4 张 Canvas 排版封面（不调 ComfyUI） */
async function onGenerateFastCovers() {
  if (!coverForm.title.trim()) {
    showToast('请先填写作品标题');
    return;
  }
  resetCoverResult();
  try {
    coverMessage.value = '本地模型生成排版方案中…';
    const data = await generateAiCovers(coverPayload());
    covers.value = data;
    const rendered = await Promise.all(data.map((p) => renderAiCover(p, '', 0)));
    coverImages.value = rendered.map((r) => r.url);
    showSuccessToast('已生成 ' + data.length + ' 张排版封面');
  } catch (e: any) {
    coverError.value = e?.message || '封面生成失败，请稍后重试';
  } finally {
    coverLoading.value = false;
  }
}

/**
 * 第一步：生成场景草稿。
 * 后端这个接口不碰 ComfyUI，只让文本模型把标题/简介（往往是情绪抒发）翻译成具象画面，
 * 所以可以反复点、也可以"换一批"——成本远低于直接出图。
 */
async function onDraftScenes(refresh: boolean) {
  if (!coverForm.title.trim()) {
    showToast('请先填写作品标题');
    return;
  }
  if (sceneLoading.value) return;
  sceneLoading.value = true;
  coverError.value = '';
  if (refresh) coverMessage.value = '正在换一批场景…';
  try {
    const data = await generateAiCovers({...coverPayload(), refresh});
    sceneDrafts.value = data;
    // 默认全选：用户不操作也能一键继续，但随时可以取消或改文字
    sceneSelected.value = data.map((_, i) => i);
    if (refresh) showSuccessToast('已换一批场景');
  } catch (e: any) {
    coverError.value = e?.message || '场景方案生成失败，请稍后重试';
  } finally {
    sceneLoading.value = false;
  }
}

function toggleScene(index: number) {
  const pos = sceneSelected.value.indexOf(index);
  if (pos >= 0) {
    sceneSelected.value.splice(pos, 1);
  } else {
    sceneSelected.value.push(index);
  }
}

/**
 * 场景卡缩略图：淡化的方案配色（近黑色系直接铺会像一块黑砖，见 softenHex），
 * 只用来区分 4 个方案，不承载信息。
 */
function sceneThumbStyle(item: AiCoverProposal) {
  return {
    background: `linear-gradient(160deg, ${softenHex(item.bgFrom, '#f6e6df')} 0%, ${softenHex(item.bgTo, '#e6cfc4')} 100%)`,
  };
}

function openSceneEditor(index: number) {
  sceneEditorIndex.value = index;
  sceneEditorText.value = sceneDrafts.value[index]?.imageScene || '';
  sceneEditorVisible.value = true;
}

/** 保存用户手改的场景：只改本地草稿，等第二步提交时由后端再过一遍清洗与具象度校验 */
function applySceneEdit() {
  const text = sceneEditorText.value.trim();
  if (!text) {
    showToast('场景描述不能为空');
    return;
  }
  if (text.length < 6) {
    showToast('再具体一点：补上主体、环境或光线');
    return;
  }
  const index = sceneEditorIndex.value;
  if (index >= 0 && sceneDrafts.value[index]) {
    sceneDrafts.value[index] = {...sceneDrafts.value[index], imageScene: text};
    if (!sceneSelected.value.includes(index)) {
      sceneSelected.value.push(index);
    }
  }
  sceneEditorVisible.value = false;
}

/**
 * 第二步：按用户确认的场景出图。
 * 把选中的场景随请求带给后端，后端跳过文本模型直接进 ComfyUI，出图张数=选中张数。
 */
async function onGenerateFromScenes() {
  if (!coverForm.title.trim()) {
    showToast('请先填写作品标题');
    return;
  }
  const scenes = sceneSelected.value
    .map((i) => sceneDrafts.value[i])
    .filter((item): item is AiCoverProposal => !!item);
  if (!scenes.length) {
    showToast('请至少选择一个场景');
    return;
  }
  resetCoverResult();
  try {
    const task = await submitAiCovers({...coverPayload(), scenes});
    coverProgress.value = task.progress;
    coverMessage.value = task.message;
    const finished = await waitAiCoverTask(task.taskId, (p) => {
      coverProgress.value = p.progress;
      coverMessage.value = p.message;
    }, coverPollAbort?.signal);
    covers.value = finished.proposals || [];
    coverEngine.value = finished.engine;
    coverMessage.value = finished.message;
    const rendered = await Promise.all(
      (finished.proposals || []).map((p, i) => renderAiCover(p, finished.taskId, i)),
    );
    // 插画该有却取不回来（网关鉴权/网络）时必须让用户看见原因，否则只会以为"AI 画的没有猫"
    if (rendered.some((r) => r.imageMissing)) coverImageBroken.value = true;
    coverImages.value = rendered.map((r) => r.url);
    showSuccessToast('已生成 ' + covers.value.length + ' 张封面');
  } catch (e: any) {
    coverError.value = e?.message || '封面生成失败，请稍后重试';
  } finally {
    coverLoading.value = false;
  }
}

/** 重置出图相关状态（不动场景草稿，用户改完场景想再出一次时草稿还在） */
function resetCoverResult() {
  // 上一轮轮询要停掉，否则用户重新出图后旧任务还会继续改写进度条
  coverPollAbort?.abort();
  coverPollAbort = new AbortController();
  coverLoading.value = true;
  coverError.value = '';
  coverProgress.value = 0;
  coverMessage.value = '';
  coverEngine.value = '';
  coverImageBroken.value = false;
}

function downloadCover(index: number) {
  const url = coverImages.value[index];
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = `${coverForm.title.trim() || '封面'}-${covers.value[index].style}.png`;
  a.click();
}

/**
 * 把某张候选封面存进封面桶，并直接给出"下一步"入口。
 *
 * <p>只弹一句"已上传"没有去处，用户不知道拿它干什么；这里把落地页（上传作品页）直接带上去，
 * 封面通过 query 预填，用户只需补标题和文件。</p>
 *
 * @param index 候选封面下标
 */
async function onUseCover(index: number) {
  const url = coverImages.value[index];
  if (!url) return;
  uploadingCover.value = index;
  try {
    const blob = await (await fetch(url)).blob();
    usedCoverUrl.value = await uploadAiCover(blob);
    usedCoverIndex.value = index;
    usedCoverPopup.value = true;
  } catch (e: any) {
    showToast(e?.message || '上传封面失败');
  } finally {
    uploadingCover.value = null;
  }
}

/** 带着已上传的封面去上传作品页：音频/视频两种入口都由用户自己选，不替用户猜 */
function goPublishWithCover(type: 'audio' | 'video') {
  usedCoverPopup.value = false;
  router.push({
    path: '/creative/quickUpload',
    query: {type, coverUrl: usedCoverUrl.value},
  });
}

async function copyUsedCover() {
  if (!usedCoverUrl.value) return;
  try {
    await navigator.clipboard.writeText(usedCoverUrl.value);
    showSuccessToast('封面地址已复制');
  } catch {
    showToast('复制失败，请长按图片另存');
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

  /* 顶栏是全页唯一的品牌色块：小面积、有渐变的橙条 + 白色标题，
     正文全部回到浅底白卡，避免两块橙色大面积相邻显闷。
     注意 vant 4 已删掉 custom-class，这里用普通 class 透传到根节点，否则样式不生效 */
  :deep(.studio-nav) {
    --van-nav-bar-background: transparent;
    --van-nav-bar-icon-color: #fff;
    --van-nav-bar-text-color: #fff;
    --van-nav-bar-title-text-color: #fff;

    background: linear-gradient(100deg, #f2704c 0%, #ee5b3f 60%, #e5543a 100%);
    box-shadow: 0 1px 8px rgba(238, 91, 63, 0.22);

    .van-icon {
      color: #fff;
    }

    &::after {
      border-bottom-color: transparent;
    }
  }
}

/* 介绍区不再自己铺橙色，只留一句强调 + 一行说明，左侧一根品牌色竖条点题 */
.ai-hero {
  position: relative;
  padding: 0.85rem 1rem 0.7rem 1.35rem;

  &::before {
    content: '';
    position: absolute;
    top: 0.95rem;
    left: 0.95rem;
    width: 3px;
    height: 2.15rem;
    border-radius: 999px;
    background: linear-gradient(180deg, #f2704c, #ee5b3f);
  }

  &__title {
    margin: 0;
    font-size: 0.98rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__desc {
    margin: 0.22rem 0 0;
    font-size: 0.72rem;
    line-height: 1.5;
    color: #7b8798;
  }
}

.ai-panel {
  padding: 0.7rem 0.75rem 0;
}

/* 每个设置项一张白卡：比"标签 + 输入框各自漂在灰底上"更整齐 */
.ai-field {
  margin-bottom: 0.6rem;
  padding: 0.7rem 0.75rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 1px 6px rgba(31, 43, 61, 0.05);

  &__label {
    display: block;
    margin-bottom: 0.4rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: #35435a;
  }

  .van-field {
    padding: 0.5rem 0.6rem;
    border: 0;
    border-radius: 0.55rem;
    background: #f7f8fb;
  }

  /* vant 的 .van-field__body 只有 display:flex、没有 flex:1，
     导致里面的 textarea 退回 cols=20 的固有宽度（约 157px），
     文字被折成三行短句、右侧还被裁掉。这里让 body 撑满、control 收满 */
  .van-field__body {
    display: block;
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
  }

  .van-field__control {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    max-width: 100%;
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
  padding: 0.3rem 0.72rem;
  border-radius: 999px;
  border: 1px solid #e7eaf0;
  background: #f7f8fb;
  color: #53627a;
  font-size: 0.72rem;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, color 0.15s;

  &.active {
    border-color: #ee5b3f;
    background: #fff2ee;
    color: #ee5b3f;
    font-weight: 600;
  }
}

.ai-tip {
  margin-bottom: 0.6rem;
  padding: 0.55rem 0.7rem;
  border-radius: 0.55rem;
  background: #f8f5f3;
  color: #7a6a62;
  font-size: 0.72rem;
  line-height: 1.5;
}

.ai-tip--compact {
  margin: 0.45rem 0 0;
  padding: 0;
  background: transparent;
}

/* 插画取图失败等需要用户知晓的降级，用暖色区分于普通提示 */
.ai-tip--warn {
  background: #fff3ec;
  color: #c2410c;
}

/* 出图能力预检：说明「为什么这次没有插画」以及怎么恢复，右侧给一个可点的重新检测 */
.engine-warn {
  margin-bottom: 0.6rem;
  padding: 0.6rem 0.7rem;
  border: 1px solid rgba(238, 91, 63, 0.25);
  border-radius: 0.6rem;
  background: #fff6f2;

  &__text {
    margin: 0;
    color: #b3421f;
    font-size: 0.72rem;
    line-height: 1.5;
  }

  &__actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.4rem;
  }

  &__how {
    flex: 1;
    min-width: 0;
    color: #9b8478;
    font-size: 0.66rem;
    line-height: 1.4;
  }

  &__retry {
    flex: none;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.1);
    color: #ee5b3f;
    font-size: 0.68rem;

    &.loading {
      opacity: 0.6;
    }
  }
}

.cover-progress {
  margin-top: 0.55rem;
}

/* 两步式出图：空态 CTA */
.step-cta {
  padding: 0.85rem 0.75rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 1px 6px rgba(31, 43, 61, 0.05);

  &__sub {
    margin: 0.5rem 0 0;
    color: #8a97ab;
    font-size: 0.68rem;
    line-height: 1.5;
    text-align: center;
  }
}

/* 场景草稿面板：头部计数 + 竖排卡片 + 底部固定操作条 */
.scene-panel {
  padding: 0.75rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 1px 6px rgba(31, 43, 61, 0.05);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.55rem;
  }

  &__title {
    font-size: 0.78rem;
    font-weight: 600;
    color: #35435a;
  }

  &__count {
    font-size: 0.7rem;
    color: #9aa6b8;
    font-variant-numeric: tabular-nums;
  }

  &__actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  &__refresh {
    flex: 0 0 auto;
    padding: 0 0.9rem;
  }

  &__go {
    flex: 1;
  }
}

.scene-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.scene-item {
  position: relative;
  display: flex;
  gap: 0.6rem;
  padding: 0.5rem 1.9rem 0.5rem 0.5rem;
  border: 1px solid #eff1f5;
  border-radius: 0.7rem;
  background: #fff;
  transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
  cursor: pointer;

  &.active {
    border-color: rgba(238, 91, 63, 0.55);
    background: #fffaf8;
    box-shadow: 0 2px 10px rgba(238, 91, 63, 0.1);
  }

  /* 缩略图占位：淡染色底 + 序号 + 场景名，避免深色方案色铺成一块黑砖 */
  &__thumb {
    display: flex;
    flex: 0 0 3.9rem;
    height: 5.2rem;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.3rem 0.35rem;
    overflow: hidden;
    border-radius: 0.55rem;
    box-shadow: inset 0 0 0 1px rgba(31, 43, 61, 0.04);
  }

  &__thumb-no {
    font-size: 1.15rem;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    color: rgba(238, 91, 63, 0.5);
    font-variant-numeric: tabular-nums;
  }

  &__thumb-name {
    display: -webkit-box;
    overflow: hidden;
    color: #6d5a51;
    font-size: 0.6rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  &__main {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    justify-content: space-between;
  }

  /* 画面描述只露 2 行，避免 4 张长描述把页面撑成一条长卷 */
  &__text {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    color: #35435a;
    font-size: 0.74rem;
    line-height: 1.45;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.35rem;
  }

  &__tag {
    max-width: 5rem;
    padding: 0.05rem 0.38rem;
    overflow: hidden;
    border-radius: 999px;
    background: #f4f6fa;
    color: #7b8798;
    font-size: 0.6rem;
    line-height: 1.5;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__edit {
    margin-left: auto;
    color: #ee5b3f;
    font-size: 0.66rem;
    font-weight: 600;
    white-space: nowrap;

    &::after {
      content: '›';
      margin-left: 0.1rem;
    }
  }

  /* 选中态圆点：空心表示未选，选中后填充并画出对勾 */
  &__pick {
    position: absolute;
    top: 0.55rem;
    right: 0.55rem;
    width: 1.05rem;
    height: 1.05rem;
    border: 1.5px solid #d7dee9;
    border-radius: 50%;
    background: #fff;
    box-sizing: border-box;

    &.on {
      border-color: #ee5b3f;
      background: #ee5b3f;

      &::after {
        content: '';
        position: absolute;
        top: 0.14rem;
        left: 0.32rem;
        width: 0.28rem;
        height: 0.5rem;
        border: solid #fff;
        border-width: 0 1.5px 1.5px 0;
        transform: rotate(45deg);
      }
    }
  }
}

.scene-progress {
  margin-top: 0.7rem;

  &__msg {
    margin: 0 0 0.3rem;
    color: #7b8798;
    font-size: 0.68rem;
    line-height: 1.4;
  }
}

/* 编辑画面弹层：textarea 在 flex 里默认按 min-content 撑宽（cols=20），
   会把弹层内容顶出屏幕，导致说明文字和「保存」被裁掉。
   这里统一按 border-box + 100% 收住宽度，并把按钮的最小宽度放开让它真的能缩 */
.scene-editor {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  padding: 0.9rem;
  overflow-x: hidden;

  &__title {
    margin: 0 0 0.55rem;
    color: #26374f;
    font-size: 0.82rem;
    font-weight: 600;
  }

  .van-field.van-cell {
    padding: 0.5rem 0.6rem;
    border: 0;
    border-radius: 0.55rem;
    background: #f7f8fb;
  }

  /* vant 的 .van-field__body 只有 display:flex，没有 flex:1，
     textarea 会退回 cols=20 的固有宽度（约 157px），文字被挤成三行短句。
     这里让它真正撑满 cell，textarea 再按 100% 收住 */
  .van-field__body {
    display: block;
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
  }

  .van-field__control {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    min-height: 3.6rem;
  }

  &__actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.7rem;

    .van-button {
      flex: 1;
      min-width: 0;
    }
  }
}

.ai-file-input {
  display: block;
  width: 100%;
  padding: 0.6rem;
  border: 1px dashed #f2cbbf;
  border-radius: 0.6rem;
  background: #fff;
  font-size: 0.75rem;
  color: #53627a;
}

.ai-file-name {
  margin: 0.35rem 0 0;
  font-size: 0.7rem;
  color: #ee5b3f;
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

/* 出图结果下的"下一步"提示：弱化成说明文字，不抢封面卡片的注意力 */
.cover-next {
  margin-top: 0.6rem;
  padding: 0.6rem 0.7rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 1px 6px rgba(31, 43, 61, 0.05);

  &__title {
    margin: 0 0 0.25rem;
    font-size: 0.74rem;
    font-weight: 600;
    color: #ee5b3f;
  }

  &__desc {
    margin: 0;
    font-size: 0.7rem;
    line-height: 1.6;
    color: #7b8798;
  }
}

/* 封面落库后的引导弹层 */
.cover-use {
  padding: 0.9rem 0.9rem 1.1rem;

  &__title {
    margin: 0 0 0.3rem;
    font-size: 0.88rem;
    font-weight: 700;
    color: #1f2b3d;
    text-align: center;
  }

  &__desc {
    margin: 0 0 0.8rem;
    font-size: 0.72rem;
    line-height: 1.55;
    color: #7b8798;
    text-align: center;
  }

  &__second {
    margin-top: 0.5rem;
  }

  &__links {
    display: flex;
    justify-content: center;
    gap: 1.1rem;
    margin-top: 0.8rem;
    font-size: 0.7rem;
    color: #8a97ab;

    span {
      cursor: pointer;
    }

    span:first-child,
    span:nth-child(2) {
      color: #ee5b3f;
    }
  }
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
    color: #ee5b3f;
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
  background: #fff2ee;
  color: #ee5b3f;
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
