/**
 * 直播间特效层（2D 叠加在美颜画面之上）。
 *
 * 模板是纯数据描述：粒子类特效由「形状 / 数量 / 速度 / 重力 / 生成方式」等参数驱动，
 * 贴纸类由「渲染器 / emoji / 锚点 / 缩放」驱动。运营在管理端加模板，端上直接生效，
 * 不用重新发版，也不用改推流链路。
 */

import type {FaceGeometry} from './live_face';

export type StickerId = string;
export type EffectKind = string;

export type ParticleShape = 'dot' | 'rect' | 'heart' | 'star' | 'ring';
/** 粒子从哪儿来：中心爆开 / 顶部飘落 / 底部升腾 / 全屏游走 */
export type ParticleSpawn = 'burst' | 'fall' | 'rise' | 'ambient';
export type StickerRenderer = 'cat' | 'sunglasses' | 'crown' | 'blush' | 'emoji';
/** 贴纸挂在人脸哪里：两眼之间 / 头顶 / 脸颊 */
export type StickerAnchor = 'eyes' | 'top' | 'cheek';

export interface ParticleConfig {
  spawn: ParticleSpawn;
  shape: ParticleShape;
  /** 单次发射粒子数 4-200 */
  count: number;
  /** 主色调色板，最多 6 个 */
  colors: string[];
  /** 初速度范围 px/s */
  speed: [number, number];
  /** 单粒子尺寸范围 px */
  size: [number, number];
  /** 重力加速度 px/s²，负数向上飘 */
  gravity: number;
  /** 存活时长范围秒 */
  life: [number, number];
  /** 自转速度 rad/s */
  spin: number;
  /** 是否画冲击波环（爆开类用） */
  ring: boolean;
  /** 分段爆点数量 1-5 */
  bursts: number;
  /** 一次特效总时长毫秒 */
  duration: number;
}

export interface StickerConfig {
  renderer: StickerRenderer;
  emoji: string;
  anchor: StickerAnchor;
  /** 相对脸宽/脸高的缩放 0.2-2.5 */
  scale: number;
  /** 纵向偏移，按脸高比例 -1~1 */
  offsetY: number;
  /** 是否跟随呼吸轻微起伏 */
  sway: boolean;
}

export interface EffectTemplate {
  code: string;
  name: string;
  emoji: string;
  config: ParticleConfig;
}

export interface StickerTemplate {
  code: string;
  name: string;
  emoji: string;
  config: StickerConfig;
}

/** 贴纸 id 为 none 表示不贴，端上内置、不下发 */
export const NO_STICKER = 'none';

export const DEFAULT_EFFECT_TEMPLATES: EffectTemplate[] = [
  {
    code: 'boom',
    name: '爆炸',
    emoji: '💥',
    config: {
      spawn: 'burst',
      shape: 'dot',
      count: 72,
      colors: ['#ffd166', '#ff6b6b', '#ffe066', '#ff9f45'],
      speed: [180, 520],
      size: [4, 11],
      gravity: 260,
      life: [0.6, 1.1],
      spin: 6,
      ring: true,
      bursts: 1,
      duration: 1200,
    },
  },
  {
    code: 'confetti',
    name: '撒花',
    emoji: '🎉',
    config: {
      spawn: 'fall',
      shape: 'rect',
      count: 110,
      colors: ['#ff6b6b', '#4ecdc4', '#ffe066', '#a78bfa', '#ff9ff3'],
      speed: [60, 220],
      size: [5, 11],
      gravity: 320,
      life: [1.6, 2.6],
      spin: 8,
      ring: false,
      bursts: 1,
      duration: 2200,
    },
  },
  {
    code: 'hearts',
    name: '爱心',
    emoji: '💖',
    config: {
      spawn: 'rise',
      shape: 'heart',
      count: 26,
      colors: ['#ff5c8a', '#ff8fab', '#ffc2d1'],
      speed: [110, 190],
      size: [10, 22],
      gravity: -18,
      life: [1.4, 2.2],
      spin: 1.5,
      ring: false,
      bursts: 1,
      duration: 2000,
    },
  },
  {
    code: 'firework',
    name: '烟花',
    emoji: '🎆',
    config: {
      spawn: 'burst',
      shape: 'dot',
      count: 42,
      colors: ['#7ce7ff', '#ffd166', '#ff8fab', '#a0f0a0'],
      speed: [120, 320],
      size: [3, 7],
      gravity: 90,
      life: [0.7, 1.2],
      spin: 0,
      ring: false,
      bursts: 3,
      duration: 1800,
    },
  },
  {
    code: 'stars',
    name: '星光',
    emoji: '✨',
    config: {
      spawn: 'ambient',
      shape: 'star',
      count: 34,
      colors: ['#fff3b0', '#ffe066', '#ffffff'],
      speed: [30, 90],
      size: [5, 13],
      gravity: 0,
      life: [0.8, 1.4],
      spin: 3,
      ring: false,
      bursts: 1,
      duration: 1400,
    },
  },
  {
    code: 'bubble',
    name: '泡泡',
    emoji: '🫧',
    config: {
      spawn: 'rise',
      shape: 'ring',
      count: 30,
      colors: ['rgba(255,255,255,0.85)', 'rgba(180,230,255,0.8)'],
      speed: [60, 120],
      size: [8, 26],
      gravity: -30,
      life: [1.6, 2.6],
      spin: 0,
      ring: false,
      bursts: 1,
      duration: 2400,
    },
  },
];

