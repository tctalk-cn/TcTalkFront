<!-- UploadPopup.vue 发布面板 -->
<template>
  <van-popup
      :show="modelValue"
      position="bottom"
      round
      closeable
      :style="{ height: '92%' }"
      @close="emit('update:modelValue', false)"
  >
    <div class="publish-sheet">
      <header class="publish-sheet__head">
        <h2 class="publish-sheet__title">发布作品</h2>
        <p class="publish-sheet__subtitle">上传、录音、朗读、小记，选一种开始创作</p>
      </header>

      <!-- 发布类型 -->
      <PublishModes @select="onSelectMode"/>

      <!-- 走进AI -->
      <section class="publish-sheet__ai">
        <div class="section-head">
          <span class="section-head__title">走进AI</span>
          <span class="section-head__tip">AI 创作工具，效率翻倍</span>
        </div>
        <van-swipe
            class="ai-swipe"
            :autoplay="3600"
            indicator-color="#2f7cf6"
            :show-indicators="true"
            lazy-render
        >
          <van-swipe-item v-for="ad in aiAds" :key="ad.title">
            <div class="ai-card" :class="`ai-card--${ad.theme}`" @click="onAdClick(ad)">
              <span class="ai-card__tag">{{ ad.tag }}</span>
              <p class="ai-card__title">{{ ad.title }}</p>
              <p class="ai-card__desc">{{ ad.desc }}</p>
              <span class="ai-card__cta">{{ ad.cta }}<van-icon name="arrow"/></span>
            </div>
          </van-swipe-item>
        </van-swipe>
      </section>

      <!-- 其他工具 -->
      <section class="publish-sheet__tools">
        <div class="section-head">
          <span class="section-head__title">更多创作</span>
        </div>
        <div class="tool-grid">
          <button type="button" class="tool tool--primary" @click="goPage('/creative/quickCompose')">
            <span class="tool__icon"><van-icon name="play-circle-o"/></span>
            <span class="tool__text">一键成片</span>
          </button>
          <button type="button" class="tool" @click="goPage('/creative/albumCreate')">
            <span class="tool__icon"><van-icon name="diamond-o"/></span>
            <span class="tool__text">创作专辑</span>
          </button>
          <!-- 发动态：带 compose=1 直接拉起动态 Tab 的发布弹层 -->
          <button type="button" class="tool" @click="goPage('/creative/center/myDynamic?compose=1')">
            <span class="tool__icon"><van-icon name="comment-o"/></span>
            <span class="tool__text">发动态</span>
          </button>
          <button type="button" class="tool" @click="toastSoon('写专栏')">
            <span class="tool__icon"><van-icon name="description-o"/></span>
            <span class="tool__text">写专栏</span>
          </button>
          <button type="button" class="tool" @click="toastSoon('拍视频')">
            <span class="tool__icon"><van-icon name="photograph"/></span>
            <span class="tool__text">拍视频</span>
          </button>
          <button type="button" class="tool" @click="toastSoon('开直播')">
            <span class="tool__icon"><van-icon name="live"/></span>
            <span class="tool__text">开直播</span>
          </button>
        </div>
      </section>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import PublishModes, {type PublishModeKey} from "@/views/creation/components/PublishModes.vue";

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits(['update:modelValue']);

const router = useRouter();

const goUpload = (type: 'audio' | 'video') => {
  emit('update:modelValue', false);
  router.push({name: Pages.quickUpload, query: {type}});
};

const onSelectMode = (mode: PublishModeKey) => {
  emit('update:modelValue', false);
  if (mode === 'audio' || mode === 'video') {
    router.push({name: Pages.quickUpload, query: {type: mode}});
    return;
  }
  router.push({name: Pages.voiceCreate, query: {mode}});
};

const goPage = (path: string) => {
  emit('update:modelValue', false);
  router.push(path);
};

const toastSoon = (name: string) => showToast(`${name}功能即将上线`);

interface AiAd {
  tag: string;
  title: string;
  desc: string;
  cta: string;
  theme: 'blue' | 'purple' | 'mint';
  /** 点击后打开的 AI 工作台 Tab */
  tab: 'cover' | 'clip' | 'voice';
}

