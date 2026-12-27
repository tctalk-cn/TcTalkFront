import axios from "axios";

/** 本地大模型生成的封面排版与配色方案 */
export interface AiCoverProposal {
  title: string;
  subtitle: string;
  badge: string;
  style: string;
  /**
   * 文本模型把用户情绪转译后的具象画面（主体+场景+光线），两步式出图里就是用户可选择/可编辑的"场景草稿"。
   * 注意它和 imagePrompt 不同：这里是给人看的中文画面描述，imagePrompt 是给 ComfyUI 的英文提示词。
   */
  imageScene?: string;
  /** 情绪词，如"孤独""释怀" */
  mood?: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  textColor: string;
  motif: 'waves' | 'orbs' | 'rays' | 'grid' | string;
  keywords: string[];
  /** 传给 ComfyUI 的文生图画面描述 */
  imagePrompt?: string;
  /** 真实 AI 插画地址；为空时降级为 Canvas 渐变 */
  imageUrl?: string;
}

/** ComfyUI 文生图封面异步任务 */
export interface AiCoverTask {
  taskId: string;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  progress: number;
  message: string;
  /** comfyui / canvas */
  engine: string;
  proposals: AiCoverProposal[];
}

/** 智能剪辑选中的精彩片段 */
export interface AiClipSegment {
  startSec: number;
  endSec: number;
  subtitle: string;
  reason: string;
}

/** 智能剪辑任务状态与结果 */
export interface AiClipTask {
  taskId: string;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  progress: number;
  message: string;
  title: string;
  sourceDurationSec: number;
  durationSec: number;
  segments: AiClipSegment[];
  resultUrl: string;
  srtUrl: string;
}

/** 音色样本分析与有声书脚本（声音克隆降级方案） */
export interface AiVoiceProfile {
  durationSec: number;
  sampleRate: number;
  channels: number;
  meanVolumeDb: number;
  maxVolumeDb: number;
  estimatedSpeechRate: number;
  toneTags: string[];
  nickname: string;
  summary: string;
  scriptText: string;
  clonable: boolean;
  notice: string;
}

const AI_BASE = '/creation_api/ai/creation';

/**
 * 校验统一返回包装并拆出 data。
 * 后端 CommonResult 的 code 在部分序列化配置下会输出字符串 "200"，必须用 Number 归一后再判断。
 */
function unwrap<T>(res: {code: number | string; message: string; data: T}): T {
  if (Number(res.code) !== 200) {
    throw new Error(res.message || 'AI 服务返回失败');
  }
  return res.data;
}

/**
 * 生成 4 套"场景草稿"（文案 + 具象画面 imageScene），是两步式出图的第一步。
 * 同一标题/简介/风格后端有 10 分钟缓存；refresh=true 表示换一批，后端会让模型避开上一批场景。
 */
export async function generateAiCovers(payload: {
  title: string;
  description?: string;
  style?: string;
  refresh?: boolean;
}): Promise<AiCoverProposal[]> {
  const res = await axios.post<{code: number; message: string; data: AiCoverProposal[]}>(
    `${AI_BASE}/covers`, payload, {timeout: 180000},
  );
  return unwrap(res.data);
}

/**
 * 提交 ComfyUI 真实文生图封面任务，返回 taskId 供轮询。
 * 传 scenes 表示用户已确认/编辑过场景，后端跳过文本模型直接按这些场景出图（张数 = scenes.length）；
 * 不传则后端自己生成 4 套再出图。
 */
export async function submitAiCovers(payload: {
  title: string;
  description?: string;
  style?: string;
  scenes?: AiCoverProposal[];
}): Promise<AiCoverTask> {
  const res = await axios.post<{code: number; message: string; data: AiCoverTask}>(
    `${AI_BASE}/covers/ai`, payload, {timeout: 120000},
  );
  return unwrap(res.data);
}

/** 轮询 ComfyUI 文生图封面任务状态 */
export async function getAiCoverTask(taskId: string): Promise<AiCoverTask> {
  const res = await axios.get<{code: number; message: string; data: AiCoverTask}>(
    `${AI_BASE}/covers/ai/${encodeURIComponent(taskId)}`,
  );
  return unwrap(res.data);
}

