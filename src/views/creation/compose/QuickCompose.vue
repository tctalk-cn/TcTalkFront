<!-- QuickCompose.vue 一键成片：模板套用 + 多素材混剪 + 转场 + 背景音乐 -->
<template>
  <div class="quick-compose">
    <van-nav-bar
        title="一键成片"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <!-- 顶部说明 -->
    <div class="qc-hero">
      <div class="qc-hero__text">
        <p class="qc-hero__title">选个模板，挑几个素材，一键出片</p>
        <p class="qc-hero__desc">自动统一画幅、加转场与镜头运动，铺上背景音乐，直接可发布</p>
      </div>
      <div class="qc-hero__badge">{{ clips.length }}/{{ MAX_CLIPS }}</div>
    </div>

    <!-- 成片模板：点一张卡片就把画幅/转场/调色/节奏/音乐情绪整套套上 -->
    <section class="qc-card">
      <div class="qc-card__head">
        <span class="qc-card__title">成片模板</span>
        <span class="qc-card__hint">{{ presetsLoading ? '加载中…' : `${presets.length} 个模板` }}</span>
      </div>
      <div class="qc-tpl">
        <div
            class="qc-tpl__item"
            :class="{active: !selectedPresetId}"
            @click="clearPreset"
        >
          <div class="qc-tpl__cover qc-tpl__cover--none">
            <van-icon name="setting-o" size="1.1rem"/>
          </div>
          <span class="qc-tpl__name">自选</span>
          <span class="qc-tpl__tip">手动调</span>
        </div>
        <div
            v-for="tpl in presets"
            :key="tpl.id"
            class="qc-tpl__item"
            :class="{active: selectedPresetId === tpl.id}"
            @click="applyPreset(tpl)"
        >
          <div class="qc-tpl__cover" :style="coverStyle(tpl)">
            <img
                v-if="tpl.coverUrl && !coverFailures.has(tpl.id)"
                :src="tpl.coverUrl"
                alt=""
                @error="markCoverFailed(tpl.id)"
            />
            <!-- 没有封面或图片挂了就退回渐变+名字，卡片不至于开天窗 -->
            <span v-if="!tpl.coverUrl || coverFailures.has(tpl.id)" class="qc-tpl__cover-text">
              <van-icon :name="presetIcon(tpl)"/>
              {{ tpl.name }}
            </span>
            <span v-if="tpl.badge" class="qc-tpl__badge">{{ tpl.badge }}</span>
            <van-icon v-if="selectedPresetId === tpl.id" name="success" class="qc-tpl__check"/>
          </div>
          <span class="qc-tpl__name">{{ tpl.name }}</span>
          <span class="qc-tpl__tip">{{ tpl.segmentSeconds }}s · {{ lookName(tpl.look) }}</span>
        </div>
      </div>
      <p class="qc-tip">{{ activePreset ? activePreset.intro : '模板会把画幅、转场、节奏、调色和音乐情绪一次配好，挑好后下面还能继续微调' }}</p>
    </section>

    <!-- 素材 -->
    <section class="qc-card">
      <div class="qc-card__head">
        <span class="qc-card__title">素材</span>
        <span class="qc-card__hint">按顺序拼接，可左右调序</span>
      </div>
      <div class="qc-clips">
        <div v-for="(clip, index) in clips" :key="clip.uid" class="qc-clip">
          <img v-if="clip.kind === 'image'" :src="clip.url" alt=""/>
          <video v-else :src="clip.url + '#t=0.1'" preload="metadata" muted playsinline></video>
          <span class="qc-clip__index">{{ index + 1 }}</span>
          <span class="qc-clip__badge">{{ clipLabel(clip) }}</span>
          <span class="qc-clip__motion">{{ motionLabel(index) }}</span>
          <span class="qc-clip__del" @click="removeClip(index)"><van-icon name="cross"/></span>
          <div class="qc-clip__move">
            <van-icon name="arrow-left" @click.stop="moveClip(index, -1)"/>
            <van-icon name="arrow" @click.stop="moveClip(index, 1)"/>
          </div>
        </div>
        <van-uploader
            v-if="clips.length < MAX_CLIPS"
            multiple
            accept="video/*,image/*"
            :after-read="onPick"
        >
          <div class="qc-add">
            <van-icon name="plus" size="1.1rem"/>
            <span>添加素材</span>
            <em>视频 / 图片</em>
          </div>
        </van-uploader>
      </div>
      <p v-if="!clips.length" class="qc-empty">先加两个素材试试，图片和视频可以混着来</p>
    </section>

    <!-- 画幅与风格 -->
    <section class="qc-card">
      <div class="qc-card__head">
        <span class="qc-card__title">画面</span>
        <span class="qc-card__hint">{{ activePreset ? `${activePreset.name} · 可微调` : '比例与调色只影响成片' }}</span>
      </div>

      <div class="qc-row">
        <span class="qc-row__label">画幅</span>
        <div class="qc-chips">
          <span
              v-for="item in ratios"
              :key="item.value"
              class="qc-chip"
              :class="{active: ratio === item.value}"
              @click="ratio = item.value"
          >{{ item.label }}</span>
        </div>
      </div>

      <div class="qc-row qc-row--wrap">
        <span class="qc-row__label">风格</span>
        <div class="qc-styles">
          <div
              v-for="item in styles"
              :key="item.key"
              class="qc-style"
              :class="{active: activeStyleKey === item.key}"
              @click="applyStyle(item)"
          >
            <span class="qc-style__dot" :style="{background: item.color}"/>
            <span class="qc-style__name">{{ item.name }}</span>
          </div>
        </div>
      </div>

      <div class="qc-row">
        <span class="qc-row__label">单段时长</span>
        <van-slider
            v-model="segmentSeconds"
            class="qc-slider"
            :min="2"
            :max="8"
            :step="1"
            bar-height="3px"
            active-color="#ee5b3f"
        />
        <span class="qc-row__value">{{ segmentSeconds }}s</span>
      </div>
      <p class="qc-tip">图片按这个时长停留，视频超出部分自动裁掉；模板会给每段配上不同的镜头运动</p>
    </section>

    <!-- 背景音乐 -->
    <section class="qc-card">
      <div class="qc-card__row" @click="showBgmPicker = true">
        <span class="qc-card__title qc-card__title--inline">背景音乐</span>
        <div class="qc-card__value">
          <template v-if="selectedBgm">
            <span class="qc-dot" :style="{background: selectedBgm.coverColor}"/>
            <span class="qc-bgm-name">{{ selectedBgm.name }}</span>
            <span class="qc-bgm-mood">{{ selectedBgm.mood }}</span>
          </template>
          <span v-else-if="activePreset?.bgmCategory" class="qc-bgm-auto">自动配{{ activePreset.bgmCategory }}</span>
          <span v-else class="qc-placeholder">去音乐库挑一首</span>
          <van-icon name="arrow" class="qc-arrow"/>
        </div>
      </div>
      <div v-if="selectedBgm" class="qc-bgm-panel">
        <div class="qc-row qc-row--tight">
          <span class="qc-row__label">音乐音量</span>
          <van-slider
              v-model="bgmVolume"
              class="qc-slider"
              :min="0"
              :max="1"
              :step="0.05"
              bar-height="3px"
              active-color="#ee5b3f"
          />
          <span class="qc-row__value">{{ Math.round(bgmVolume * 100) }}%</span>
        </div>
        <div class="qc-bgm-actions">
          <span class="qc-bgm-actions__tip">音乐自动循环到成片结束</span>
          <span class="qc-bgm-actions__clear" @click.stop="selectedBgm = null">不用音乐</span>
        </div>
      </div>
      <p v-else-if="activePreset?.bgmCategory" class="qc-tip">
        没有手动选音乐时，会按模板自动挑一首「{{ activePreset.bgmCategory }}」风格的曲子，不想用的话进去挑一首或点「不用音乐」
      </p>
      <p v-else class="qc-tip">不选音乐也能出片，素材会合成一条无声成片</p>
    </section>

    <!-- 标题 -->
    <section class="qc-card">
      <van-field
          v-model="title"
          label="片头标题"
          placeholder="选填，会压在画面顶部"
          maxlength="24"
          show-word-limit
      />
    </section>

    <div class="qc-summary">
      预计成片 <b>{{ estimateSeconds.toFixed(0) }} 秒</b> · {{ clips.length }} 个素材 · {{ ratioLabel }}
      <template v-if="activePreset"> · {{ activePreset.name }}</template>
    </div>

    <!-- 底部操作 -->
    <div class="qc-actions">
      <van-button
          type="primary"
          round
          block
          color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
          :disabled="clips.length === 0"
          :loading="composing"
          loading-text="正在出片…"
          @click="onCompose"
      >
        {{ clips.length ? '一键生成成片' : '请先添加素材' }}
      </van-button>
    </div>

    <!-- 曲库 -->
    <BgmPicker v-model:show="showBgmPicker" v-model="selectedBgm" :preview-volume="bgmVolume" channel="video"/>

    <!-- 渲染中 -->
    <div v-if="composing" class="qc-mask">
      <div class="qc-render">
        <div class="qc-render__card">
          <div class="qc-render__bars">
            <span v-for="n in 5" :key="n" :style="{animationDelay: `${n * 0.12}s`}"/>
          </div>
          <p class="qc-render__title">正在合成成片</p>
          <p class="qc-render__tip">{{ renderTip }}</p>
          <p class="qc-render__elapsed">已用 {{ elapsed }} 秒，素材多时大约需要 30–90 秒</p>
          <div class="qc-render__bar"><i :style="{width: progressPercent + '%'}"/></div>
        </div>
      </div>
    </div>

    <!-- 结果 -->
    <van-popup v-model:show="showResult" round position="bottom" :style="{height: '88%'}" @closed="stopResultVideo">
      <div class="qc-result">
        <div class="qc-result__header">
          <span>成片预览</span>
          <van-icon name="cross" @click="showResult = false"/>
        </div>
        <div class="qc-result__body">
          <div class="qc-result__player" :class="`qc-result__player--${resultRatioClass}`">
            <video
                v-if="result.videoUrl"
                ref="resultVideoRef"
                :src="result.videoUrl"
                :poster="result.coverUrl"
                controls
                playsinline
                preload="metadata"
            />
          </div>
          <div class="qc-result__meta">
            <span>{{ formatDuration(result.durationInSec) }}</span>
            <span>{{ result.ratio }}</span>
            <span>{{ formatSize(result.sizeInBytes) }}</span>
            <span v-if="result.bgmName">BGM · {{ result.bgmName }}</span>
            <span v-if="activePreset">{{ activePreset.name }}</span>
          </div>

          <div class="qc-result__publish">
            <div class="qc-card__row" @click="openAlbumPicker">
              <span class="qc-row__label">发布到专辑</span>
              <div class="qc-card__value">
                <template v-if="selectedAlbum">
                  <img class="qc-album-cover" :src="selectedAlbum.coverUrl" alt=""/>
                  <span>{{ selectedAlbum.name }}</span>
                </template>
                <span v-else class="qc-placeholder">请选择专辑</span>
                <van-icon name="arrow" class="qc-arrow"/>
              </div>
            </div>
          </div>
        </div>
        <div class="qc-result__footer">
          <van-button round plain type="primary" @click="onCompose">重新生成</van-button>
          <van-button
              round
              type="primary"
              color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
              :loading="publishing"
              @click="onPublish"
          >发布成片</van-button>
        </div>
      </div>
    </van-popup>

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" round position="bottom" :style="{height: '60%'}">
      <div class="qc-picker">
        <div class="qc-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </div>
        <div class="qc-picker__body">
          <van-empty v-if="!albums.length" description="还没有专辑">
            <van-button size="small" type="primary" round @click="goCreateAlbum">去创建专辑</van-button>
          </van-empty>
          <div
              v-for="album in albums"
              :key="album.id"
              class="qc-picker__item"
              :class="{active: selectedAlbum?.id === album.id}"
              @click="selectAlbum(album)"
          >
            <img class="qc-picker__cover" :src="album.coverUrl" alt=""/>
            <div class="qc-picker__info">
              <div class="qc-picker__name">{{ album.name }}</div>
              <div class="qc-picker__meta">共 {{ mediaCountOf(album) }} 个作品</div>
            </div>
            <van-icon v-if="selectedAlbum?.id === album.id" name="success" class="qc-picker__check"/>
          </div>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import BgmPicker from "@/views/creation/components/BgmPicker.vue";
