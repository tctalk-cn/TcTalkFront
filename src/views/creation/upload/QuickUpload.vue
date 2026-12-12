<template>
  <div class="quick-upload">
    <van-nav-bar
        :title="isAudio ? '上传音频' : '上传视频'"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <van-form @submit="onSubmit">
      <!-- 一键成片入口：多个素材混剪比单文件上传更容易做出好看的作品 -->
      <div class="qu-compose" @click="goCompose">
        <div class="qu-compose__text">
          <p class="qu-compose__title">试试一键成片</p>
          <p class="qu-compose__desc">多个视频/图片自动拼接，配好转场和背景音乐</p>
        </div>
        <van-icon name="arrow" class="qu-compose__arrow"/>
      </div>
      <!-- 媒体文件 -->
      <section class="qu-card">
        <div class="qu-card__title">媒体文件</div>
        <van-uploader
            v-model="fileList"
            :accept="isAudio ? 'audio/*' : 'video/*'"
            :max-count="1"
            :max-size="MAX_SIZE"
            :after-read="afterRead"
            :before-delete="onRemoveFile"
            @oversize="onOversize"
        >
          <div class="qu-uploader">
            <van-icon :name="isAudio ? 'music-o' : 'video-o'" size="1.6rem"/>
            <span>{{ isAudio ? '选择音频文件' : '选择视频文件' }}</span>
            <span class="qu-uploader__tip">单个文件不超过 {{ MAX_SIZE_MB }}MB</span>
          </div>
        </van-uploader>
        <div v-if="uploading" class="qu-status">
          <van-loading size="1rem"/>
          <span>{{ applyingBgm ? `正在合成「${selectedBgm?.name}」并上传…` : '上传中…' }}</span>
        </div>
        <div v-else-if="playUrl" class="qu-status qu-status--ok">
          <van-icon name="passed"/>
          <span>已上传，时长 {{ formatDuration(durationInMs) }}</span>
          <van-tag v-if="mergedBgmName" round plain type="primary">BGM · {{ mergedBgmName }}</van-tag>
          <span v-if="sourceFile" class="qu-status__relink" @click="remix">
            {{ bgmEnabled && selectedBgm ? '重新合成' : '重新上传' }}
          </span>
        </div>
      </section>

      <!-- 音频试听：上传后直接能听，不用先发布 -->
      <section v-if="isAudio && audioSrc" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">试听</span>
            <van-tag v-if="previewMixUrl" round plain type="warning">合成试听 · 未上传</van-tag>
            <span class="qu-bgm__hint">{{ uploading ? '本地预览' : '点击播放' }}</span>
          </div>
          <span class="qu-player__duration" v-if="audioTotal > 0">{{ formatDuration(audioTotal * 1000) }}</span>
        </div>
        <div class="qu-player">
          <div class="qu-player__control">
            <div class="qu-player__play" @click="toggleAudio">
              <van-icon :name="audioPlaying ? 'pause' : 'play'"/>
            </div>
            <van-slider
                v-model="audioProgress"
                class="qu-player__slider"
                :min="0"
                :max="100"
                :step="0.1"
                bar-height="3px"
                active-color="#ee5b3f"
                @change="seekAudio"
            />
          </div>
          <div class="qu-player__meta">
            <span>{{ formatDuration(audioCurrent * 1000) }}</span>
            <span>{{ formatDuration(audioTotal * 1000) }}</span>
          </div>
        </div>
        <audio
            ref="audioRef"
            class="qu-player__source"
            :src="audioSrc"
            preload="metadata"
            @loadedmetadata="onAudioLoaded"
            @timeupdate="onAudioTimeUpdate"
            @play="onAudioPlay"
            @pause="onAudioPause"
            @ended="onAudioPause"
        />
      </section>

      <!-- 字幕：上传后自动调用后端识别，用户可以逐句修改 -->
      <section v-if="isAudio" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">字幕</span>
            <span class="qu-bgm__hint">{{ subtitleHint }}</span>
          </div>
          <van-switch v-model="subtitleEnabled" size="18px" active-color="#ee5b3f" @change="onSubtitleSwitch"/>
        </div>

        <template v-if="subtitleEnabled">
          <div v-if="subtitleGenerating" class="qu-sub__state">
            <van-loading size="1rem"/>
            <span>正在识别音频，生成字幕…</span>
          </div>
          <div v-else-if="subtitleFailed" class="qu-sub__state qu-sub__state--error">
            <van-icon name="warning-o"/>
            <span class="qu-sub__error-text">{{ subtitleError || '字幕生成失败' }}</span>
            <span class="qu-sub__link" @click="startManualSubtitles">手动添加</span>
            <span class="qu-sub__link" @click="generateSubtitles">重试</span>
          </div>
          <template v-else>
            <p v-if="!subtitleLines.length" class="qu-sub__tip">
              {{ playUrl ? '还没有字幕，可以点「重新识别」或手动添加' : '音频上传完成后会自动识别并生成字幕' }}
            </p>
            <div v-if="subtitleLines.length" class="qu-sub__list">
              <div v-for="(line, index) in subtitleLines" :key="index" class="qu-sub__item">
                <span class="qu-sub__time" @click="seekTo(line.start)">{{ formatDuration(line.start) }}</span>
                <van-field
                    v-model="line.text"
                    type="textarea"
                    autosize
                    maxlength="200"
                    placeholder="这一句的台词"
                    class="qu-sub__input"
                />
                <van-icon name="cross" class="qu-sub__del" @click="removeSubtitleLine(index)"/>
              </div>
            </div>
            <div class="qu-sub__actions">
              <span class="qu-sub__count">共 {{ subtitleLines.length }} 句</span>
              <span class="qu-sub__link" @click="generateSubtitles">
                {{ subtitleLines.length ? '重新识别' : '生成字幕' }}
              </span>
              <span class="qu-sub__link" @click="addSubtitleLine">添加一句</span>
            </div>
            <p class="qu-sub__tip">发布后字幕会跟随音频展示，听众可点句子跳转播放。</p>
          </template>
        </template>
      </section>

      <!-- 背景音乐 -->
      <section class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">背景音乐</span>
            <span class="qu-bgm__hint">选一首，合成后再入库</span>
          </div>
          <van-switch v-model="bgmEnabled" size="18px" active-color="#ee5b3f" @change="onBgmSwitch"/>
        </div>

        <template v-if="bgmEnabled">
          <div class="qu-card__row" @click="openBgmPicker">
            <span class="qu-card__label">音乐</span>
            <div class="qu-card__value">
              <template v-if="selectedBgm">
                <span class="qu-bgm__dot" :style="{background: selectedBgm.coverColor}"/>
                <span class="qu-bgm__name">{{ selectedBgm.name }}</span>
                <span class="qu-bgm__mood">{{ selectedBgm.mood }}</span>
              </template>
              <span v-else class="qu-card__placeholder">去音乐库挑一首</span>
              <van-icon name="arrow" class="qu-card__arrow"/>
            </div>
          </div>

          <div v-if="selectedBgm" class="qu-bgm__panel">
            <div class="qu-bgm__row">
              <span class="qu-bgm__row-label">音乐音量</span>
              <van-slider
                  v-model="bgmVolume"
                  class="qu-bgm__slider"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  bar-height="3px"
                  active-color="#ee5b3f"
              />
              <span class="qu-bgm__value">{{ Math.round(bgmVolume * 100) }}%</span>
            </div>
            <div class="qu-card__row qu-card__row--tight">
              <span class="qu-card__label">保留原声</span>
              <van-switch v-model="keepOriginal" size="16px" active-color="#ee5b3f"/>
            </div>
            <div v-if="isAudio" class="qu-bgm__preview">
              <van-button
                  size="small"
                  type="primary"
                  plain
                  round
                  :loading="previewing"
                  :disabled="!sourceFile"
                  @click="previewMerge"
              >{{ previewMixUrl ? '重新试听' : '试听合成效果' }}</van-button>
              <span class="qu-bgm__preview-tip">{{ previewHint }}</span>
            </div>
            <p class="qu-bgm__tip">
              {{ keepOriginal ? '原声与音乐混音输出' : '只保留背景音乐，原声会被替换' }}；音乐自动循环到作品结束。
            </p>
          </div>
          <p v-else class="qu-bgm__tip">还没有选择音乐，选好后点「重新合成」即可生成带音乐的作品。</p>
        </template>
      </section>

      <!-- 标题与描述 -->
      <section class="qu-card">
        <van-field
            v-model="title"
            label="标题"
            placeholder="给这个作品起个名字"
            maxlength="40"
            show-word-limit
            :rules="[{required: true, message: '请填写标题'}]"
        />
        <van-field
            v-model="description"
            label="简介"
            type="textarea"
            rows="2"
            autosize
            maxlength="200"
            show-word-limit
            placeholder="补充一点介绍（选填）"
        />
      </section>

      <!-- 归属专辑 -->
      <section class="qu-card">
        <div class="qu-card__row" @click="openAlbumPicker">
          <span class="qu-card__label">归属专辑</span>
          <div class="qu-card__value">
            <template v-if="selectedAlbum">
              <img class="qu-card__cover" :src="selectedAlbum.coverUrl" alt=""/>
              <span>{{ selectedAlbum.name }}</span>
              <van-tag v-if="isLastSelected(selectedAlbum.id)" type="warning" round>上次选择</van-tag>
            </template>
            <span v-else class="qu-card__placeholder">请选择专辑</span>
            <van-icon name="arrow" class="qu-card__arrow"/>
          </div>
        </div>
        <div v-if="!albums.length && albumsLoaded" class="qu-empty">
          <span>你还没有创建专辑，先创建一个吧</span>
          <van-button size="small" type="primary" round @click="goCreateAlbum">创建专辑</van-button>
        </div>
      </section>

      <!-- 封面：视频可直接从画面里截一帧，也支持本地上传 -->
      <section class="qu-card">
        <div class="qu-card__row">
          <span class="qu-card__label">封面</span>
          <div class="qu-card__value">
            <template v-if="coverUrl">
              <img class="qu-card__cover" :src="coverUrl" alt=""/>
              <span class="qu-cover__meta">{{ coverSource === "video" ? `视频第 ${coverFromSec.toFixed(1)} 秒` : "本地上传" }}</span>
            </template>
            <span v-else class="qu-card__placeholder">自动截取视频画面，或用专辑封面</span>
          </div>
        </div>
        <div class="qu-cover__actions">
          <div
              v-if="!isAudio"
              class="qu-cover__btn"
              :class="{disabled: !videoObjectUrl}"
              @click="openFramePicker"
          >
            <van-icon name="video-o"/>
            <span>{{ coverSource === "video" ? "换一帧" : "从视频截取" }}</span>
          </div>
          <van-uploader v-model="coverList" accept="image/*" :max-count="1" :after-read="afterReadCover">
            <div class="qu-cover__btn qu-cover__btn--plain">
              <van-icon name="photograph"/>
              <span>本地上传</span>
            </div>
          </van-uploader>
        </div>
        <p v-if="!isAudio" class="qu-cover__tip">视频上传后会先自动截取一帧，不满意可以拖动进度换一帧。</p>
      </section>

      <div class="qu-actions">
        <van-button
            type="primary"
            round
            block
            :loading="submitting || uploading"
            :disabled="submitting || uploading || !playUrl"
            :loading-text="submitting ? '发布中…' : '上传中…'"
            native-type="submit"
        >
          {{ isAudio ? '发布音频' : '发布视频' }}
        </van-button>
      </div>
    </van-form>

    <!-- 背景音乐库（上传页与一键成片共用同一组件） -->
    <BgmPicker v-model:show="showBgmPicker" v-model="selectedBgm" :preview-volume="bgmVolume" channel="audio"/>

    <!-- 取帧用的隐藏 video：客户端 canvas 截帧，不额外占用服务端资源 -->
    <video
        ref="frameVideoRef"
        class="qu-frame__source"
        :src="videoObjectUrl"
        preload="auto"
        muted
        playsinline
    />

    <!-- 从视频截取封面 -->
    <van-popup v-model:show="showFramePicker" round position="bottom" :style="{height: '72%'}">
      <div class="qu-frame">
        <div class="qu-frame__header">
          <span>从视频截取封面</span>
          <van-icon name="cross" @click="showFramePicker = false"/>
        </div>
        <div class="qu-frame__body">
          <div class="qu-frame__preview">
            <img v-if="framePreview" :src="framePreview" alt=""/>
            <div v-else class="qu-frame__loading">
              <van-loading size="1.1rem"/>
              <span>正在取帧…</span>
            </div>
          </div>
          <div class="qu-frame__slider">
            <van-slider
                v-model="frameTime"
                :min="0"
                :max="frameMax"
                :step="0.1"
                bar-height="4px"
                active-color="#ee5b3f"
                @change="previewFrame"
            />
          </div>
          <div class="qu-frame__meta">
            <span>第 {{ frameTime.toFixed(1) }} 秒</span>
            <span>共 {{ frameMax.toFixed(1) }} 秒</span>
          </div>
          <p class="qu-frame__tip">拖动滑块挑一帧，满意就设为封面。</p>
        </div>
        <div class="qu-frame__actions">
          <van-button plain round type="primary" @click="showFramePicker = false">取消</van-button>
          <van-button
              type="primary"
              round
              color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
              :loading="applyingCover"
              @click="applyFrame"
          >
            使用这一帧
          </van-button>
        </div>
      </div>
    </van-popup>

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" round position="bottom" :style="{height: '60%'}">
      <div class="qu-picker">
        <div class="qu-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </div>
        <div class="qu-picker__body">
          <van-empty v-if="!albums.length" description="还没有专辑">
            <van-button size="small" type="primary" round @click="goCreateAlbum">去创建专辑</van-button>
          </van-empty>
          <div
              v-for="album in albums"
              :key="album.id"
              class="qu-picker__item"
              :class="{active: selectedAlbum?.id === album.id}"
              @click="selectAlbum(album)"
          >
            <img class="qu-picker__cover" :src="album.coverUrl" alt=""/>
            <div class="qu-picker__info">
              <div class="qu-picker__name">{{ album.name }}</div>
              <div class="qu-picker__meta">共 {{ mediaCountOf(album) }} 个作品</div>
            </div>
            <van-tag v-if="isLastSelected(album.id)" type="warning" round>上次选择</van-tag>
            <van-icon v-if="selectedAlbum?.id === album.id" name="success" class="qu-picker__check"/>
          </div>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import type {Album} from "@/models/album.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import {type BgmTrack, usePreviewWithBgm} from "@/api/creation/bgm_api.ts";