export const DEFAULT_STICKER_TEMPLATES: StickerTemplate[] = [
  {code: 'cat', name: '猫耳', emoji: '🐱', config: {renderer: 'cat', emoji: '🐱', anchor: 'top', scale: 1, offsetY: 0, sway: true}},
  {code: 'sunglasses', name: '墨镜', emoji: '🕶', config: {renderer: 'sunglasses', emoji: '🕶', anchor: 'eyes', scale: 1, offsetY: 0, sway: false}},
  {code: 'crown', name: '皇冠', emoji: '👑', config: {renderer: 'crown', emoji: '👑', anchor: 'top', scale: 1, offsetY: 0, sway: true}},
  {code: 'blush', name: '腮红', emoji: '🌸', config: {renderer: 'blush', emoji: '🌸', anchor: 'cheek', scale: 1, offsetY: 0, sway: false}},
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: ParticleShape;
  rot: number;
  spin: number;
  gravity: number;
}

const TAU = Math.PI * 2;

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function num(value: unknown, fallback: number, min: number, max: number) {
  const v = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(v)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, v));
}

function pickOne<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const v = typeof value === 'string' ? (value.trim().toLowerCase() as T) : fallback;
  return allowed.includes(v) ? v : fallback;
}

function pair(value: unknown, fallback: [number, number], min: number, max: number): [number, number] {
  const list = Array.isArray(value) ? value : [];
  const a = num(list[0], fallback[0], min, max);
  const b = num(list[1], fallback[1], min, max);
  return a <= b ? [a, b] : [b, a];
}

