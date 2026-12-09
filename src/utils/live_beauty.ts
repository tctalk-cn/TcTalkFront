/**
 * 浏览器端直播美颜 / 美形 / 虚拟背景 / 特效合成管线。
 *
 * 推流链路是 getUserMedia → WHIP → tc-server(SFU)，服务端只转发不解码，
 * 所以这些效果只能在采集之后、编码之前做：
 *
 *   原始流 → WebGL（磨皮、美白、红润、滤镜、大眼瘦脸、背景替换）
 *          → 2D 叠层（贴纸、爆炸等模板特效）
 *          → canvas.captureStream() 出新的视频轨（音频轨沿用原始流）
 *
 * 人脸关键点与人像分割来自 live_face（MediaPipe 本地 wasm），特效模板来自 live_effects。
 */

import {EMPTY_FACE, createFaceTracker, createSegmenter} from './live_face';
import type {FaceGeometry} from './live_face';
import {
  EffectLayer,
  NO_STICKER,
  type EffectKind,
  type EffectTemplate,
  type StickerId,
  type StickerTemplate,
} from './live_effects';

export type BeautyFilter = 'none' | 'natural' | 'fresh' | 'warm' | 'mono';
export type BackgroundMode = 'none' | 'blur' | 'image';
export type BackgroundPreset = 'studio' | 'neon' | 'sunset' | 'ink';

export interface BeautyOptions {
  enabled: boolean;
  /** 磨皮强度 0-100 */
  smooth: number;
  /** 美白强度 0-100 */
  whiten: number;
  /** 红润强度 0-100 */
  rosy: number;
  /** 大眼 0-100 */
  bigEye: number;
  /** 瘦脸 0-100 */
  thinFace: number;
  /** 滤镜 */
  filter: BeautyFilter;
  /** 背景处理 */
  background: BackgroundMode;
  /** 内置背景样式 */
  backgroundPreset: BackgroundPreset;
  /** 人脸贴纸 */
  sticker: StickerId;
}

export const BEAUTY_FILTERS: Array<{label: string; value: BeautyFilter}> = [
  {label: '原图', value: 'none'},
  {label: '自然', value: 'natural'},
  {label: '清新', value: 'fresh'},
  {label: '暖阳', value: 'warm'},
  {label: '黑白', value: 'mono'},
];

export const BACKGROUND_PRESETS: Array<{label: string; value: BackgroundPreset}> = [
  {label: '演播室', value: 'studio'},
  {label: '霓虹', value: 'neon'},
  {label: '晚霞', value: 'sunset'},
  {label: '水墨', value: 'ink'},
];

export const DEFAULT_BEAUTY: BeautyOptions = {
  enabled: true,
  smooth: 45,
  whiten: 28,
  rosy: 16,
  // Tasks 版推理比 0.4 稳，默认给一点形变，主播开播就有"上镜"感
  bigEye: 15,
  thinFace: 15,
  filter: 'natural',
  background: 'none',
  backgroundPreset: 'studio',
  sticker: 'none',
};

const FILTER_INDEX: Record<BeautyFilter, number> = {
  none: 0,
  natural: 1,
  fresh: 2,
  warm: 3,
  mono: 4,
};

export interface BeautyPipeline {
  stream: MediaStream;
  /** 运行时调参，不重建管线 */
  update: (options: Partial<BeautyOptions>) => void;
  /** 触发一次模板特效，origin 为 0-1 归一化坐标 */
  triggerEffect: (id: EffectKind, origin?: {x: number; y: number}) => void;
  /** 换掉运营下发的特效 / 贴纸模板，直播中也能热更 */
  setTemplates: (effects?: EffectTemplate[], stickers?: StickerTemplate[]) => void;
  /** 当前人脸几何，UI 可用来做提示 */
  face: () => FaceGeometry;
  /** 停掉渲染循环并释放资源 */
  stop: () => void;
}

export const BEAUTY_VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

