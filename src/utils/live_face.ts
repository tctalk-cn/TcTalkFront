/**
 * 人脸关键点与人像分割的采集层（MediaPipe Tasks，跑在本地 wasm，不上传画面）。
 *
 * 只负责"算"，不做渲染：渲染在 live_beauty 的 WebGL 及 live_effects 的 2D 叠层里，
 * 这样美颜、变形、贴纸、特效都能共用同一份人脸数据。
 *
 * 为什么不用老的 @mediapipe/face_mesh + @mediapipe/selfie_segmentation：
 * 那两个 0.4 版本的 solution 各自用顶层 `var Module` 保存 wasm 运行时，
 * 同页并存时（或被 esbuild 预构建合并时）Module 会互相覆盖，wasm 初始化直接 Aborted，
 * 而且 locateFile 会串台去对方的目录里找自己的 wasm（拿到 index.html）。
 * Tasks 版把人脸与分割做成同一个 wasm 运行时下的两个 task，天然可以并存。
 */

import {FaceLandmarker, FilesetResolver, ImageSegmenter} from '@mediapipe/tasks-vision';

const VISION_WASM_BASE = '/mediapipe/vision';
const FACE_MODEL = '/mediapipe/models/face_landmarker.task';
const SEG_MODEL = '/mediapipe/models/selfie_segmenter.tflite';

/** 一帧人脸几何信息，坐标统一成 UV 纹理坐标（原点左下，0-1） */
export interface FaceGeometry {
  /** 左右眼中心，uv 坐标 */
  leftEye: {x: number; y: number};
  rightEye: {x: number; y: number};
  /** 下巴、额头，用于贴纸锚点与瘦脸范围 */
  chin: {x: number; y: number};
  forehead: {x: number; y: number};
  /** 脸宽、脸高（uv 单位） */
  width: number;
  height: number;
  /** 人脸中心 */
  center: {x: number; y: number};
  /** 是否检测到人脸 */
  found: boolean;
}

export const EMPTY_FACE: FaceGeometry = {
  leftEye: {x: 0.5, y: 0.55},
  rightEye: {x: 0.5, y: 0.55},
  chin: {x: 0.5, y: 0.35},
  forehead: {x: 0.5, y: 0.8},
  width: 0.3,
  height: 0.4,
  center: {x: 0.5, y: 0.5},
  found: false,
};

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** 两个 task 共用一个 wasm fileset，避免重复下载 15MB wasm */
let filesetPromise: Promise<any> | null = null;
function getFileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(VISION_WASM_BASE).catch((e) => {
      filesetPromise = null;
      throw e;
    });
  }
  return filesetPromise;
}

/** detectForVideo 要求时间戳严格递增，同一毫秒调两次会抛错 */
let lastTs = 0;
function nextTs() {
  const now = Math.round(performance.now());
  lastTs = now > lastTs ? now : lastTs + 1;
  return lastTs;
}

async function createWithDelegate<T>(make: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await make('GPU');
  } catch (e) {
    console.warn('[live_face] GPU 推理不可用，回落到 CPU', e);
    return await make('CPU');
  }
}

export interface FaceTracker {
  /** 取最新的人脸几何（已做平滑），没有检测到时 found=false */
  readonly current: FaceGeometry;
  /** 喂一帧；内部按 intervalMs 节流，返回是否真的跑了推理 */
  feed: (video: HTMLVideoElement, intervalMs?: number) => void;
  /** 内部计数，排查识别不生效时用 */
  debug: () => {sends: number; results: number; errs: number; busy: boolean; ready: boolean; lastErr: string};
  close: () => void;
}

/**
 * 人脸关键点跟踪。MediaPipe 每帧推理很重，这里默认 12fps 跑，中间帧用上一帧结果，
 * 配合指数平滑，画面上的变形不会一跳一跳。
 */