import {type TranscriptPreview, usePreviewTranscript} from "@/api/creation/transcript_api.ts";
import BgmPicker from "@/views/creation/components/BgmPicker.vue";

const route = useRoute();
const router = useRouter();
const albumStore = useAlbumStore();
const videoStore = useVideoStore();

const MAX_SIZE_MB = 200;
const MAX_SIZE = MAX_SIZE_MB * 1024 * 1024;
const LAST_ALBUM_KEY = "tc-last-upload-album";

const isAudio = computed(() => String(route.query.type || "video") === "audio");

const fileList = ref<any[]>([]);
const coverList = ref<any[]>([]);
const albums = ref<Album[]>([]);
const albumsLoaded = ref(false);
const selectedAlbum = ref<Album | null>(null);
const lastSelectedAlbumId = ref<string>("");
const showAlbumPicker = ref(false);

const title = ref("");
const description = ref("");
const playUrl = ref("");
const coverUrl = ref("");
const sizeInBytes = ref(0);
const durationInMs = ref(0);
const uploading = ref(false);
const submitting = ref(false);

/** 原始文件留在内存里，换音乐/调音量后可重新合成，不必再选一次文件 */
const sourceFile = ref<File | null>(null);

/* ------------------------------ 背景音乐 ------------------------------ */
const bgmEnabled = ref(false);
const selectedBgm = ref<BgmTrack | null>(null);
const bgmVolume = ref(0.35);
const keepOriginal = ref(true);
const showBgmPicker = ref(false);
const applyingBgm = ref(false);
/** 当前 playUrl 已经合成进去的音乐，用来在状态行展示 */
const mergedBgmId = ref("");
const mergedBgmName = ref("");
/** 合成试听地址：只生成不入库，用来在上传前确认合并效果 */
const previewMixUrl = ref("");
const previewing = ref(false);