/** 文生图能力探活结果：ready=false 时出图只会得到排版封面（没有插画） */
export interface AiCoverCapability {
  ready: boolean;
  reason: string;
  engine: string;
}

/**
 * 探活本机 ComfyUI 是否真的能出图。
 *
 * <p>ComfyUI 是独立进程，没启动时后端会静默降级成 Canvas 排版封面，
 * 用户点完“生成插画”只看到一张纯文字封面，很容易误以为是提示词或模型不行。</p>
 *
 * @returns ready=能否出真实插画；reason=不可用原因（ready 时为空串）
 */
export async function getAiCoverCapability(): Promise<AiCoverCapability> {
  const res = await axios.get<{code: number; message: string; data: AiCoverCapability}>(
    `${AI_BASE}/covers/ai/capability`, {timeout: 15000},
  );
  return unwrap(res.data);
}

/** 拼接 ComfyUI 封面插画地址 */
export function aiCoverImageUrl(taskId: string, index: number): string {
  return `${AI_BASE}/covers/ai/${encodeURIComponent(taskId)}/image/${index}`;
}

/**
 * 以带鉴权的方式取回 ComfyUI 插画字节。
 *
 * <p>为什么不能直接把 aiCoverImageUrl 丢给 img.src：网关对 /creation_api/** 除白名单外都要求
 * Authorization，而 <img>/new Image() 不会带这个头，结果是 401 → onerror → 前端静默降级成
 * Canvas 渐变，用户看到的就是"AI 画好了但页面上没有猫"。这里走 axios（全局拦截器会补 token），
 * 再转 Blob URL 交给 Canvas 绘制。</p>
 *
 * @param taskId 封面任务 ID
 * @param index  方案序号
 * @returns PNG Blob；接口失败或返回的不是图片时返回 null
 */
export async function fetchAiCoverImageBlob(taskId: string, index: number): Promise<Blob | null> {
  try {
    const res = await axios.get(aiCoverImageUrl(taskId, index), {
      responseType: 'blob',
      timeout: 60000,
    });
    const blob = res.data as Blob;
    // 网关报错时也会以 blob 形式回来，按体积与类型挡掉错误体
    if (!blob || blob.size < 1024 || blob.type.includes('json')) {
      return null;
    }
    return blob;
  } catch {
    return null;
  }
}

/** 提交异步智能剪辑任务，返回 taskId 供轮询 */
export async function submitAiClip(
  file: File,
  prompt: string,
  onUploadProgress?: (percent: number) => void,
): Promise<AiClipTask> {
  const form = new FormData();
  form.append('file', file);
  form.append('prompt', prompt);
  const res = await axios.post<{code: number; message: string; data: AiClipTask}>(
    `${AI_BASE}/clip`, form, {
      timeout: 180000,
      onUploadProgress: (e) => {
        if (onUploadProgress && e.total) {
          onUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      },
    },
  );
  return unwrap(res.data);
}

/** 轮询智能剪辑任务状态 */
export async function getAiClipTask(taskId: string): Promise<AiClipTask> {
  const res = await axios.get<{code: number; message: string; data: AiClipTask}>(
    `${AI_BASE}/clip/${encodeURIComponent(taskId)}`,
  );
  return unwrap(res.data);
}

/** 分析音色样本并生成有声书脚本（降级方案，不做声纹复刻） */
export async function analyzeAiVoice(payload: {
  file: File;
  bookTitle: string;
  style?: string;
}): Promise<AiVoiceProfile> {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('bookTitle', payload.bookTitle);
  form.append('style', payload.style || '');
  const res = await axios.post<{code: number; message: string; data: AiVoiceProfile}>(
    `${AI_BASE}/voice`, form, {timeout: 180000},
  );
  return unwrap(res.data);
}

/** 把前端渲染好的封面 PNG 上传到作品封面资源，返回可发布 URL */
export async function uploadAiCover(blob: Blob, filename = 'ai-cover.png'): Promise<string> {
  const form = new FormData();
  form.append('file', blob, filename);
  const res = await axios.post<{code: number; message: string; data: string}>(
    '/creation_api/media/creation/uploadCover', form, {timeout: 120000},
  );
  return unwrap(res.data);
}