export function createFaceTracker(): FaceTracker {
  // 注意：不能直接展开 EMPTY_FACE，否则内层坐标对象被共享，平滑会把常量改掉
  const current: FaceGeometry = {
    leftEye: {...EMPTY_FACE.leftEye},
    rightEye: {...EMPTY_FACE.rightEye},
    chin: {...EMPTY_FACE.chin},
    forehead: {...EMPTY_FACE.forehead},
    width: EMPTY_FACE.width,
    height: EMPTY_FACE.height,
    center: {...EMPTY_FACE.center},
    found: false,
  };

  let landmarker: FaceLandmarker | null = null;
  let loading = false;
  let closed = false;
  let lastRun = 0;
  let busy = false;
  // 调试计数：排查"喂了但没结果"的情况
  let sends = 0;
  let results = 0;
  let errs = 0;
  let lastErr = '';

  const init = async () => {
    if (landmarker || loading) {
      return;
    }
    loading = true;
    try {
      const fileset = await getFileset();
      const created = await createWithDelegate((delegate) =>
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {modelAssetPath: FACE_MODEL, delegate},
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        }),
      );
      if (closed) {
        created.close();
        return;
      }
      landmarker = created;
    } catch (e: any) {
      errs++;
      lastErr = String(e?.message || e);
      console.warn('[live_face] 人脸模型加载失败', e);
    } finally {
      loading = false;
    }
  };
  void init();

  const applyLandmarks = (list: Array<{x: number; y: number}>) => {
    // MediaPipe 的 y 轴向下，纹理是翻转上传的，这里统一翻成左下原点
    const toUv = (p: {x: number; y: number}) => ({x: p.x, y: 1 - p.y});
    const leftEye = toUv(list[468] || list[159]);
    const rightEye = toUv(list[473] || list[386]);
    const chin = toUv(list[152]);
    const forehead = toUv(list[10]);
    const leftCheek = toUv(list[234]);
    const rightCheek = toUv(list[454]);

    const target: FaceGeometry = {
      leftEye,
      rightEye,
      chin,
      forehead,
      width: Math.abs(rightCheek.x - leftCheek.x),
      height: Math.abs(forehead.y - chin.y),
      center: {
        x: (leftCheek.x + rightCheek.x) / 2,
        y: (forehead.y + chin.y) / 2,
      },
      found: true,
    };

    const k = 0.45;
    current.leftEye.x = lerp(current.leftEye.x, target.leftEye.x, k);
    current.leftEye.y = lerp(current.leftEye.y, target.leftEye.y, k);
    current.rightEye.x = lerp(current.rightEye.x, target.rightEye.x, k);
    current.rightEye.y = lerp(current.rightEye.y, target.rightEye.y, k);
    current.chin.x = lerp(current.chin.x, target.chin.x, k);
    current.chin.y = lerp(current.chin.y, target.chin.y, k);
    current.forehead.x = lerp(current.forehead.x, target.forehead.x, k);
    current.forehead.y = lerp(current.forehead.y, target.forehead.y, k);
    current.width = lerp(current.width, target.width, k);
    current.height = lerp(current.height, target.height, k);
    current.center.x = lerp(current.center.x, target.center.x, k);
    current.center.y = lerp(current.center.y, target.center.y, k);
    current.found = true;
  };

  return {
    current,
    feed(video: HTMLVideoElement, intervalMs = 80) {
      const now = performance.now();
      if (closed || busy || now - lastRun < intervalMs || !video.videoWidth) {
        return;
      }
      if (!landmarker) {
        void init();
        return;
      }
      busy = true;
      lastRun = now;
      sends++;
      try {
        const out = landmarker.detectForVideo(video, nextTs());
        const list = out?.faceLandmarks?.[0];
        if (list && list.length) {
          results++;
          applyLandmarks(list);
        } else if (performance.now() - lastRun > 1500) {
          // 短暂丢失先保留上一帧，超过 1.5s 才标记丢失，避免变形闪回
          current.found = false;
        }
      } catch (e: any) {
        errs++;
        lastErr = String(e?.message || e);
        console.warn('[live_face] 人脸推理失败', e);
      } finally {
        busy = false;
      }
    },
    debug() {
      return {sends, results, errs, busy, ready: !!landmarker, lastErr};
    },
    close() {
      closed = true;
      try {
        landmarker?.close();
      } catch {
        // 已关闭时忽略
      }
      landmarker = null;
    },
  };
}

export interface Segmenter {
  /** 最新的分割蒙版画布（灰度图，白色=人像） */
  readonly mask: HTMLCanvasElement | null;
  feed: (video: HTMLVideoElement, intervalMs?: number) => void;
  debug: () => {sends: number, results: number, errs: number, ready: boolean, lastErr: string};
  close: () => void;
}

/**
 * 人像分割，用于背景虚化/换背景。分辨率低一些（256 宽）足够，边缘交给 shader 做羽化。
 */
export function createSegmenter(): Segmenter {
  let segmenter: ImageSegmenter | null = null;
  let loading = false;
  let closed = false;
  let mask: HTMLCanvasElement | null = null;
  let lastRun = 0;
  let busy = false;
  let sends = 0;
  let results = 0;
  let errs = 0;
  let lastErr = '';

  const init = async () => {
    if (segmenter || loading) {
      return;
    }
    loading = true;
    try {
      const fileset = await getFileset();
      const created = await createWithDelegate((delegate) =>
        ImageSegmenter.createFromOptions(fileset, {
          baseOptions: {modelAssetPath: SEG_MODEL, delegate},
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        }),
      );
      if (closed) {
        created.close();
        return;
      }
      segmenter = created;
    } catch (e: any) {
      errs++;
      lastErr = String(e?.message || e);
      console.warn('[live_face] 分割模型加载失败', e);
    } finally {
      loading = false;
    }
  };
  void init();

  const paint = (data: Float32Array, w: number, h: number) => {
    if (!mask) {
      mask = document.createElement('canvas');
    }
    if (mask.width !== w || mask.height !== h) {
      mask.width = w;
      mask.height = h;
    }
    const ctx = mask.getContext('2d');
    if (!ctx) {
      return;
    }
    const img = ctx.createImageData(w, h);
    const px = img.data;
    for (let i = 0; i < w * h; i++) {
      // 置信度 0-1 直接摊成灰度，阈值交给 shader 的 smoothstep 做羽化
      const v = Math.max(0, Math.min(1, data[i] || 0)) * 255;
      const o = i * 4;
      px[o] = v;
      px[o + 1] = v;
      px[o + 2] = v;
      px[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  };

  return {
    get mask() {
      return mask;
    },
    feed(video: HTMLVideoElement, intervalMs = 100) {
      const now = performance.now();
      if (closed || busy || now - lastRun < intervalMs || !video.videoWidth) {
        return;
      }
      if (!segmenter) {
        void init();
        return;
      }
      busy = true;
      lastRun = now;
      sends++;
      try {
        const out = segmenter.segmentForVideo(video, nextTs());
        const conf = out?.confidenceMasks?.[0];
        if (conf) {
          const data = conf.getAsFloat32Array();
          paint(data, conf.width, conf.height);
          results++;
        }
      } catch (e: any) {
        errs++;
        lastErr = String(e?.message || e);
        console.warn('[live_face] seg send failed', e);
      } finally {
        busy = false;
      }
    },
    debug() {
      return {sends, results, errs, ready: !!segmenter, lastErr};
    },
    close() {
      closed = true;
      try {
        segmenter?.close();
      } catch {
        // 已关闭时忽略
      }
      segmenter = null;
    },
  };
}