const previewHint = computed(() => {
  if (!sourceFile.value) return "先选好要上传的音频，再试听";
  if (previewing.value) return "正在合成，大约几秒…";
  if (previewMixUrl.value) return "已切到合成试听，点上方播放键试听";
  return "先听一遍合并效果，再决定是否上传";
});

/** 换了音乐、改了音量或重新选了文件，试听结果就失效 */
const resetPreviewMix = () => {
  if (previewMixUrl.value) {
    previewMixUrl.value = "";
  }
};

/* ------------------------------ 音频试听 ------------------------------ */
const audioRef = ref<HTMLAudioElement | null>(null);
/** 本地文件对象地址：上传还没完成时也能先试听 */
const audioPreviewUrl = ref("");
const audioPlaying = ref(false);
const audioProgress = ref(0);
const audioCurrent = ref(0);
const audioTotal = ref(0);
/** 上传中先听本地文件；有合成试听时优先听试听；上传完成后听线上成品（可能已混入背景音乐） */
const audioSrc = computed(() => previewMixUrl.value
    || (playUrl.value && !uploading.value ? playUrl.value : audioPreviewUrl.value));

const releaseAudioUrl = () => {
  if (audioPreviewUrl.value) {
    URL.revokeObjectURL(audioPreviewUrl.value);
    audioPreviewUrl.value = "";
  }
};