import {type BgmTrack} from "@/api/creation/bgm_api.ts";
import {
  type ComposePreset,
  type ComposeResult,
  fetchComposePresets,
  useQuickCompose,
} from "@/api/creation/compose_api.ts";
import {takeComposeFiles} from "@/views/creation/compose/compose_draft.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import type {Album} from "@/models/album.ts";

const router = useRouter();
const albumStore = useAlbumStore();
const videoStore = useVideoStore();

const MAX_CLIPS = 12;
const MAX_SIZE_MB = 500;
const LAST_ALBUM_KEY = "tc-last-upload-album";

interface Clip {
  uid: string;
  file: File;
  url: string;
  kind: "video" | "image";
  duration: number;
}

const clips = ref<Clip[]>([]);
const ratio = ref("9:16");
/** 转场与调色直接暴露在成片请求里，模板和手动风格都写这两个值 */
const transition = ref("dissolve");
const look = ref("warm");
const segmentSeconds = ref(3);
const selectedBgm = ref<BgmTrack | null>(null);
const bgmVolume = ref(0.4);
const showBgmPicker = ref(false);
const title = ref("");

/* ------------------------------ 成片模板 ------------------------------ */
const presets = ref<ComposePreset[]>([]);
const presetsLoading = ref(false);
const selectedPresetId = ref("");
const activePreset = computed<ComposePreset | null>(
    () => presets.value.find((item) => item.id === selectedPresetId.value) || null,
);