export const BEAUTY_FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_mask;
uniform sampler2D u_bg;
uniform vec2 u_px;
uniform float u_smooth;
uniform float u_whiten;
uniform float u_rosy;
uniform int u_filter;
uniform vec2 u_eyeL;
uniform vec2 u_eyeR;
uniform vec2 u_faceC;
uniform float u_faceW;
uniform float u_faceH;
uniform float u_bigEye;
uniform float u_thinFace;
uniform float u_hasFace;
uniform int u_bgMode;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// 大眼：以两眼为圆心做局部放大（采样半径反向收缩）
// 瘦脸：下颌区域沿水平方向推开采样点，脸看起来更窄
vec2 warp(vec2 uv) {
  if (u_hasFace < 0.5) {
    return uv;
  }
  if (u_bigEye > 0.001) {
    float r = max(u_faceW * 0.2, 0.02);
    for (int i = 0; i < 2; i++) {
      vec2 c = i == 0 ? u_eyeL : u_eyeR;
      float d = distance(uv, c);
      float w = 1.0 - smoothstep(0.0, r, d);
      uv = mix(uv, c + (uv - c) * (1.0 - 0.45 * u_bigEye), w);
    }
  }
  if (u_thinFace > 0.001) {
    float halfW = max(u_faceW * 0.5, 0.02);
    float bottom = u_faceC.y - u_faceH * 0.46;
    float top = u_faceC.y + u_faceH * 0.2;
    float t = smoothstep(bottom, top, uv.y);
    float dx = uv.x - u_faceC.x;
    float edge = smoothstep(0.1, 1.0, abs(dx) / halfW);
    float k = u_thinFace * 0.24 * t * edge;
    uv.x = u_faceC.x + dx * (1.0 + k);
  }
  return uv;
}

vec3 beauty(vec2 uv) {
  vec3 center = texture2D(u_tex, uv).rgb;

  // 双边近似：颜色越接近的邻域权重越大，磨皮的同时保住五官边缘
  vec3 blur = vec3(0.0);
  float wsum = 0.0;
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      vec3 s = texture2D(u_tex, uv + vec2(float(i), float(j)) * u_px * 1.5).rgb;
      float d = distance(s, center);
      float w = exp(-(d * d) / 0.0288);
      blur += s * w;
      wsum += w;
    }
  }
  blur /= max(wsum, 0.0001);
  vec3 color = mix(center, blur, u_smooth * 0.92);

  // 美白：只提亮中间调，高光压住
  float l = luma(color);
  color += (vec3(1.0) - color) * u_whiten * 0.36 * (1.0 - smoothstep(0.72, 1.0, l));

  // 红润：只在近似肤色区域加暖调
  float skin = smoothstep(0.02, 0.12, color.r - color.g)
             * smoothstep(0.0, 0.09, color.r - color.b)
             * step(0.15, l);
  color += vec3(0.075, 0.032, 0.018) * u_rosy * skin;

  if (u_filter == 1) {
    color = clamp(mix(vec3(luma(color)), color, 1.08), 0.0, 1.0);
  } else if (u_filter == 2) {
    color = pow(color, vec3(0.94));
    color.b += 0.03;
    color.g += 0.02;
  } else if (u_filter == 3) {
    color.r += 0.05;
    color.g += 0.02;
    color.b -= 0.022;
  } else if (u_filter == 4) {
    color = vec3(luma(color));
  }

  // 轻微锐化补回磨皮丢掉的细节
  color += (center - blur) * 0.14 * (1.0 - u_smooth * 0.6);
  return clamp(color, 0.0, 1.0);
}

// 背景虚化：大半径稀疏采样，够用且省
vec3 blurredScene(vec2 uv) {
  float r = 0.014;
  vec3 sum = texture2D(u_tex, uv + vec2(-r, -r)).rgb;
  sum += texture2D(u_tex, uv + vec2(0.0, -r)).rgb;
  sum += texture2D(u_tex, uv + vec2(r, -r)).rgb;
  sum += texture2D(u_tex, uv + vec2(-r, 0.0)).rgb;
  sum += texture2D(u_tex, uv + vec2(r, 0.0)).rgb;
  sum += texture2D(u_tex, uv + vec2(-r, r)).rgb;
  sum += texture2D(u_tex, uv + vec2(0.0, r)).rgb;
  sum += texture2D(u_tex, uv + vec2(r, r)).rgb;
  return sum / 8.0;
}

void main() {
  vec2 uv = warp(v_uv);
  vec3 color = beauty(uv);

  if (u_bgMode > 0) {
    // 分割蒙版做羽化，边缘不会像贴图一样发硬
    float a = smoothstep(0.3, 0.62, texture2D(u_mask, v_uv).r);
    vec3 bg = u_bgMode == 1 ? blurredScene(v_uv) : texture2D(u_bg, v_uv).rgb;
    color = mix(bg, color, a);
  }

  gl_FragColor = vec4(color, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('创建 shader 失败');
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`美颜 shader 编译失败：${info}`);
  }
  return shader;
}

