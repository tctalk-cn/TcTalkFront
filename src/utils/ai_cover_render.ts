/**
 * AI 封面公共能力：风格预设 + Canvas 合成 + 文生图任务轮询。
 *
 * <p>AI 封面有两个入口（AI 创作工作台的「AI 封面」页、上传页封面区的「AI 生成」弹层），
 * 两处最终交给用户看/存库的都是同一张 600x800 PNG：后端只回排版方案和插画地址，
 * 文字由前端 Canvas 叠加（AI 直接生成中文必有错字）。所以渲染与轮询放在这里共用，
 * 不要在各页面各抄一份——两边一旦跑偏，同一个标题在两个入口会出不一样的封面。</p>
 */
import {
  fetchAiCoverImageBlob,
  getAiCoverTask,
  type AiCoverProposal,
  type AiCoverTask,
} from '@/api/creation/ai_creation_api.ts';

/**
 * 封面风格预设。
 * 每一项都要和后端 AiCreationService#styleHint 的中文关键词一一对应，
 * 新增标签必须同步补英文提示词，否则会落到默认极简风、出图看不出差别。
 */
export const AI_COVER_STYLES = [
  '不限',
  '暖阳手绘',
  '清晨薄荷',
  '暮色星河',
  '深夜霓虹',
  '水墨国风',
  '胶片复古',
  '复古漫画',
  '清新水彩',
  '波普拼贴',
  '暗调悬疑',
  '极简留白',
];

/** Canvas 合成出的封面尺寸（3:4，与列表/详情页封面卡的比例一致） */
export const AI_COVER_WIDTH = 600;
export const AI_COVER_HEIGHT = 800;

/** 渲染结果：url 为可直接展示的 dataURL；imageMissing 表示插画该有却取不回来 */
export interface RenderedAiCover {
  url: string;
  imageMissing: boolean;
}

/**
 * 把方案配色淡化成浅底。
 * 原色（尤其「深夜霓虹」这种近黑的蓝调）直接铺满会变成一块黑砖，
 * 看不出是"缩略图占位"；按比例混白后只保留色相提示。
 */
export function softenHex(hex: string | undefined, fallback: string) {
  const raw = (hex || fallback).replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) return fallback;
  const mix = (channel: number) => Math.round(channel + (255 - channel) * 0.78);
  const r = mix((num >> 16) & 0xff);
  const g = mix((num >> 8) & 0xff);
  const b = mix(num & 0xff);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** 加载图片；同源代理下不设置 crossOrigin 也能安全导出 Canvas */
function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * 取回 ComfyUI 插画并转成可绘制的图片对象。
 *
 * <p>只走 axios 带 token 取 blob，不用 {@code img.src} 直连：该接口按 memberId 校验任务归属，
 * 直连不带 Authorization 会被网关注入匿名会员 0，后端判定"无权访问该封面任务"并抛 500。</p>
 *
 * <p>没有 {@code imageUrl} 就不发请求：后端只在 ComfyUI 真出图成功时才回填这个字段，
 * ComfyUI 未启动时任务会降级成 Canvas 排版（磁盘上没有 cover_N.png），
 * 这时候去拉 /image/N 必然 404。</p>
 */