const resetAudioPlayer = () => {
  audioPlaying.value = false;
  audioProgress.value = 0;
  audioCurrent.value = 0;
  audioTotal.value = 0;
};

const toggleAudio = () => {
  const el = audioRef.value;
  if (!el) return;
  if (el.paused) {
    el.play().catch(() => showToast("音频播放失败，请重新上传"));
  } else {
    el.pause();
  }
};

const onAudioPlay = () => {
  audioPlaying.value = true;
};

const onAudioPause = () => {
  audioPlaying.value = false;
};

const onAudioLoaded = () => {
  const el = audioRef.value;
  if (!el) return;
  audioTotal.value = Number.isFinite(el.duration)
      ? el.duration
      : (durationInMs.value || 0) / 1000;
};

const onAudioTimeUpdate = () => {
  const el = audioRef.value;
  if (!el) return;
  audioCurrent.value = el.currentTime || 0;
  if (!audioTotal.value && Number.isFinite(el.duration)) {
    audioTotal.value = el.duration;
  }
  audioProgress.value = audioTotal.value
      ? Math.min(100, (audioCurrent.value / audioTotal.value) * 100)
      : 0;
};

/** 拖动进度条：按百分比换算成秒 */
const seekAudio = (value: number | number[]) => {
  const el = audioRef.value;
  const percent = Array.isArray(value) ? Number(value[0]) : Number(value);
  if (!el || !audioTotal.value) return;
  el.currentTime = (audioTotal.value * percent) / 100;
  audioCurrent.value = el.currentTime;
};

/** 点字幕句子跳转到对应时间并播放 */
const seekTo = (ms: number) => {
  const el = audioRef.value;
  if (!el) return;
  el.currentTime = Math.max(0, (ms || 0) / 1000);
  el.play().catch(() => undefined);
};

/* ------------------------------ 字幕 ------------------------------ */
interface SubtitleLine {
  start: number;
  end: number;
  text: string;
}

const subtitleEnabled = ref(true);
const subtitleGenerating = ref(false);
const subtitleFailed = ref(false);
const subtitleError = ref("");
const subtitleLines = ref<SubtitleLine[]>([]);
/** 当前音频是否已经自动识别过一次，避免重新合成 BGM 时覆盖用户改过的字幕 */
const subtitleAutoTried = ref(false);

const subtitleHint = computed(() => {
  if (!subtitleEnabled.value) return "已关闭";
  if (subtitleGenerating.value) return "识别中…";
  if (subtitleFailed.value) return "生成失败";
  if (subtitleLines.value.length) return `${subtitleLines.value.length} 句`;
  return "自动识别";
});

const resetSubtitles = () => {
  subtitleGenerating.value = false;
  subtitleFailed.value = false;
  subtitleError.value = "";
  subtitleLines.value = [];
  subtitleAutoTried.value = false;
};

const generateSubtitles = async () => {
  if (!isAudio.value || !playUrl.value || subtitleGenerating.value) return;
  subtitleGenerating.value = true;
  subtitleFailed.value = false;
  subtitleError.value = "";
  try {
    const res = await usePreviewTranscript(playUrl.value, durationInMs.value);
    const data = (res as any)?.data as TranscriptPreview | undefined;
    if (!data) {
      throw new Error((res as any)?.message || "字幕生成失败");
    }
    const lines = (data.segments || [])
        .filter((item) => item && String(item.text || "").trim())
        .map((item) => ({
          start: Math.max(0, Math.round(Number(item.start) || 0)),
          end: Math.max(0, Math.round(Number(item.end) || 0)),
          text: String(item.text).trim(),
        }));
    subtitleLines.value = lines;
    if (data.status === 2 && lines.length) {
      showToast(`已生成 ${lines.length} 句字幕`);
    } else {
      subtitleFailed.value = true;
      subtitleError.value = data.errorMsg || (data.status === 4 ? "这段音频没有识别到语音" : "字幕生成失败");
    }
  } catch (e: any) {
    subtitleFailed.value = true;
    subtitleError.value = e?.message || "字幕生成失败，请重试";
  } finally {
    subtitleGenerating.value = false;
    subtitleAutoTried.value = true;
  }
};

/** 上传成功后自动跑一次，用户不用手动点 */
const autoGenerateSubtitles = () => {
  if (!isAudio.value || !subtitleEnabled.value || subtitleAutoTried.value || !playUrl.value) return;
  generateSubtitles();
};

const onSubtitleSwitch = (value: boolean | string | number) => {
  if (!value) return;
  if (!subtitleLines.value.length && playUrl.value && !subtitleAutoTried.value) {
    generateSubtitles();
  }
};

const removeSubtitleLine = (index: number) => {
  subtitleLines.value.splice(index, 1);
};

/** 识别失败时也能手动补字幕 */
const startManualSubtitles = () => {
  subtitleFailed.value = false;
  subtitleError.value = "";
  if (!subtitleLines.value.length) {
    addSubtitleLine();
  }
};