const COLOR_RE = /^(#[0-9a-fA-F]{6}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.]+\s*)?\))$/;

function colors(value: unknown, fallback: string[]): string[] {
  const list = Array.isArray(value) ? value : [];
  const clean = list
    .filter((c): c is string => typeof c === 'string' && COLOR_RE.test(c.trim()))
    .map((c) => c.trim())
    .slice(0, 6);
  return clean.length ? clean : fallback;
}

/** 服务端下发的配置可能缺字段或被改坏，这里兜一层，保证喂给渲染的是合法值 */
export function normalizeParticleConfig(raw?: Partial<ParticleConfig> | null): ParticleConfig {
  const base = DEFAULT_EFFECT_TEMPLATES[0].config;
  const src = raw || {};
  return {
    spawn: pickOne(src.spawn, ['burst', 'fall', 'rise', 'ambient'] as const, base.spawn),
    shape: pickOne(src.shape, ['dot', 'rect', 'heart', 'star', 'ring'] as const, base.shape),
    count: Math.round(num(src.count, base.count, 4, 200)),
    colors: colors(src.colors, base.colors),
    speed: pair(src.speed, base.speed, 20, 900),
    size: pair(src.size, base.size, 2, 40),
    gravity: num(src.gravity, base.gravity, -800, 1000),
    life: pair(src.life, base.life, 0.2, 4),
    spin: num(src.spin, base.spin, -10, 10),
    ring: src.ring === undefined ? base.ring : !!src.ring,
    bursts: Math.round(num(src.bursts, base.bursts, 1, 5)),
    duration: Math.round(num(src.duration, base.duration, 300, 4000)),
  };
}

export function normalizeStickerConfig(raw?: Partial<StickerConfig> | null): StickerConfig {
  const src = raw || {};
  const renderer = pickOne(src.renderer, ['cat', 'sunglasses', 'crown', 'blush', 'emoji'] as const, 'emoji');
  return {
    renderer,
    emoji: typeof src.emoji === 'string' ? src.emoji.trim().slice(0, 8) : '✨',
    anchor: pickOne(src.anchor, ['eyes', 'top', 'cheek'] as const, 'top'),
    scale: num(src.scale, 1, 0.2, 2.5),
    offsetY: num(src.offsetY, 0, -1, 1),
    sway: !!src.sway,
  };
}

function heartPath(ctx: CanvasRenderingContext2D, size: number) {
  const s = size / 16;
  ctx.beginPath();
  ctx.moveTo(0, 4 * s);
  ctx.bezierCurveTo(0, 1 * s, -5 * s, -2 * s, -8 * s, 2 * s);
  ctx.bezierCurveTo(-11 * s, 6 * s, -4 * s, 11 * s, 0, 14 * s);
  ctx.bezierCurveTo(4 * s, 11 * s, 11 * s, 6 * s, 8 * s, 2 * s);
  ctx.bezierCurveTo(5 * s, -2 * s, 0, 1 * s, 0, 4 * s);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, size: number) {
  const r = size / 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.44;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

export class EffectLayer {
  private particles: Particle[] = [];
  private effects = new Map<string, EffectTemplate>();
  private stickers = new Map<string, StickerTemplate>();
  private sticker: StickerId = NO_STICKER;
  /** 贴纸自身的轻微动效相位 */
  private phase = 0;

  constructor() {
    this.setTemplates(DEFAULT_EFFECT_TEMPLATES, DEFAULT_STICKER_TEMPLATES);
  }

  /** 服务端下发模板：先清空再装载，保证运营改完立刻生效 */
  setTemplates(effects?: EffectTemplate[] | null, stickers?: StickerTemplate[] | null) {
    if (effects?.length) {
      this.effects.clear();
      effects.forEach((t) => this.effects.set(t.code, t));
    }
    if (stickers?.length) {
      this.stickers.clear();
      stickers.forEach((t) => this.stickers.set(t.code, t));
    }
    // 当前贴纸可能被运营删掉了，回落到不贴
    if (this.sticker !== NO_STICKER && !this.stickers.has(this.sticker)) {
      this.sticker = NO_STICKER;
    }
  }

  setSticker(id: StickerId) {
    this.sticker = id || NO_STICKER;
  }

  get currentSticker() {
    return this.sticker;
  }

  /** 触发一次特效，origin 为 0-1 归一化坐标（默认画面中心） */
  trigger(code: EffectKind, width: number, height: number, origin?: {x: number; y: number}) {
    const template = this.effects.get(code);
    if (!template) {
      return;
    }
    const cfg = template.config;
    const ox = (origin?.x ?? 0.5) * width;
    const oy = (origin?.y ?? 0.45) * height;
    const pick = () => cfg.colors[Math.floor(Math.random() * cfg.colors.length)];

    if (cfg.spawn === 'burst') {
      // 多段爆点：每次往后错开一点时间和位置，烟花那种一串接一串的手感
      for (let burst = 0; burst < cfg.bursts; burst++) {
        const bx = cfg.bursts > 1 ? ox + rand(-width * 0.16, width * 0.16) : ox;
        const by = cfg.bursts > 1 ? oy + rand(-height * 0.2, height * 0.1) : oy;
        const burstColor = cfg.bursts > 1 ? pick() : '';
        const delay = cfg.bursts > 1 ? -burst * (cfg.duration / 1000 / cfg.bursts) * 0.7 : 0;
        for (let i = 0; i < cfg.count; i++) {
          const angle = (TAU * i) / cfg.count + rand(-0.08, 0.08);
          const speed = rand(cfg.speed[0], cfg.speed[1]);
          this.particles.push({
            x: bx,
            y: by,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: delay,
            maxLife: rand(cfg.life[0], cfg.life[1]),
            size: rand(cfg.size[0], cfg.size[1]),
            color: burstColor || pick(),
            shape: cfg.shape === 'dot' && Math.random() > 0.55 ? 'star' : cfg.shape,
            rot: rand(0, TAU),
            spin: rand(-cfg.spin, cfg.spin),
            gravity: cfg.gravity,
          });
        }
      }
      if (cfg.ring) {
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            x: ox,
            y: oy,
            vx: 0,
            vy: 0,
            life: -i * 0.06,
            maxLife: 0.55,
            size: 20 + i * 26,
            color: 'rgba(255,255,255,0.75)',
            shape: 'ring',
            rot: 0,
            spin: 0,
            gravity: 0,
          });
        }
      }
      return;
    }

    for (let i = 0; i < cfg.count; i++) {
      const speed = rand(cfg.speed[0], cfg.speed[1]);
      const size = rand(cfg.size[0], cfg.size[1]);
      const color = pick();
      const life = rand(cfg.life[0], cfg.life[1]);
      if (cfg.spawn === 'fall') {
        this.particles.push({
          x: rand(0, width),
          y: rand(-height * 0.4, -10),
          vx: rand(-60, 60),
          vy: speed,
          life: rand(-0.4, 0),
          maxLife: life,
          size,
          color,
          shape: cfg.shape,
          rot: rand(0, TAU),
          spin: rand(-cfg.spin, cfg.spin),
          gravity: cfg.gravity,
        });
      } else if (cfg.spawn === 'rise') {
        this.particles.push({
          x: rand(width * 0.1, width * 0.9),
          y: height + rand(0, 80),
          vx: rand(-40, 40),
          vy: -speed,
          life: rand(-0.5, 0),
          maxLife: life,
          size,
          color,
          shape: cfg.shape,
          rot: rand(-0.4, 0.4),
          spin: rand(-cfg.spin, cfg.spin),
          gravity: cfg.gravity,
        });
      } else {
        this.particles.push({
          x: rand(0, width),
          y: rand(0, height),
          vx: rand(-speed * 0.4, speed * 0.4),
          vy: cfg.gravity < 0 ? -speed : speed * 0.6,
          life: rand(0, 0.3),
          maxLife: life,
          size,
          color,
          shape: cfg.shape,
          rot: rand(0, TAU),
          spin: rand(-cfg.spin, cfg.spin),
          gravity: cfg.gravity,
        });
      }
    }
  }

  get active() {
    return this.particles.length > 0 || this.sticker !== NO_STICKER;
  }

  /** 每帧调用：在已绘制好的画面上叠贴纸与粒子（清屏由调用方负责） */
  draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    face: FaceGeometry,
    dt: number,
  ) {
    this.phase += dt;
    if (this.sticker !== NO_STICKER && face.found) {
      this.drawSticker(ctx, width, height, face);
    }
    if (!this.particles.length) {
      return;
    }
    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life < 0) {
        alive.push(p);
        continue;
      }
      if (p.life > p.maxLife) {
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const t = p.life / p.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.6) / 0.4);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === 'dot') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, TAU);
        ctx.fill();
      } else if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.shape === 'heart') {
        heartPath(ctx, p.size);
        ctx.fill();
      } else if (p.shape === 'star') {
        starPath(ctx, p.size);
        ctx.fill();
      } else {
        ctx.lineWidth = Math.max(1.5, p.size * 0.12);
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + t * 1.6), 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      alive.push(p);
    }
    this.particles = alive;
  }

  /** 贴纸按人脸尺寸定位，跟着头转、跟着远近缩放 */
  private drawSticker(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    face: FaceGeometry,
  ) {
    const template = this.stickers.get(this.sticker);
    if (!template) {
      return;
    }
    const cfg = template.config;
    const toX = (p: {x: number}) => p.x * width;
    const toY = (p: {y: number}) => (1 - p.y) * height;
    const faceW = face.width * width * cfg.scale;
    const faceH = face.height * height * cfg.scale;
    // 左右眼的连线角度，贴纸跟着头部轻微旋转
    const eyeL = {x: toX(face.leftEye), y: toY(face.leftEye)};
    const eyeR = {x: toX(face.rightEye), y: toY(face.rightEye)};
    const angle = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x);
    const bob = cfg.sway ? Math.sin(this.phase * 2.4) * faceH * 0.012 : 0;
    const offset = cfg.offsetY * faceH;

    ctx.save();
    ctx.translate((eyeL.x + eyeR.x) / 2, (eyeL.y + eyeR.y) / 2 + offset);
    ctx.rotate(angle * 0.6);

    if (cfg.renderer === 'cat') {
      const topY = -faceH * 0.62 + bob;
      const earW = faceW * 0.26;
      const earH = faceH * 0.3;
      [-1, 1].forEach((dir) => {
        ctx.save();
        ctx.translate(dir * faceW * 0.34, topY);
        ctx.rotate(dir * 0.16);
        const grad = ctx.createLinearGradient(0, -earH, 0, 0);
        grad.addColorStop(0, '#2b2b33');
        grad.addColorStop(1, '#4a4a58');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-earW / 2, 0);
        ctx.quadraticCurveTo(0, -earH * 1.15, earW / 2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff9dc0';
        ctx.beginPath();
        ctx.moveTo(-earW * 0.22, -earH * 0.05);
        ctx.quadraticCurveTo(0, -earH * 0.72, earW * 0.22, -earH * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    } else if (cfg.renderer === 'sunglasses') {
      const w = faceW * 0.92;
      const h = faceH * 0.2;
      ctx.fillStyle = 'rgba(20,22,30,0.9)';
      const lensW = w * 0.44;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        const cx = dir * w * 0.24;
        const r = h * 0.55;
        if (ctx.roundRect) {
          ctx.roundRect(cx - lensW / 2, -r, lensW, h, r);
        } else {
          ctx.rect(cx - lensW / 2, -r, lensW, h);
        }
        ctx.fill();
      });
      ctx.strokeStyle = 'rgba(20,22,30,0.9)';
      ctx.lineWidth = Math.max(2, h * 0.12);
      ctx.beginPath();
      ctx.moveTo(-w * 0.24 + lensW / 2, 0);
      ctx.lineTo(w * 0.24 - lensW / 2, 0);
      ctx.stroke();
    } else if (cfg.renderer === 'crown') {
      const w = faceW * 0.62;
      const h = faceH * 0.26;
      const topY = -faceH * 0.72 + bob;
      const grad = ctx.createLinearGradient(0, topY - h, 0, topY);
      grad.addColorStop(0, '#ffe066');
      grad.addColorStop(1, '#f5a623');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w / 2, topY);
      ctx.lineTo(-w / 2, topY - h * 0.55);
      ctx.lineTo(-w * 0.22, topY - h * 0.18);
      ctx.lineTo(0, topY - h);
      ctx.lineTo(w * 0.22, topY - h * 0.18);
      ctx.lineTo(w / 2, topY - h * 0.55);
      ctx.lineTo(w / 2, topY);
      ctx.closePath();
      ctx.fill();
    } else if (cfg.renderer === 'blush') {
      const rx = faceW * 0.16;
      const ry = faceH * 0.08;
      ctx.fillStyle = 'rgba(255,140,170,0.42)';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.ellipse(dir * faceW * 0.3, faceH * 0.12, rx, ry, 0, 0, TAU);
        ctx.fill();
      });
    } else {
      // 通用 emoji 贴纸：运营在管理端填个 emoji 就能上架，不用改代码
      const size = faceW * 0.5 * (cfg.anchor === 'cheek' ? 0.6 : 1);
      const y = (cfg.anchor === 'top' ? -faceH * 0.72 : cfg.anchor === 'cheek' ? faceH * 0.14 : 0) + bob;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.max(12, size)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      if (cfg.anchor === 'cheek') {
        [-1, 1].forEach((dir) => ctx.fillText(cfg.emoji || '✨', dir * faceW * 0.32, y));
      } else {
        ctx.fillText(cfg.emoji || '✨', 0, y);
      }
    }
    ctx.restore();
  }
}