<!-- BgmPicker.vue 背景音乐库弹层（上传页与一键成片共用） -->
<template>
  <van-popup
      :show="show"
      round
      position="bottom"
      :style="{height: '72%'}"
      @update:show="(v: boolean) => emit('update:show', v)"
      @closed="stopPreview"
  >
    <div class="bgm-picker">
      <div class="bgm-picker__header">
        <span>背景音乐库</span>
        <span class="bgm-picker__count">{{ tracks.length }} 首</span>
        <van-icon name="cross" @click="emit('update:show', false)"/>
      </div>
      <div class="bgm-picker__tabs">
        <span
            class="bgm-picker__tab"
            :class="{active: channelTab === ''}"
            @click="switchChannel('')"
        >全部频道</span>
        <span
            v-for="item in channels"
            :key="item.code"
            class="bgm-picker__tab"
            :class="{active: channelTab === item.code}"
            @click="switchChannel(item.code)"
        >{{ item.name }}</span>
      </div>
      <div class="bgm-picker__tabs bgm-picker__tabs--sub">
        <span
            class="bgm-picker__chip"
            :class="{active: categoryTab === ''}"
            @click="switchCategory('')"
        >全部风格</span>
        <span
            v-for="item in categories"
            :key="item.name"
            class="bgm-picker__chip"
            :class="{active: categoryTab === item.name}"
            @click="switchCategory(item.name)"
        >{{ item.name }}</span>
      </div>
      <div class="bgm-picker__body">
        <div v-if="!tracks.length" class="bgm-picker__loading">
          <van-loading size="1.2rem"/>
          <span>{{ loading ? '曲库加载中…' : '该筛选下还没有曲子，换个频道试试' }}</span>
        </div>
        <div
            v-for="track in tracks"
            :key="track.id"
            class="bgm-picker__item"
            :class="{active: modelValue?.id === track.id, disabled: !track.available}"
            @click="pick(track)"
        >
          <div class="bgm-picker__cover" :style="{background: track.coverColor}" @click.stop="togglePreview(track)">
            <van-icon :name="playingId === track.id ? 'pause' : 'play'" size="1rem"/>
          </div>
          <div class="bgm-picker__info">
            <div class="bgm-picker__name">
              {{ track.name }}
              <span v-if="track.category" class="bgm-picker__mood">{{ track.category }}</span>
              <van-tag v-if="!track.available" round>准备中</van-tag>
            </div>
            <div class="bgm-picker__desc">{{ track.description || track.channelName }}</div>
            <div class="bgm-picker__meta">
              <span v-if="track.bpm > 0">{{ track.bpm }} BPM · </span>{{ durationText(track.durationSec) }}
            </div>
          </div>
          <van-icon v-if="modelValue?.id === track.id" name="success" class="bgm-picker__check"/>
        </div>
      </div>
      <div class="bgm-picker__footer">
        <span v-if="modelValue">已选：{{ modelValue.name }}</span>
        <span v-else>点左侧播放键试听，点整行选用</span>
        <van-button size="small" type="primary" round :disabled="!modelValue" @click="emit('update:show', false)">
          完成
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {onBeforeUnmount, ref, watch} from "vue";
import {showToast} from "vant";
import {type BgmFilters, type BgmTrack, useBgmFilters, useListBgm} from "@/api/creation/bgm_api.ts";

const props = withDefaults(defineProps<{
  show: boolean;
  modelValue?: BgmTrack | null;
  /** 试听音量，跟随页面上的音乐音量 */
  previewVolume?: number;
  /** 默认频道：audio/video/live/kids/story，空表示全部 */
  channel?: string;
}>(), {
  modelValue: null,
  previewVolume: 0.6,
  channel: "",
});

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "update:modelValue", value: BgmTrack | null): void;
}>();

const tracks = ref<BgmTrack[]>([]);
const loading = ref(false);
const fetched = ref(false);
const channels = ref<BgmFilters["channels"]>([]);
const categories = ref<BgmFilters["categories"]>([]);
const channelTab = ref(props.channel || "");
const categoryTab = ref("");
const playingId = ref("");

/**
 * 拉曲库；音源还在上传时标记为「准备中」并稍后自动刷新
 */
const loadTracks = async (silent = false) => {
  if (!silent) loading.value = true;
  try {
    const res = await useListBgm(channelTab.value, categoryTab.value);
    if (Number(res.code) === 200) {
      tracks.value = res.data || [];
      fetched.value = true;
      if (tracks.value.some((t) => !t.available)) {
        setTimeout(() => loadTracks(true), 4000);
      }
    }
  } catch (e) {
    // 曲库不可用不阻塞主流程
  } finally {
    loading.value = false;
  }
};