const addSubtitleLine = () => {
  if (!isAudio.value) return;
  const last = subtitleLines.value[subtitleLines.value.length - 1];
  const start = last ? Math.max(last.end, last.start + 1500) : Math.max(0, Math.round(audioCurrent.value * 1000));
  subtitleLines.value.push({start, end: start + 3000, text: ""});
};

/** 发布时把用户改过的字幕一起带给后端 */
const subtitlePayload = computed(() => {
  if (!isAudio.value || !subtitleEnabled.value) return {};
  const lines = subtitleLines.value
      .map((line) => ({...line, text: String(line.text || "").trim()}))
      .filter((line) => line.text);
  if (!lines.length) return {};
  return {
    transcriptSegments: JSON.stringify(lines),
    transcriptText: lines.map((line) => line.text).join("\n"),
  };
});

const formatDuration = (ms: number) => {
  const total = Math.round((ms || 0) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const isLastSelected = (albumId?: string | number) =>
    !!albumId && String(albumId) === String(lastSelectedAlbumId.value);

const mediaCountOf = (album: Album) => Number((album as any).mediaCount ?? (album as any).mediaNum ?? 0);

/** 本地读时长：上传接口取不到时兜底 */
const readDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const el = document.createElement(isAudio.value ? "audio" : "video");
      const url = URL.createObjectURL(file);
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const duration = Number.isFinite(el.duration) ? el.duration * 1000 : 0;
        URL.revokeObjectURL(url);
        resolve(duration);
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      el.src = url;
    });

const onOversize = () => showToast(`文件不能超过 ${MAX_SIZE_MB}MB`);

/** 曲库弹层由 BgmPicker 组件自己拉数据与试听，这里只负责打开 */
const openBgmPicker = () => {
  showBgmPicker.value = true;
};

const onBgmSwitch = (value: boolean | string | number) => {
  if (!value) {
    selectedBgm.value = null;
  }
};

/* ------------------------------ 上传 ------------------------------ */
const afterRead = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  sourceFile.value = file;
  // 换文件就重来一遍封面：清掉旧封面，重新从新视频截帧
  coverUrl.value = "";
  coverSource.value = "";
  coverFromSec.value = 0;
  coverAutoTried.value = false;
  coverList.value = [];
  releaseVideoUrl();
  releaseAudioUrl();
  resetAudioPlayer();
  resetPreviewMix();
  resetSubtitles();
  if (!isAudio.value) {
    videoObjectUrl.value = URL.createObjectURL(file);
  } else {
    // 音频先用本地文件试听，上传完成后自动切到线上地址
    audioPreviewUrl.value = URL.createObjectURL(file);
  }
  await runUpload(file);
};

const runUpload = async (file: File) => {
  const withBgm = bgmEnabled.value && !!selectedBgm.value;
  uploading.value = true;
  applyingBgm.value = withBgm;
  playUrl.value = "";
  mergedBgmId.value = "";
  mergedBgmName.value = "";
  resetPreviewMix();
  try {
    const localDuration = await readDuration(file);
    if (withBgm && selectedBgm.value) {
      const track = selectedBgm.value;
      const res = await videoStore.uploadVideoWithBgm(
          file,
          track.id,
          bgmVolume.value,
          keepOriginal.value ? 1 : 0,
          keepOriginal.value ? "mix" : "replace",
      );
      playUrl.value = res?.videoUrl || "";
      sizeInBytes.value = res?.sizeInBytes || file.size || 0;
      durationInMs.value = res?.durationInSec ? Math.round(res.durationInSec * 1000) : Math.round(localDuration);
      mergedBgmId.value = res?.bgmId || track.id;
      mergedBgmName.value = res?.bgmName || track.name;
      showToast(`已合成「${track.name}」并上传`);
    } else {
      const res = await videoStore.uploadVideo(file);
      playUrl.value = res?.videoUrl || "";
      sizeInBytes.value = res?.sizeInBytes || file.size || 0;
      durationInMs.value = res?.durationInSec ? Math.round(res.durationInSec * 1000) : Math.round(localDuration);
      showToast("上传成功");
    }
    if (!title.value) {
      title.value = file.name.replace(/\.[^.]+$/, "").slice(0, 40);
    }
    // 上传完顺手截一帧当封面，用户不满意再去「换一帧」
    await autoPickCover();
    // 音频再顺手跑一次字幕识别，用户可逐句修改
    autoGenerateSubtitles();
  } catch (e: any) {
    showToast(e?.message || "上传失败，请重试");
    fileList.value = [];
    sourceFile.value = null;
  } finally {
    uploading.value = false;
    applyingBgm.value = false;
  }
};

/** 换音乐 / 改音量后按同一份源文件重新合成 */
const remix = async () => {
  if (!sourceFile.value) return;
  await runUpload(sourceFile.value);
};

/**
 * 试听合成效果：服务端真混一遍，返回试听地址直接播，方便上传前确认音量与循环是否合适
 * 走的是 previewWithBgm 接口，不入作品库、不计使用次数
 */
const previewMerge = async () => {
  if (!sourceFile.value) {
    showToast("请先选择要上传的音频文件");
    return;
  }
  const track = selectedBgm.value;
  if (!track) {
    showToast("请先选择背景音乐");
    return;
  }
  previewing.value = true;
  try {
    const res = await usePreviewWithBgm(
        sourceFile.value,
        track.id,
        bgmVolume.value,
        keepOriginal.value ? 1 : 0,
        keepOriginal.value ? "mix" : "replace",
    );
    if (!res?.videoUrl) {
      throw new Error("试听生成失败");
    }
    const el = audioRef.value;
    if (el && !el.paused) {
      el.pause();
    }
    previewMixUrl.value = res.videoUrl;
    await nextTick();
    resetAudioPlayer();
    showToast(`已按「${track.name}」合成试听，点播放键试听`);
  } catch (e: any) {
    showToast(e?.message || "试听生成失败，请稍后重试");
  } finally {
    previewing.value = false;
  }
};