async function loadAiCoverImage(
    p: AiCoverProposal, taskId: string, index: number,
): Promise<HTMLImageElement | null> {
  if (taskId && p.imageUrl) {
    const blob = await fetchAiCoverImageBlob(taskId, index);
    if (blob) {
      const objectUrl = URL.createObjectURL(blob);
      const image = await loadImage(objectUrl);
      URL.revokeObjectURL(objectUrl);
      if (image) return image;
    }
  }
  const absolute = p.imageUrl && /^https?:\/\//i.test(p.imageUrl) ? p.imageUrl : '';
  return absolute ? loadImage(absolute) : null;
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

/** 按像素宽度折行，最多 maxLines 行；超出部分直接截断，避免压到下方文案 */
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

/**
 * 合成 600x800 PNG 封面：优先加载 ComfyUI 真实插画作为背景，叠加暗角渐变保证文字可读，
 * 再由 Canvas 精准绘制角标/标题/副标题；插画缺失或加载失败时降级为方案渐变 + 几何装饰。
 *
 * @param p       后端返回的排版方案（会就地改写 textColor 成白色，供后续文字绘制复用）
 * @param taskId  ComfyUI 任务 ID；快速排版（无插画）传空串
 * @param index   方案序号，用于拼插画地址
 * @returns dataURL 与"插画该有却没取回来"标记
 */
export async function renderAiCover(
    p: AiCoverProposal, taskId: string, index: number,
): Promise<RenderedAiCover> {
  const canvas = document.createElement('canvas');
  canvas.width = AI_COVER_WIDTH;
  canvas.height = AI_COVER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return {url: '', imageMissing: false};

  const expectAiImage = !!taskId && !!p.imageUrl;
  const aiImage = await loadAiCoverImage(p, taskId, index);
  const imageMissing = expectAiImage && !aiImage;

  if (aiImage) {
    // 居中裁切铺满画布，保持插画构图不变形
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
  wrapText(ctx, p.title, 512, 2).forEach((line, i) => ctx.fillText(line, 44, 220 + i * 84));

  // 强调线 + 副标题
  ctx.fillStyle = p.accent;
  ctx.fillRect(44, 410, 76, 8);
  ctx.fillStyle = p.textColor;
  ctx.globalAlpha = 0.82;
  ctx.font = '28px "Microsoft YaHei", sans-serif';
  wrapText(ctx, p.subtitle, 512, 2).forEach((line, i) => ctx.fillText(line, 44, 446 + i * 42));
  ctx.globalAlpha = 1;

  // 底部关键词与风格名；AI 插画背景上改用半透明深色条保证白字可读
  drawRoundedRect(ctx, 44, 690, 512, 66, 18,
    p.textColor === '#ffffff' ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.55)');
  ctx.fillStyle = p.textColor;
  ctx.font = '22px "Microsoft YaHei", sans-serif';
  ctx.fillText((p.keywords || []).join('  ·  ') || p.style, 66, 709);

  return {url: canvas.toDataURL('image/png'), imageMissing};
}

/** dataURL 转 Blob：封面存进封面桶要的是二进制，直接 fetch(dataURL) 走浏览器解析即可 */
export async function coverDataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob();
}

/** waitAiCoverTask 的进度回调：用来同步进度条与文案 */
export interface CoverTaskProgress {
  progress: number;
  message: string;
}

/**
 * 轮询 ComfyUI 文生图任务直到完成/失败。
 *
 * @param taskId    提交出图接口返回的任务 ID
 * @param onProgress 每次轮询到的进度与文案，交给调用方渲染进度条
 * @param signal    取消信号：弹层被关掉或页面卸载时 abort，避免关掉后还在打接口
 * @param timeoutMs 最长等待，默认 12 分钟（本机 ComfyUI 一张图就要几十秒）
 */
export function waitAiCoverTask(
    taskId: string,
    onProgress?: (p: CoverTaskProgress) => void,
    signal?: AbortSignal,
    timeoutMs = 12 * 60 * 1000,
): Promise<AiCoverTask> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    let timer: number | undefined;
    const stop = () => {
      if (timer) window.clearInterval(timer);
      timer = undefined;
    };
    const abort = () => {
      stop();
      reject(new Error('已取消'));
    };
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener('abort', abort, {once: true});

    const tick = async () => {
      try {
        const task = await getAiCoverTask(taskId);
        onProgress?.({progress: task.progress, message: task.message});
        if (task.status === 'DONE') {
          stop();
          resolve(task);
          return;
        }
        if (task.status === 'FAILED') {
          stop();
          reject(new Error(task.message || '封面生成失败'));
          return;
        }
        if (Date.now() > deadline) {
          stop();
          reject(new Error('AI 出图等待超时，请稍后重试或改用快速排版'));
        }
      } catch (e) {
        stop();
        reject(e);
      }
    };
    void tick();
    timer = window.setInterval(tick, 3000);
  });
}