const coverStyle = (tpl: ComposePreset) => ({
  background: tpl.coverColor || "linear-gradient(135deg, #ff8a5c, #ee5b3f)",
});

/** 封面图加载失败的方案，失败后退回渐变底，避免出现空白卡片 */
const coverFailures = ref<Set<string>>(new Set());

const markCoverFailed = (id: string) => {
  const next = new Set(coverFailures.value);
  next.add(id);
  coverFailures.value = next;
};

/** 内置方案没配封面图时用图标区分风格，比纯渐变一眼更好认 */
const PRESET_ICONS: Record<string, string> = {
  beat: "music-o",
  travel: "location-o",
  food: "shop-o",
  pet: "like-o",
  retro: "photo-o",
  love: "like",
  memory: "clock-o",
  family: "friends-o",
  sport: "fire-o",
  unbox: "gift-o",
  citywalk: "guide-o",
  wedding: "diamond-o",
  clean: "edit",
  slowlife: "smile-o",
  festival: "bell",
  street: "star-o",
  epic: "video-o",
  square: "apps-o",
};

const presetIcon = (tpl: ComposePreset) => PRESET_ICONS[tpl.id.replace("builtin:", "")] || "play-circle-o";

const LOOK_NAMES: Record<string, string> = {
  none: "原色",
  warm: "暖调",
  film: "胶片",
  vivid: "鲜艳",
  cool: "冷调",
};