watch([selectedBgm, bgmVolume, keepOriginal], () => {
  resetPreviewMix();
});

const onRemoveFile = () => {
  playUrl.value = "";
  sizeInBytes.value = 0;
  durationInMs.value = 0;
  mergedBgmId.value = "";
  mergedBgmName.value = "";
  resetPreviewMix();
  sourceFile.value = null;
  releaseVideoUrl();
  releaseAudioUrl();
  resetAudioPlayer();
  resetSubtitles();
  coverUrl.value = "";
  coverSource.value = "";
  coverFromSec.value = 0;
  coverAutoTried.value = false;
  coverList.value = [];
  return true;
};

const afterReadCover = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  try {
    coverUrl.value = await videoStore.uploadCover(file);
    coverSource.value = "file";
  } catch (e) {
    showToast("封面上传失败");
  }
};

/* ------------------------------ 从视频截取封面 ------------------------------ */
const frameVideoRef = ref<HTMLVideoElement | null>(null);
const videoObjectUrl = ref("");
const showFramePicker = ref(false);
const frameTime = ref(0);
const frameMax = ref(0);
const framePreview = ref("");
const frameBlob = ref<Blob | null>(null);
const applyingCover = ref(false);
/** 封面来源：video-视频截帧，file-本地上传 */
const coverSource = ref<"" | "video" | "file">("");
const coverFromSec = ref(0);
const coverAutoTried = ref(false);

const releaseVideoUrl = () => {
  if (videoObjectUrl.value) {
    URL.revokeObjectURL(videoObjectUrl.value);
    videoObjectUrl.value = "";
  }
};

const ensureVideoMeta = () => new Promise<void>((resolve) => {
  const el = frameVideoRef.value;
  if (!el || el.readyState >= 1) {
    resolve();
    return;
  }
  const done = () => resolve();
  el.addEventListener("loadedmetadata", done, {once: true});
  el.addEventListener("error", done, {once: true});
  window.setTimeout(done, 3000);
});

/** 用 canvas 从当前视频里截一帧，返回 jpeg Blob */
const sampleFrame = (timeSec: number) => new Promise<Blob | null>((resolve) => {
  const el = frameVideoRef.value;
  if (!el || !el.videoWidth) {
    resolve(null);
    return;
  }
  const draw = () => {
    const width = Math.min(1080, el.videoWidth);
    const height = Math.max(1, Math.round(width * (el.videoHeight || 9) / (el.videoWidth || 16)));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      resolve(null);
      return;
    }
    try {
      ctx.drawImage(el, 0, 0, width, height);
    } catch (e) {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
  };
  if (Math.abs(el.currentTime - timeSec) < 0.06) {
    requestAnimationFrame(draw);
    return;
  }
  const onSeeked = () => {
    el.removeEventListener("seeked", onSeeked);
    requestAnimationFrame(draw);
  };
  el.addEventListener("seeked", onSeeked);
  try {
    el.currentTime = timeSec;
  } catch (e) {
    el.removeEventListener("seeked", onSeeked);
    resolve(null);
  }
});

const openFramePicker = async () => {
  if (!videoObjectUrl.value) {
    showToast("请先选择视频文件");
    return;
  }
  await ensureVideoMeta();
  frameMax.value = Number.isFinite(frameVideoRef.value?.duration) ? (frameVideoRef.value?.duration || 0) : 0;
  frameTime.value = Math.min(coverSource.value === "video" ? coverFromSec.value : 0.5, Math.max(frameMax.value - 0.1, 0));
  showFramePicker.value = true;
  await previewFrame();
};

const previewFrame = async () => {
  framePreview.value = "";
  const blob = await sampleFrame(frameTime.value);
  if (!blob) return;
  frameBlob.value = blob;
  framePreview.value = URL.createObjectURL(blob);
};

/** 把当前帧传到封面桶，作为作品封面 */
const applyFrame = async () => {
  applyingCover.value = true;
  try {
    const blob = frameBlob.value || await sampleFrame(frameTime.value);
    if (!blob) {
      showToast("取帧失败，请换个时间点再试");
      return;
    }
    const file = new File([blob], `cover-${Date.now()}.jpg`, {type: "image/jpeg"});
    coverUrl.value = await videoStore.uploadCover(file);
    coverSource.value = "video";
    coverFromSec.value = frameTime.value;
    coverList.value = [];
    showFramePicker.value = false;
    showToast(`已用第 ${frameTime.value.toFixed(1)} 秒的画面作为封面`);
  } catch (e: any) {
    showToast(e?.message || "封面生成失败，请重试");
  } finally {
    applyingCover.value = false;
  }
};

/** 上传成功后自动截一帧当封面，省得用户再手动选 */
const autoPickCover = async () => {
  if (isAudio.value || coverAutoTried.value || coverUrl.value || !videoObjectUrl.value) return;
  coverAutoTried.value = true;
  await ensureVideoMeta();
  const duration = Number.isFinite(frameVideoRef.value?.duration) ? (frameVideoRef.value?.duration || 0) : 0;
  const time = duration > 0 ? Math.min(Math.max(duration * 0.1, 0.3), duration - 0.1) : 0.5;
  const blob = await sampleFrame(time);
  if (!blob) return;
  try {
    const file = new File([blob], `cover-${Date.now()}.jpg`, {type: "image/jpeg"});
    coverUrl.value = await videoStore.uploadCover(file);
    coverSource.value = "video";
    coverFromSec.value = time;
    frameTime.value = time;
    frameMax.value = duration;
  } catch (e) {
    // 自动截帧失败不影响主流程，用户仍可手动截取或上传
  }
};

