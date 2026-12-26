import axios from "axios";

/** 本地大模型生成的封面排版与配色方案 */
export interface AiCoverProposal {
  title: string;
  subtitle: string;
  badge: string;
  style: string;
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

/** 根据标题/简介/风格生成 4 套封面方案（本地 Ollama 推理可能耗时 30s+） */
export async function generateAiCovers(payload: {
  title: string;
  description?: string;
  style?: string;
}): Promise<AiCoverProposal[]> {
  const res = await axios.post<{code: number; message: string; data: AiCoverProposal[]}>(
    `${AI_BASE}/covers`, payload, {timeout: 180000},
  );
  return unwrap(res.data);
}

/** 提交 ComfyUI 真实文生图封面任务，返回 taskId 供轮询（4 张插画需数分钟） */
export async function submitAiCovers(payload: {
  title: string;
  description?: string;
  style?: string;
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

/** 拼接 ComfyUI 封面插画地址 */
export function aiCoverImageUrl(taskId: string, index: number): string {
  return `${AI_BASE}/covers/ai/${encodeURIComponent(taskId)}/image/${index}`;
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