const lookName = (value?: string) => LOOK_NAMES[String(value || "none")] || "原色";

/** 套用模板：把画幅、转场、调色、节奏、音乐音量一次写好，用户还能继续微调 */
const applyPreset = (tpl: ComposePreset) => {
  selectedPresetId.value = tpl.id;
  if (tpl.ratio) ratio.value = tpl.ratio;
  if (tpl.transition) transition.value = tpl.transition;
  if (tpl.look) look.value = tpl.look;
  if (tpl.segmentSeconds) segmentSeconds.value = Math.min(8, Math.max(2, tpl.segmentSeconds));
  if (tpl.bgmVolume != null) bgmVolume.value = Math.min(1, Math.max(0, tpl.bgmVolume));
  showToast(`已套用「${tpl.name}」`);
};

/** 取消模板：保留当前参数，只是不再带 presetId 请求后端默认风格 */
const clearPreset = () => {
  selectedPresetId.value = "";
};

const loadPresets = async () => {
  presetsLoading.value = true;
  try {
    presets.value = await fetchComposePresets(30);
  } catch (e: any) {
    presets.value = [];
  } finally {
    presetsLoading.value = false;
  }
};

/** 模板的镜头运动序列，按素材顺序循环，缩略图上标出来让用户知道这段会怎么动 */
const MOTION_NAMES: Record<string, string> = {
  zoomIn: "推近",
  zoomOut: "拉远",
  panLeft: "左移",
  panRight: "右移",
  zoomInSlow: "慢推",
  none: "静止",
};

const motionAt = (index: number) => {
  const list = activePreset.value?.motions?.length ? activePreset.value.motions : ["zoomIn", "panRight"];
  return list[index % list.length];
};

const motionLabel = (index: number) => MOTION_NAMES[motionAt(index)] || "推近";

/* ------------------------------ 渲染与结果 ------------------------------ */
const composing = ref(false);
const elapsed = ref(0);
const renderTip = ref("");
const showResult = ref(false);
const result = ref<ComposeResult>({} as ComposeResult);
const resultRatioClass = computed(() => {
  const value = result.value?.ratio || ratio.value;
  if (value === "1:1") return "square";
  if (value === "16:9") return "wide";
  return "tall";
});
const resultVideoRef = ref<HTMLVideoElement | null>(null);
/** 渲染进度只做心理预期，按素材量粗估耗时，最多到 96% 等后端返回 */
const progressPercent = computed(() => {
  const expected = 10 + clips.value.length * 7;
  return Math.min(96, Math.round((elapsed.value / expected) * 100));
});

const albums = ref<Album[]>([]);
const selectedAlbum = ref<Album | null>(null);
const showAlbumPicker = ref(false);
const publishing = ref(false);

const ratios = [
  {value: "9:16", label: "竖屏 9:16"},
  {value: "1:1", label: "方形 1:1"},
  {value: "16:9", label: "横屏 16:9"},
];

/** 风格 = 转场 + 调色，只给用户可感知的组合，不暴露底层参数 */
const styles = [
  {key: "fresh", name: "清新", color: "#34B3A0", transition: "dissolve", look: "warm"},
  {key: "film", name: "电影", color: "#6C7BFF", transition: "fadeblack", look: "film"},
  {key: "beat", name: "燃向", color: "#FF5A5F", transition: "zoomin", look: "vivid"},
  {key: "clean", name: "简约", color: "#9AA4B2", transition: "none", look: "none"},
];