const loadAlbums = async () => {
  try {
    // beginAlbumId 传空串后端会返回 400，从 0 开始分页
    const data = await albumStore.loadAlbums("0", 30);
    albums.value = Array.isArray(data) ? data : [];
  } catch (e) {
    albums.value = [];
  } finally {
    albumsLoaded.value = true;
  }
};

/** 默认选中上次使用的专辑；若从专辑页带着 albumId 进来，优先选中该专辑 */
const initDefaultAlbum = async () => {
  const queryAlbumId = String(route.query.albumId || "");
  const localLast = localStorage.getItem(LAST_ALBUM_KEY) || "";
  let serverLast: Album | null = null;
  try {
    serverLast = await albumStore.queryLastSelected();
  } catch (e) {
    serverLast = null;
  }
  lastSelectedAlbumId.value = String(serverLast?.id || localLast || "");
  const target = albums.value.find((a) => String(a.id) === queryAlbumId)
      || albums.value.find((a) => String(a.id) === lastSelectedAlbumId.value)
      || albums.value.find((a) => String(a.id) === localLast)
      || albums.value[0];
  selectedAlbum.value = target ?? null;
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

const goCreateAlbum = () => {
  showAlbumPicker.value = false;
  router.push({name: "albumCreate"});
};

const goCompose = () => router.push({name: "quickCompose"});

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
    return;
  }
  router.replace({name: "home"});
};

const onSubmit = async () => {
  // 发布请求在飞的时候不接第二次点击，避免重复建稿和后端报错
  if (submitting.value) return;
  if (uploading.value) {
    showToast("文件还在上传，稍等一下");
    return;
  }
  if (!playUrl.value) {
    showToast("请先上传文件");
    return;
  }
  if (!selectedAlbum.value) {
    showToast("请选择归属专辑");
    openAlbumPicker();
    return;
  }
  const album = selectedAlbum.value;
  submitting.value = true;
  try {
    await videoStore.videoCreator({
      title: title.value.trim(),
      description: description.value,
      coverUrl: coverUrl.value || album.coverUrl || "",
      playUrl: playUrl.value,
      height: 0,
      width: 0,
      sizeInBytes: sizeInBytes.value,
      durationInMs: durationInMs.value,
      permissions: 0,
      albumId: String(album.id),
      albumName: album.name,
      mediaType: isAudio.value ? 1 : 0,
      tags: "",
      // 上传页确认过的字幕，随作品一起入库，避免发布后再被异步转写覆盖
      ...subtitlePayload.value,
    } as any);
    localStorage.setItem(LAST_ALBUM_KEY, String(album.id));
    showToast(isAudio.value ? "音频已发布" : "视频已发布");
    // 发布完直接回作品列表，而不是推荐页；submitting 保持 true 直到跳转完成
    await router.replace({name: isAudio.value ? "myAudio" : "myVideo"});
  } catch (e: any) {
    showToast(e?.message || "发布失败，请重试");
    submitting.value = false;
  }
};

onMounted(async () => {
  await loadAlbums();
  await initDefaultAlbum();
});

onBeforeUnmount(() => {
  releaseVideoUrl();
  releaseAudioUrl();
  if (framePreview.value) URL.revokeObjectURL(framePreview.value);
});
</script>

<style lang="scss" scoped>
.quick-upload {
  min-height: 100%;
  background: #f5f5f5;
  padding-bottom: 5rem;
  box-sizing: border-box;
}

.qu-compose {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin: 0.6rem 0.6rem 0;
  padding: 0.65rem 0.8rem;
  border-radius: 0.7rem;
  color: #fff;
  background: linear-gradient(135deg, #ff8a5c 0%, #ee5b3f 55%, #d94a8c 100%);
  box-shadow: 0 0.25rem 0.7rem rgba(238, 91, 63, 0.22);

  &__title {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
  }

  &__desc {
    margin: 0.15rem 0 0;
    font-size: 0.66rem;
    opacity: 0.9;
  }

  &__arrow {
    flex-shrink: 0;
    opacity: 0.85;
  }
}

.qu-card {
  background: #fff;
  margin: 0.6rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.7rem;

  &__title {
    font-size: 0.85rem;
    font-weight: 600;
    color: #222;
    margin-bottom: 0.6rem;

    &--inline {
      margin-bottom: 0;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0;

    &--tight {
      padding: 0.15rem 0;
    }
  }

  &__label {
    font-size: 0.82rem;
    color: #333;
    flex-shrink: 0;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8rem;
    color: #333;
    max-width: 70%;
  }

  &__cover {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.25rem;
    object-fit: cover;
  }

  &__placeholder {
    color: #bbb;
    font-size: 0.78rem;
  }

  &__arrow {
    color: #ccc;
  }
}

.qu-uploader {
  width: 100%;
  min-height: 6rem;
  border: 1px dashed #d9d9d9;
  border-radius: 0.6rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  color: #888;
  font-size: 0.8rem;
  background: #fafafa;

  &__tip {
    font-size: 0.68rem;
    color: #bbb;
  }
}

.qu-cover {
  &__meta {
    font-size: 0.7rem;
    color: #999;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.5rem;

    .van-uploader__wrapper {
      width: 100%;
    }
  }

  &__btn {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.4rem 0.7rem;
    border-radius: 0.5rem;
    border: 1px dashed #e6b39f;
    color: #ee5b3f;
    background: #fff7f2;
    font-size: 0.75rem;
    white-space: nowrap;

    &--plain {
      border-color: #d9d9d9;
      color: #888;
      background: #fafafa;
    }

    &.disabled {
      opacity: 0.45;
      border-color: #e2e2e2;
      color: #aaa;
      background: #f7f7f7;
    }
  }

  &__tip {
    margin: 0.4rem 0 0;
    font-size: 0.66rem;
    color: #b0b0b0;
    line-height: 1.4;
  }
}

/* 取帧弹层 */
.qu-frame {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__source {
    position: fixed;
    left: -9999px;
    top: 0;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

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
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 0.8rem 1rem 0.4rem;
  }

  &__preview {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #111;
    border-radius: 0.6rem;
    overflow: hidden;

    img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
  }

  &__loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    color: #ddd;
    font-size: 0.75rem;
  }

  &__slider {
    margin: 0.9rem 0.3rem 0.3rem;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    font-size: 0.7rem;
    color: #888;
    padding: 0 0.3rem;
  }

  &__tip {
    margin: 0.35rem 0 0;
    font-size: 0.68rem;
    color: #b0b0b0;
  }

  &__actions {
    display: flex;
    gap: 0.6rem;
    padding: 0.6rem 1rem calc(0.8rem + env(safe-area-inset-bottom));

    .van-button {
      flex: 1;
    }
  }
}

.qu-status {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #888;

  &--ok {
    color: #07c160;
  }

  &__relink {
    margin-left: auto;
    color: #ee5b3f;
    font-weight: 500;
  }
}

.qu-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.5rem;
  padding: 0.5rem 0.6rem;
  background: #fff9f0;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  color: #b26a00;
}