/**
 * 拉筛选面板（频道/分类及数量），失败时静默降级为无筛选
 * 分类跟着频道走：传了频道后端只返回该频道下的风格，避免出现点了必然空列表的风格
 */
const loadFilters = async () => {
  try {
    const res = await useBgmFilters(channelTab.value || undefined);
    if (Number(res.code) === 200 && res.data) {
      channels.value = res.data.channels || [];
      categories.value = res.data.categories || [];
    }
  } catch (e) {
    // 忽略
  }
};

const switchChannel = (code: string) => {
  if (channelTab.value === code) {
    return;
  }
  channelTab.value = code;
  // 分类是按频道统计的，换频道时清掉当前风格，否则会带着上一个频道的风格查出空列表
  categoryTab.value = "";
  loadFilters();
  loadTracks();
};

const switchCategory = (name: string) => {
  if (categoryTab.value === name) {
    return;
  }
  categoryTab.value = name;
  loadTracks();
};

const durationText = (seconds: number) => {
  if (!seconds || seconds <= 0) {
    return "时长未知";
  }
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

let previewAudio: HTMLAudioElement | null = null;

const stopPreview = () => {
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.src = "";
    previewAudio = null;
  }
  playingId.value = "";
};

const togglePreview = (track: BgmTrack) => {
  if (!track.available || !track.previewUrl) {
    showToast("这首还在准备中，稍后再试");
    return;
  }
  if (playingId.value === track.id) {
    stopPreview();
    return;
  }
  stopPreview();
  previewAudio = new Audio(track.previewUrl);
  previewAudio.loop = true;
  previewAudio.volume = Math.max(0.2, props.previewVolume);
  previewAudio.play()
      .then(() => {
        playingId.value = track.id;
      })
      .catch(() => {
        playingId.value = "";
        showToast("试听失败，请检查网络");
      });
};

const pick = (track: BgmTrack) => {
  if (!track.available) {
    showToast("这首还在准备中，稍后再试");
    return;
  }
  emit("update:modelValue", track);
  stopPreview();
  emit("update:show", false);
};

watch(() => props.show, (visible) => {
  if (!visible) {
    stopPreview();
    return;
  }
  if (!fetched.value) {
    loadFilters();
    loadTracks();
  }
});

onBeforeUnmount(stopPreview);
</script>

<style lang="scss" scoped>
.bgm-picker {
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

  &__count {
    flex: 1;
    margin-left: 0.5rem;
    font-size: 0.68rem;
    font-weight: 400;
    color: #b0b0b0;
  }

  &__tabs {
    display: flex;
    gap: 0.4rem;
    padding: 0 1rem 0.6rem;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    &--sub {
      padding-bottom: 0.5rem;
    }
  }

  &__tab {
    flex-shrink: 0;
    font-size: 0.72rem;
    color: #666;
    padding: 0.2rem 0.6rem;
    border-radius: 0.8rem;
    background: #fff;

    &.active {
      color: #fff;
      background: linear-gradient(135deg, #ff8a5c, #ee5b3f);
    }
  }

  &__chip {
    flex-shrink: 0;
    font-size: 0.66rem;
    color: #888;
    padding: 0.15rem 0.5rem;
    border-radius: 0.6rem;
    border: 1px solid #eee;
    background: #fbfbfb;

    &.active {
      color: #ee5b3f;
      border-color: #ffd0c0;
      background: #fff5f1;
    }
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0 0.7rem 0.6rem;
  }

  &__loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    padding: 2rem 0;
    font-size: 0.75rem;
    color: #999;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0.5rem;
    margin-bottom: 0.4rem;
    background: #fff;
    border-radius: 0.6rem;
    border: 1px solid transparent;

    &.active {
      border-color: #ffd0c0;
      background: #fff8f4;
    }

    &.disabled {
      opacity: 0.55;
    }
  }

  &__cover {
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.45rem;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.84rem;
    color: #222;
    font-weight: 500;
  }

  &__mood {
    font-size: 0.64rem;
    font-weight: 400;
    color: #ee5b3f;
    background: #fff1eb;
    padding: 0.05rem 0.3rem;
    border-radius: 0.5rem;
  }

  &__desc {
    font-size: 0.68rem;
    color: #999;
    margin-top: 0.1rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    font-size: 0.64rem;
    color: #bbb;
    margin-top: 0.05rem;
  }

  &__check {
    color: #ee5b3f;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.55rem 0.9rem calc(0.55rem + env(safe-area-inset-bottom));
    font-size: 0.72rem;
    color: #888;
    background: #fff;
    box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.04);
  }
}
</style>