/** 当前画面对应的风格芯片，模板套用后也会落到某个芯片上 */
const activeStyleKey = computed(() => {
  const hit = styles.find((s) => s.look === look.value && s.transition === transition.value);
  return hit?.key || "";
});

const applyStyle = (item: typeof styles[number]) => {
  look.value = item.look;
  transition.value = item.transition;
};

const ratioLabel = computed(() => ratios.find((r) => r.value === ratio.value)?.label || ratio.value);

const estimateSeconds = computed(() => {
  if (!clips.value.length) return 0;
  const per = clips.value.map((clip) =>
      clip.kind === "image" ? segmentSeconds.value : Math.min(clip.duration || segmentSeconds.value, segmentSeconds.value));
  const sum = per.reduce((a, b) => a + b, 0);
  const overlap = transition.value === "none" ? 0 : 0.5 * (clips.value.length - 1);
  return Math.max(1, sum - overlap);
});

const clipLabel = (clip: Clip) => {
  if (clip.kind === "image") return "图片";
  return clip.duration ? `${clip.duration.toFixed(1)}s` : "视频";
};

const formatDuration = (seconds?: number) => {
  const total = Math.round(seconds || 0);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const formatSize = (bytes?: number) => {
  const size = Number(bytes || 0);
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  if (size >= 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${size} B`;
};

const readVideoDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const el = document.createElement("video");
      const url = URL.createObjectURL(file);
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const duration = Number.isFinite(el.duration) ? el.duration : 0;
        URL.revokeObjectURL(url);
        resolve(duration);
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      el.src = url;
    });

/** 统一入口：上传页带过来的文件、页面里现选的文件都走这里 */
const addFiles = async (files: File[]) => {
  for (const file of files) {
    if (!file) continue;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      showToast(`${file.name} 超过 ${MAX_SIZE_MB}MB，已跳过`);
      continue;
    }
    if (clips.value.length >= MAX_CLIPS) {
      showToast(`最多 ${MAX_CLIPS} 个素材`);
      break;
    }
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) {
      showToast(`${file.name} 不是图片或视频`);
      continue;
    }
    const duration = isVideo ? await readVideoDuration(file) : 0;
    clips.value.push({
      uid: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      file,
      url: URL.createObjectURL(file),
      kind: isVideo ? "video" : "image",
      duration,
    });
  }
  if (!title.value && clips.value.length) {
    title.value = clips.value[0].file.name.replace(/\.[^.]+$/, "").slice(0, 24);
  }
};

const onPick = async (item: any) => {
  const items = Array.isArray(item) ? item : [item];
  await addFiles(items.map((entry: any) => entry?.file).filter(Boolean));
};

const removeClip = (index: number) => {
  const [clip] = clips.value.splice(index, 1);
  if (clip) URL.revokeObjectURL(clip.url);
};

const moveClip = (index: number, delta: number) => {
  const target = index + delta;
  if (target < 0 || target >= clips.value.length) return;
  const list = clips.value;
  [list[index], list[target]] = [list[target], list[index]];
};

const RENDER_TIPS = [
  "正在统一每个素材的画幅…",
  "正在拼接素材并加转场…",
  "正在给每段加镜头运动…",
  "正在调色并压片头标题…",
  "正在铺背景音乐…",
  "正在导出 MP4…",
];

let tipTimer: number | undefined;
let elapsedTimer: number | undefined;

const startTimers = () => {
  elapsed.value = 0;
  renderTip.value = RENDER_TIPS[0];
  elapsedTimer = window.setInterval(() => {
    elapsed.value += 1;
  }, 1000);
  let i = 0;
  tipTimer = window.setInterval(() => {
    i = Math.min(i + 1, RENDER_TIPS.length - 1);
    renderTip.value = RENDER_TIPS[i];
  }, 4500);
};

const stopTimers = () => {
  if (tipTimer) window.clearInterval(tipTimer);
  if (elapsedTimer) window.clearInterval(elapsedTimer);
  tipTimer = undefined;
  elapsedTimer = undefined;
};

const onCompose = async () => {
  if (!clips.value.length) {
    showToast("请先添加素材");
    return;
  }
  if (composing.value) return;
  composing.value = true;
  showResult.value = false;
  startTimers();
  try {
    const res = await useQuickCompose({
      files: clips.value.map((c) => c.file),
      ratio: ratio.value,
      transition: transition.value,
      look: look.value,
      segmentSeconds: segmentSeconds.value,
      bgmId: selectedBgm.value?.id,
      bgmVolume: bgmVolume.value,
      title: title.value.trim(),
      presetId: selectedPresetId.value || undefined,
    });
    if (Number(res.code) !== 200 || !res.data?.videoUrl) {
      throw new Error(res.message || "成片失败，请重试");
    }
    result.value = res.data;
    showResult.value = true;
    showToast("成片已生成");
  } catch (e: any) {
    const message = e?.response?.data?.message || e?.message || "成片失败，请重试";
    showToast(message);
  } finally {
    composing.value = false;
    stopTimers();
  }
};

const stopResultVideo = () => {
  resultVideoRef.value?.pause();
};

const loadAlbums = async () => {
  try {
    const data = await albumStore.loadAlbums("0", 30);
    albums.value = Array.isArray(data) ? data : [];
  } catch (e) {
    albums.value = [];
  }
};

const initDefaultAlbum = async () => {
  const localLast = localStorage.getItem(LAST_ALBUM_KEY) || "";
  let serverLast: Album | null = null;
  try {
    serverLast = await albumStore.queryLastSelected();
  } catch (e) {
    serverLast = null;
  }
  const lastId = String(serverLast?.id || localLast || "");
  selectedAlbum.value = albums.value.find((a) => String(a.id) === lastId) || albums.value[0] || null;
};

const openAlbumPicker = () => {
  if (!albums.value.length) {
    showToast("还没有专辑，请先创建专辑");
    return;
  }
  showAlbumPicker.value = true;
};

const selectAlbum = (album: Album) => {
  selectedAlbum.value = album;
  showAlbumPicker.value = false;
};

const mediaCountOf = (album: Album) => Number((album as any).mediaCount ?? (album as any).mediaNum ?? 0);

const goCreateAlbum = () => {
  showAlbumPicker.value = false;
  router.push({name: "albumCreate"});
};

const onPublish = async () => {
  if (!result.value?.videoUrl) {
    showToast("还没有成片");
    return;
  }
  if (!selectedAlbum.value) {
    showToast("请选择发布到哪个专辑");
    openAlbumPicker();
    return;
  }
  publishing.value = true;
  try {
    const album = selectedAlbum.value;
    await videoStore.videoCreator({
      title: (title.value.trim() || "我的成片").slice(0, 40),
      description: "",
      coverUrl: result.value.coverUrl || album.coverUrl || "",
      playUrl: result.value.videoUrl,
      height: result.value.height || 0,
      width: result.value.width || 0,
      sizeInBytes: result.value.sizeInBytes || 0,
      durationInMs: Math.round((result.value.durationInSec || 0) * 1000),
      permissions: 0,
      albumId: String(album.id),
      albumName: album.name,
      mediaType: 0,
      tags: "",
    } as any);
    localStorage.setItem(LAST_ALBUM_KEY, String(album.id));
    showResult.value = false;
    showToast("成片已发布");
    setTimeout(() => router.replace({name: "home"}), 600);
  } catch (e: any) {
    showToast(e?.message || "发布失败，请重试");
  } finally {
    publishing.value = false;
  }
};

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
    return;
  }
  router.replace({name: "home"});
};

onMounted(async () => {
  // 上传页已经选过素材时直接带进来，用户不用再挑一遍
  const incoming = takeComposeFiles();
  if (incoming.length) {
    await addFiles(incoming);
    showToast(`已带入 ${incoming.length} 个素材，选个模板就能出片`);
  }
  loadPresets();
  await loadAlbums();
  await initDefaultAlbum();
});

onBeforeUnmount(() => {
  stopTimers();
  clips.value.forEach((clip) => URL.revokeObjectURL(clip.url));
});
</script>

<style lang="scss" scoped>
.quick-compose {
  min-height: 100%;
  background: #f5f6f8;
  padding-bottom: 5.5rem;
  box-sizing: border-box;
}

.qc-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0.6rem 0.6rem 0;
  padding: 0.8rem 0.9rem;
  border-radius: 0.8rem;
  color: #fff;
  background: linear-gradient(135deg, #ff8a5c 0%, #ee5b3f 55%, #d94a8c 100%);
  box-shadow: 0 0.3rem 0.9rem rgba(238, 91, 63, 0.24);

  &__title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
  }

  &__desc {
    margin: 0.25rem 0 0;
    font-size: 0.68rem;
    line-height: 1.5;
    opacity: 0.9;
  }

  &__badge {
    flex-shrink: 0;
    margin-left: 0.6rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    font-size: 0.7rem;
    font-weight: 600;
    background: rgba(255, 255, 255, 0.24);
  }
}

.qc-card {
  margin: 0.6rem;
  padding: 0.7rem 0.8rem;
  background: #fff;
  border-radius: 0.7rem;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.55rem;
  }

  &__title {
    font-size: 0.85rem;
    font-weight: 600;
    color: #222;

    &--inline {
      margin: 0;
    }
  }

  &__hint {
    font-size: 0.66rem;
    color: #b3b8c2;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    max-width: 72%;
    font-size: 0.8rem;
    color: #333;
  }
}

/* 模板卡片：横向滑动，卡片窄一点一屏能看到三张半，方便横向比较 */
.qc-tpl {
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  padding-bottom: 0.15rem;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex: 0 0 5.1rem;
    scroll-snap-align: start;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.2rem;
    border-radius: 0.55rem;
    border: 1px solid transparent;

    &.active {
      border-color: #ffc9b6;
      background: #fff7f3;
    }
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: 0.45rem;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &--none {
      color: #b6bdc9;
      background: #f3f5f8;
      border: 1px dashed #dde2ea;
    }
  }

  &__cover-text {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.12rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: #fff;
    letter-spacing: 0.04rem;
    text-align: center;
    padding: 0 0.2rem;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);

    .van-icon {
      font-size: 1.05rem;
    }
  }

  &__badge {
    position: absolute;
    top: 0.2rem;
    left: 0.2rem;
    padding: 0 0.25rem;
    border-radius: 0.35rem;
    font-size: 0.55rem;
    line-height: 1rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.38);
  }

  &__check {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.62rem;
    color: #fff;
    background: #ee5b3f;
  }

  &__name {
    font-size: 0.72rem;
    color: #222;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__tip {
    font-size: 0.58rem;
    color: #aab2bf;
    text-align: center;
    white-space: nowrap;
  }

  &__loading {
    flex: 0 0 5.1rem;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.qc-clips {
  display: grid;
  /* 用 auto-fill + 固定下限：手机上是 3 列缩略图，宽屏也不会把单块放大到半屏 */
  grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr));
  gap: 0.4rem;

  :deep(.van-uploader),
  :deep(.van-uploader__wrapper) {
    width: 100%;
    height: 100%;
  }
}

.qc-clip {
  position: relative;
  aspect-ratio: 3 / 4;
  border-radius: 0.5rem;
  overflow: hidden;
  background: #1c1f26;

  img,
  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__index {
    position: absolute;
    top: 0.2rem;
    left: 0.2rem;
    width: 1.05rem;
    height: 1.05rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6rem;
    font-weight: 600;
    color: #fff;
    background: rgba(0, 0, 0, 0.45);
  }

  &__badge {
    position: absolute;
    left: 0.2rem;
    bottom: 0.2rem;
    padding: 0.02rem 0.28rem;
    border-radius: 0.4rem;
    font-size: 0.58rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.45);
  }

  &__motion {
    position: absolute;
    left: 0.2rem;
    bottom: 1.2rem;
    padding: 0.02rem 0.26rem;
    border-radius: 0.4rem;
    font-size: 0.55rem;
    color: #fff;
    background: rgba(238, 91, 63, 0.72);
  }

  &__del {
    position: absolute;
    top: 0.15rem;
    right: 0.15rem;
    width: 1.05rem;
    height: 1.05rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.5);
  }

  &__move {
    position: absolute;
    right: 0.15rem;
    bottom: 0.15rem;
    display: flex;
    gap: 0.15rem;

    .van-icon {
      width: 1.05rem;
      height: 1.05rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.6rem;
      color: #fff;
      background: rgba(0, 0, 0, 0.5);
    }
  }
}

.qc-add {
  width: 100%;
  aspect-ratio: 3 / 4;
  border: 1px dashed #d8dde6;
  border-radius: 0.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  background: #fafbfd;
  color: #8d97a6;
  font-size: 0.72rem;

  em {
    font-style: normal;
    font-size: 0.6rem;
    color: #b9c0cb;
  }
}

.qc-empty {
  margin: 0.4rem 0 0;
  font-size: 0.68rem;
  color: #b3b8c2;
}

.qc-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0;

  &--wrap {
    align-items: flex-start;
  }

  &--tight {
    padding: 0.1rem 0 0.25rem;
  }

  &__label {
    flex-shrink: 0;
    font-size: 0.78rem;
    color: #444;
  }

  &__value {
    width: 2.2rem;
    text-align: right;
    font-size: 0.72rem;
    color: #888;
  }
}

.qc-chips {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.qc-chip {
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  font-size: 0.7rem;
  color: #5d6a7e;
  background: #f3f5f8;

  &.active {
    color: #fff;
    background: linear-gradient(135deg, #ff8a5c, #ee5b3f);
  }
}

.qc-slider {
  flex: 1;
  margin: 0 0.2rem;
}

.qc-styles {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  flex: 1;
}

.qc-style {
  display: flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.24rem 0.55rem;
  border: 1px solid #eceff4;
  border-radius: 999px;
  font-size: 0.7rem;
  color: #5d6a7e;
  background: #fff;

  &__dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
  }

  &.active {
    border-color: #ffc9b6;
    color: #ee5b3f;
    background: #fff7f3;
  }
}

.qc-tip {
  margin: 0.3rem 0 0;
  font-size: 0.66rem;
  color: #a9b1bd;
  line-height: 1.5;
}

.qc-dot {
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  flex-shrink: 0;
}

.qc-bgm-name {
  font-weight: 500;
  color: #222;
}

.qc-bgm-mood {
  padding: 0.05rem 0.3rem;
  border-radius: 0.6rem;
  font-size: 0.64rem;
  color: #ee5b3f;
  background: #fff1eb;
}

.qc-bgm-auto {
  padding: 0.05rem 0.35rem;
  border-radius: 0.6rem;
  font-size: 0.68rem;
  color: #ee5b3f;
  background: #fff1eb;
}

.qc-placeholder {
  font-size: 0.78rem;
  color: #bbb;
}

.qc-arrow {
  color: #ccc;
}

.qc-bgm-panel {
  margin-top: 0.3rem;
  padding: 0.5rem 0.55rem;
  border-radius: 0.55rem;
  background: #fbfbfd;
}

.qc-bgm-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.66rem;

  &__tip {
    color: #a2a2a2;
  }

  &__clear {
    color: #ee5b3f;
  }
}

.qc-summary {
  margin: 0.2rem 0.8rem 0;
  font-size: 0.68rem;
  color: #8d97a6;

  b {
    color: #ee5b3f;
  }
}

.qc-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.06);
}

/* 渲染中 */
.qc-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(17, 20, 26, 0.72);
  backdrop-filter: blur(6px);
}

.qc-render {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 1.6rem;
  text-align: center;
  color: #fff;

  &__card {
    width: 100%;
    max-width: 20rem;
    padding: 1.6rem 1.2rem 1.4rem;
    border-radius: 1.2rem;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.16);
    box-shadow: 0 1.2rem 3rem rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.42rem;
  }

  &__bar {
    width: 100%;
    height: 0.3rem;
    margin-top: 0.7rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #ffb38a, #ee5b3f);
      transition: width 0.6s ease;
    }
  }

  &__bars {
    display: flex;
    align-items: flex-end;
    gap: 0.25rem;
    height: 2.4rem;
    margin-bottom: 0.4rem;

    span {
      width: 0.32rem;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(180deg, #ffd0b8, #ee5b3f);
      transform-origin: bottom;
      animation: qc-beat 1s ease-in-out infinite;
    }
  }

  &__title {
    margin: 0;
    font-size: 0.98rem;
    font-weight: 600;
  }

  &__tip {
    margin: 0;
    font-size: 0.74rem;
    opacity: 0.85;
  }

  &__elapsed {
    margin: 0.2rem 0 0;
    font-size: 0.66rem;
    opacity: 0.6;
  }
}

@keyframes qc-beat {
  0%, 100% {
    transform: scaleY(0.35);
  }
  50% {
    transform: scaleY(1);
  }
}

/* 结果 */
.qc-result {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f7f8fa;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem 0.5rem;
    font-size: 0.95rem;
    font-weight: 600;
    color: #222;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0 0.8rem 0.6rem;
  }

  &__player {
    margin: 0 auto 0.6rem;
    border-radius: 0.7rem;
    overflow: hidden;
    background: #000;

    video {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    &--tall {
      width: 62%;
      aspect-ratio: 9 / 16;
    }

    &--square {
      width: 82%;
      aspect-ratio: 1 / 1;
    }

    &--wide {
      width: 100%;
      aspect-ratio: 16 / 9;
    }
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-bottom: 0.6rem;

    span {
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      font-size: 0.64rem;
      color: #5d6a7e;
      background: #eef1f6;
    }
  }

  &__publish {
    padding: 0.1rem 0.6rem;
    background: #fff;
    border-radius: 0.7rem;
  }

  &__footer {
    display: flex;
    gap: 0.6rem;
    padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
    background: #fff;

    .van-button {
      flex: 1;
    }
  }
}

.qc-album-cover {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  object-fit: cover;
}

.qc-picker {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem;
    font-size: 0.9rem;
    font-weight: 600;
    border-bottom: 1px solid #f2f2f2;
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
  }

  &__cover {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.35rem;
    object-fit: cover;
    flex-shrink: 0;
    background: #eee;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.85rem;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    font-size: 0.68rem;
    color: #999;
  }

  &__check {
    color: #ee5b3f;
  }
}
</style>