// AI 能力入口：全部由本机 Ollama + ffmpeg 驱动，点击直达 AI 创作工作台对应 Tab
const aiAds: AiAd[] = [
  {
    tag: 'AI 声音画像',
    title: '30 秒读懂你的音色',
    desc: '分析声音样本，生成音色画像与有声书开篇脚本',
    cta: '立即体验',
    theme: 'blue',
    tab: 'voice',
  },
  {
    tag: 'AI 智能剪辑',
    title: '一句话剪出高潮片段',
    desc: '自动识别精彩段落，配字幕与背景音乐，一键出片',
    cta: '去看看',
    theme: 'purple',
    tab: 'clip',
  },
  {
    tag: 'AI 封面生成',
    title: '标题一键变封面',
    desc: '输入标题生成 4 张风格封面，可下载或直接发布',
    cta: '免费试用',
    theme: 'mint',
    tab: 'cover',
  },
];

const onAdClick = (ad: AiAd) => goPage(`/creative/aiStudio?tab=${ad.tab}`);
</script>

<style scoped lang="scss">
.publish-sheet {
  box-sizing: border-box;
  height: 100%;
  padding: 0.9rem 0.9rem 2rem;
  overflow-y: auto;
  background: #f6f8fb;
}

.publish-sheet__head {
  padding: 0.2rem 0.2rem 0.7rem;

  .publish-sheet__title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  .publish-sheet__subtitle {
    margin: 0.25rem 0 0;
    font-size: 0.75rem;
    color: #75808f;
  }
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 0.2rem 0.45rem;
  margin-top: 0.2rem;

  &__title {
    font-size: 0.85rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__tip {
    font-size: 0.65rem;
    color: #8d97a6;
  }
}

.ai-swipe {
  border-radius: 0.9rem;
  overflow: hidden;
}

.ai-card {
  box-sizing: border-box;
  height: 6.8rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.9rem;
  border: 1px solid transparent;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  cursor: pointer;

  &__tag {
    align-self: flex-start;
    padding: 0.08rem 0.42rem;
    border-radius: 999px;
    font-size: 0.6rem;
    font-weight: 600;
    color: #fff;
    background: rgba(31, 43, 61, 0.42);
  }

  &__title {
    margin: 0.35rem 0 0;
    font-size: 0.92rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__desc {
    margin: 0.15rem 0 0;
    font-size: 0.66rem;
    line-height: 1.45;
    color: #5d6a7e;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: 0.12rem;
    margin-top: 0.35rem;
    align-self: flex-start;
    padding: 0.12rem 0.55rem;
    border-radius: 999px;
    font-size: 0.65rem;
    font-weight: 600;
    color: #fff;
    background: #2f7cf6;
  }

  &--blue {
    background: linear-gradient(140deg, #ffede8 0%, #dbe9ff 100%);
    border-color: #d3e2ff;
  }

  &--purple {
    background: linear-gradient(140deg, #f4efff 0%, #e7dcff 100%);
    border-color: #e0d2ff;

    .ai-card__cta {
      background: #7a5af8;
    }
  }

  &--mint {
    background: linear-gradient(140deg, #ecfaf4 0%, #d9f4e8 100%);
    border-color: #cdeede;

    .ai-card__cta {
      background: #12a175;
    }
  }
}

.publish-sheet__tools {
  margin-top: 0.9rem;
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.4rem;
}

.tool {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.6rem 0.1rem;
  border: 1px solid #e8ecf3;
  border-radius: 0.8rem;
  background: #fff;
  cursor: pointer;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.7rem;
    height: 1.7rem;
    border-radius: 50%;
    background: #ffede8;
    color: #3178c6;
    font-size: 0.95rem;
  }

  &__text {
    font-size: 0.68rem;
    color: #3d4a5d;
    white-space: nowrap;
  }

  /* 一键成片是主推入口，用实心渐变和其余工具区分开 */
  &--primary {
    border-color: transparent;
    background: linear-gradient(140deg, #ffede8 0%, #dbe9ff 100%);

    .tool__icon {
      background: linear-gradient(135deg, #ff7a45, #ee5b3f);
      color: #fff;
      box-shadow: 0 0.15rem 0.4rem rgba(31, 111, 208, 0.32);
    }

    .tool__text {
      color: #ee5b3f;
      font-weight: 600;
    }
  }
}
</style>