export function beautySupported(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const canvas = document.createElement('canvas') as HTMLCanvasElement & {
    captureStream?: (fps?: number) => MediaStream;
  };
  if (typeof canvas.captureStream !== 'function') {
    return false;
  }
  try {
    return !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

function resolveSize(video: HTMLVideoElement, maxWidth: number) {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const scale = Math.min(1, maxWidth / vw);
  const width = Math.max(2, Math.round((vw * scale) / 2) * 2);
  const height = Math.max(2, Math.round((vh * scale) / 2) * 2);
  return {width, height};
}

/** 内置背景：纯代码画的渐变，不依赖外部图片资源 */
function buildBackground(preset: BackgroundPreset, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  const palette: Record<BackgroundPreset, string[]> = {
    studio: ['#2b2f45', '#4a5478', '#8a93b8'],
    neon: ['#1a0b2e', '#6a2c9c', '#ff4fa3'],
    sunset: ['#3a1f45', '#a34a6b', '#f2a65a'],
    ink: ['#eef1f4', '#cdd6df', '#9aa7b4'],
  };
  const colors = palette[preset] || palette.studio;
  const grad = ctx.createLinearGradient(0, height, width, 0);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.55, colors[1]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 一层柔光斑，画面不至于太死
  const spot = ctx.createRadialGradient(width * 0.34, height * 0.28, 0, width * 0.34, height * 0.28, width * 0.6);
  spot.addColorStop(0, 'rgba(255,255,255,0.22)');
  spot.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, width, height);
  return canvas;
}

export async function startBeauty(
  source: MediaStream,
  options: BeautyOptions,
  maxWidth = 960,
): Promise<BeautyPipeline> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = source;

  const glCanvas = document.createElement('canvas');
  const gl = glCanvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  }) as WebGLRenderingContext | null;
  if (!gl) {
    throw new Error('当前设备不支持 WebGL，无法开启美颜');
  }

  await video.play().catch(() => undefined);
  if (!video.videoWidth) {
    await new Promise<void>((resolve) => {
      const onReady = () => {
        video.removeEventListener('loadedmetadata', onReady);
        resolve();
      };
      video.addEventListener('loadedmetadata', onReady);
      window.setTimeout(onReady, 3000);
    });
  }

  const {width, height} = resolveSize(video, maxWidth);
  glCanvas.width = width;
  glCanvas.height = height;

  const program = gl.createProgram();
  if (!program) {
    throw new Error('创建 WebGL program 失败');
  }
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, BEAUTY_VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, BEAUTY_FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`美颜 shader 链接失败：${gl.getProgramInfoLog(program)}`);
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const makeTexture = (unit: number) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  };

  const videoTex = makeTexture(0);
  const maskTex = makeTexture(1);
  const bgTex = makeTexture(2);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);

  // 蒙版默认全白：没有分割结果时保持原画面
  gl.activeTexture(gl.TEXTURE1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

  const uniforms = {
    tex: gl.getUniformLocation(program, 'u_tex'),
    mask: gl.getUniformLocation(program, 'u_mask'),
    bg: gl.getUniformLocation(program, 'u_bg'),
    px: gl.getUniformLocation(program, 'u_px'),
    smooth: gl.getUniformLocation(program, 'u_smooth'),
    whiten: gl.getUniformLocation(program, 'u_whiten'),
    rosy: gl.getUniformLocation(program, 'u_rosy'),
    filter: gl.getUniformLocation(program, 'u_filter'),
    eyeL: gl.getUniformLocation(program, 'u_eyeL'),
    eyeR: gl.getUniformLocation(program, 'u_eyeR'),
    faceC: gl.getUniformLocation(program, 'u_faceC'),
    faceW: gl.getUniformLocation(program, 'u_faceW'),
    faceH: gl.getUniformLocation(program, 'u_faceH'),
    bigEye: gl.getUniformLocation(program, 'u_bigEye'),
    thinFace: gl.getUniformLocation(program, 'u_thinFace'),
    hasFace: gl.getUniformLocation(program, 'u_hasFace'),
    bgMode: gl.getUniformLocation(program, 'u_bgMode'),
  };

  const state: BeautyOptions = {...options};
  const effects = new EffectLayer();
  effects.setSticker(state.sticker);

  let bgCanvas = buildBackground(state.backgroundPreset, width, height);
  const uploadBackground = () => {
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, bgTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bgCanvas);
  };
  uploadBackground();

  const applyStaticUniforms = () => {
    gl.useProgram(program);
    gl.uniform1i(uniforms.tex, 0);
    gl.uniform1i(uniforms.mask, 1);
    gl.uniform1i(uniforms.bg, 2);
    gl.uniform2f(uniforms.px, 1 / width, 1 / height);
    gl.uniform1f(uniforms.smooth, Math.min(Math.max(state.smooth, 0), 100) / 100);
    gl.uniform1f(uniforms.whiten, Math.min(Math.max(state.whiten, 0), 100) / 100);
    gl.uniform1f(uniforms.rosy, Math.min(Math.max(state.rosy, 0), 100) / 100);
    gl.uniform1i(uniforms.filter, FILTER_INDEX[state.filter] ?? 0);
    gl.uniform1f(uniforms.bigEye, Math.min(Math.max(state.bigEye, 0), 100) / 100);
    gl.uniform1f(uniforms.thinFace, Math.min(Math.max(state.thinFace, 0), 100) / 100);
    gl.uniform1i(uniforms.bgMode, state.background === 'none' ? 0 : state.background === 'blur' ? 1 : 2);
  };
  applyStaticUniforms();

  // 只在需要的时候才跑推理，省电省算力
  const needsFace = () =>
    state.bigEye > 0 || state.thinFace > 0 || state.sticker !== NO_STICKER;
  const needsMask = () => state.background !== 'none';

  let faceTracker: ReturnType<typeof createFaceTracker> | null = null;
  let segmenter: ReturnType<typeof createSegmenter> | null = null;

  const outCanvas = document.createElement('canvas') as HTMLCanvasElement & {
    captureStream: (fps?: number) => MediaStream;
  };
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('创建合成画布失败');
  }

  let running = true;
  let rafId = 0;
  let lastTs = 0;
  let lastFrameAt = 0;

  const frame = (now: number) => {
    if (!running) {
      return;
    }
    lastFrameAt = now;
    const dt = lastTs ? Math.min((now - lastTs) / 1000, 0.1) : 0.033;
    lastTs = now;

    if (video.readyState >= 2) {
      if (needsFace()) {
        if (!faceTracker) {
          faceTracker = createFaceTracker();
        }
        faceTracker.feed(video);
      }
      if (needsMask()) {
        if (!segmenter) {
          segmenter = createSegmenter();
        }
        segmenter.feed(video);
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, videoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);

      if (needsMask() && segmenter?.mask) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, maskTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, segmenter.mask);
      }

      const face = faceTracker?.current ?? EMPTY_FACE;
      gl.useProgram(program);
      if (face.found) {
        gl.uniform2f(uniforms.eyeL, face.leftEye.x, face.leftEye.y);
        gl.uniform2f(uniforms.eyeR, face.rightEye.x, face.rightEye.y);
        gl.uniform2f(uniforms.faceC, face.center.x, face.center.y);
        gl.uniform1f(uniforms.faceW, face.width);
        gl.uniform1f(uniforms.faceH, face.height);
      }
      gl.uniform1f(uniforms.hasFace, face.found ? 1 : 0);

      gl.viewport(0, 0, width, height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // WebGL 画面 → 2D 合成层 → 贴纸/特效
      outCtx.clearRect(0, 0, width, height);
      outCtx.drawImage(glCanvas, 0, 0, width, height);
      effects.draw(outCtx, width, height, face, dt);
    }
  };

  // 窗口不可见时浏览器会暂停 rAF，画面停住推流也就断了；
  // 这里用定时器兜底，只要 rAF 超过 400ms 没跑就补一帧。
  const loop = () => {
    if (!running) {
      return;
    }
    frame(performance.now());
    rafId = window.requestAnimationFrame(loop);
  };

  const output = outCanvas.captureStream(30);
  const outputTrack = output.getVideoTracks()[0];
  if (!outputTrack) {
    throw new Error('画布取流失败，当前浏览器不支持直播美颜');
  }
  rafId = window.requestAnimationFrame(loop);
  const watchdogId = window.setInterval(() => {
    if (running && performance.now() - lastFrameAt > 400) {
      frame(performance.now());
    }
  }, 250);

  const stream = new MediaStream();
  stream.addTrack(outputTrack);
  source.getAudioTracks().forEach((track) => stream.addTrack(track));

  return {
    stream,
    update(next: Partial<BeautyOptions>) {
      const needNewBg =
        next.backgroundPreset !== undefined && next.backgroundPreset !== state.backgroundPreset;
      Object.assign(state, next);
      if (next.sticker !== undefined) {
        effects.setSticker(state.sticker);
      }
      if (needNewBg) {
        bgCanvas = buildBackground(state.backgroundPreset, width, height);
        uploadBackground();
      }
      applyStaticUniforms();
    },
    triggerEffect(id: EffectKind, origin?: {x: number; y: number}) {
      effects.trigger(id, width, height, origin);
    },
    setTemplates(nextEffects?: EffectTemplate[], nextStickers?: StickerTemplate[]) {
      effects.setTemplates(nextEffects, nextStickers);
      // 模板换了之后当前贴纸可能已经不存在，回读一次保持 UI 与渲染一致
      state.sticker = effects.currentSticker;
    },
    face() {
      return faceTracker?.current ?? EMPTY_FACE;
    },
    stop() {
      running = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.clearInterval(watchdogId);
      outputTrack.stop();
      output.getTracks().forEach((t) => t !== outputTrack && t.stop());
      faceTracker?.close();
      segmenter?.close();
      gl.deleteTexture(videoTex);
      gl.deleteTexture(maskTex);
      gl.deleteTexture(bgTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      video.srcObject = null;
    },
  };
}