.qu-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.06);
}

/* ------------------------------ 背景音乐 ------------------------------ */
.qu-bgm {
  &__head {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    min-width: 0;
  }

  &__hint {
    font-size: 0.68rem;
    color: #bbb;
  }

  &__dot {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    flex-shrink: 0;
    box-shadow: 0 0 6px rgba(0, 0, 0, 0.08) inset;
  }

  &__name {
    font-weight: 500;
    color: #222;
  }

  &__mood {
    font-size: 0.66rem;
    color: #999;
    background: #f5f5f5;
    padding: 0.05rem 0.3rem;
    border-radius: 0.6rem;
  }

  &__panel {
    margin-top: 0.3rem;
    padding: 0.5rem 0.55rem;
    background: #fbfbfd;
    border-radius: 0.55rem;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.15rem 0 0.35rem;
  }

  &__row-label {
    font-size: 0.75rem;
    color: #444;
    flex-shrink: 0;
  }

  &__slider {
    flex: 1;
    margin: 0 0.15rem;
  }

  &__value {
    font-size: 0.7rem;
    color: #888;
    width: 2rem;
    text-align: right;
  }

  &__preview {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.1rem 0 0.3rem;
  }

  &__preview-tip {
    flex: 1;
    font-size: 0.66rem;
    color: #a2a2a2;
    line-height: 1.35;
  }

  &__tip {
    margin: 0.15rem 0 0;
    font-size: 0.68rem;
    color: #a2a2a2;
    line-height: 1.4;
  }
}

/* ------------------------------ 音频试听 ------------------------------ */
.qu-player {
  display: block;
  margin-top: 0.45rem;
  padding: 0.55rem 0.6rem;
  background: #fbfbfd;
  border-radius: 0.6rem;

  &__control {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    height: 2rem;
  }

  &__play {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: linear-gradient(135deg, #ff8a5c, #ee5b3f);
    box-shadow: 0 0.15rem 0.4rem rgba(238, 91, 63, 0.3);
    font-size: 0.9rem;
    flex-shrink: 0;
  }

  &__slider {
    flex: 1;
    min-width: 0;
    margin: 0;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    padding-left: 2.6rem;
    font-size: 0.65rem;
    color: #999;
    margin-top: 0.15rem;
    font-variant-numeric: tabular-nums;
  }

  &__duration {
    font-size: 0.7rem;
    color: #999;
  }

  &__source {
    display: none;
  }
}

/* ------------------------------ 字幕 ------------------------------ */
.qu-sub {
  &__state {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.5rem;
    padding: 0.5rem 0.6rem;
    background: #fbfbfd;
    border-radius: 0.5rem;
    font-size: 0.75rem;
    color: #888;

    &--error {
      color: #c9553c;
      background: #fff6f2;
    }
  }

  &__error-text {
    flex: 1;
    min-width: 0;
  }

  &__link {
    color: #ee5b3f;
    font-size: 0.75rem;
    font-weight: 500;
    margin-left: auto;
  }

  &__list {
    margin-top: 0.45rem;
    max-height: 16rem;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: flex-start;
    gap: 0.45rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid #f5f5f5;

    &:last-child {
      border-bottom: none;
    }
  }

  &__time {
    flex-shrink: 0;
    font-size: 0.65rem;
    color: #ee5b3f;
    background: #fff3ee;
    border-radius: 0.35rem;
    padding: 0.1rem 0.3rem;
    margin-top: 0.35rem;
    font-variant-numeric: tabular-nums;
  }

  &__input {
    flex: 1;
    min-width: 0;
    padding: 0;
    background: transparent;

    :deep(.van-field__control) {
      font-size: 0.78rem;
      line-height: 1.4;
      color: #333;
    }
  }

  &__del {
    flex-shrink: 0;
    color: #c8c8c8;
    margin-top: 0.3rem;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin-top: 0.5rem;

    .qu-sub__link {
      margin-left: 0;
    }
  }

  &__count {
    font-size: 0.7rem;
    color: #999;
    margin-right: auto;
  }

  &__tip {
    margin: 0.4rem 0 0;
    font-size: 0.66rem;
    color: #b0b0b0;
    line-height: 1.4;
  }
}

.qu-picker {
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