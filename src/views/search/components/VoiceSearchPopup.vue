<!--
  语音搜索面板：搜索框右侧麦克风唤起，说话即转文字并自动发起搜索。
  双引擎：Chromium 走浏览器原生 Web Speech（流式出字）；Safari / Firefox / WebView 走
  MediaRecorder 录音 + 服务端 ASR。两条链路都不可用时给明确引导，不做静默失败。
-->
<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      teleport="body"
      class="voice-search"
      @update:show="onShowChange"
  >
    <div class="voice-search__head">
      <span class="voice-search__title">语音搜索</span>
      <span class="voice-search__cancel" @click="close">取消</span>
    </div>

    <div class="voice-search__stage">
      <!-- 麦克风按钮：收音或服务端转写中显示波纹，点击可提前结束/重试 -->
      <button class="mic" :class="{'is-active': listening || transcribing}" type="button" @click="onMicClick">
        <span v-if="listening || transcribing" class="mic__ring"></span>
        <span v-if="listening || transcribing" class="mic__ring mic__ring--delay"></span>
        <van-icon :name="listening || transcribing ? 'pause' : 'audio'" class="mic__icon"/>
      </button>

      <!-- 声波柱：纯视觉反馈，真实音量不做可视化，避免波形乱跳分散注意 -->
      <div v-if="listening || transcribing" class="wave">
        <i v-for="n in 5" :key="n" :style="{animationDelay: `${(n - 1) * 0.12}s`}"></i>
      </div>

      <p class="voice-search__text" :class="{'is-placeholder': !displayText}">
        {{ displayText }}
      </p>
      <p class="voice-search__tip">{{ tip }}</p>

      <van-button
          v-if="errorMessage && !listening && !transcribing"
          class="voice-search__retry"
          type="primary"
          round
          size="small"
          @click="startListening"
      >
        重新说一次
      </van-button>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, nextTick, onUnmounted, ref, watch} from "vue";
import {isNativeVoiceSupported, isVoiceInputSupported, useVoiceInput} from "@/composables/use_voice_input.ts";

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  /** 识别成功，交给搜索页发起搜索 */
  (e: 'confirm', keyword: string): void;
}>();

const unsupported = ref(!isVoiceInputSupported());
const listening = ref(false);
// 服务端 ASR 是"说完再上传识别"，这段空窗要给明确反馈，否则用户以为卡死
const transcribing = ref(false);
const draft = ref('');
const errorMessage = ref('');
// 已经抛出过结果就不再重复抛，避免 stop 兜底和 final 回调各触发一次搜索
const confirmed = ref(false);
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

const voice = useVoiceInput({
  onInterim: (text) => {
    draft.value = text;
    errorMessage.value = '';
  },
  onFinal: (text) => finish(text),
  onStatus: (status) => {
    listening.value = status === 'listening';
    transcribing.value = status === 'transcribing';
  },
  onError: (error) => {
    listening.value = false;
    transcribing.value = false;
    // 用户主动取消（关面板）时不用弹错误
    if (error.code === 'aborted') return;
    errorMessage.value = error.message;
  },
});

const displayText = computed(() => {
  if (unsupported.value) return '当前浏览器不支持语音输入';
  if (transcribing.value) return '正在识别你说的…';
  if (draft.value) return draft.value;
  if (listening.value) return '请说出你想搜索的内容…';
  if (errorMessage.value) return '这次没听清';
  return '点击麦克风开始说话';
});

const tip = computed(() => {
  if (unsupported.value) return '请允许麦克风权限，或直接用键盘输入搜索';
  if (errorMessage.value) return errorMessage.value;
  if (transcribing.value) return '正在转文字，转完会自动搜索';
  if (listening.value) {
    // 原生是说完自动收敛；服务端必须先点结束才开始上传识别，提示必须区分
    return isNativeVoiceSupported() && voice.getEngine() !== 'server'
        ? '支持普通话，说完会自动搜索'
        : '说完点击麦克风结束，自动识别并搜索';
  }
  return '最长可连续说 30 秒';
});

const clearFallbackTimer = () => {
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
};

const startListening = async () => {
  if (unsupported.value) return;
  clearFallbackTimer();
  draft.value = '';
  errorMessage.value = '';
  confirmed.value = false;
  // server 引擎要等麦克风授权返回才进入 listening，故这里必须 await
  const started = await voice.start();
  listening.value = started;
};

/** 识别到结果：短暂停留展示文字后关闭面板并交给搜索页 */
const finish = (text: string) => {
  const keyword = text.trim();
  listening.value = false;
  transcribing.value = false;
  if (!keyword) {
    errorMessage.value = '没有听清，请再说一次';
    return;
  }
  if (confirmed.value) return;
  confirmed.value = true;
  clearFallbackTimer();
  draft.value = keyword;
  setTimeout(() => {
    emit('confirm', keyword);
    emit('update:show', false);
  }, 250);
};

/** 点麦克风：收音中表示"我说完了"；转写中表示"我想重说"，直接取消重来 */
const onMicClick = () => {
  if (unsupported.value) return;
  if (transcribing.value) {
    clearFallbackTimer();
    voice.cancel();
    transcribing.value = false;
    void startListening();
    return;
  }
  if (!listening.value) {
    void startListening();
    return;
  }

  const engine = voice.getEngine();
  listening.value = false;
  void voice.stop();
  if (engine === 'server') {
    // server 结果由 onFinal 回调驱动（stopServer 内部触发），这里不设兜底定时器，
    // 否则 1.2s 后 ASR 还没返回就会误报"没有听清"。
    return;
  }
  // 浏览器 final 结果可能稍晚返回，先留一点时间；仍拿不到就用草稿兜底
  clearFallbackTimer();
  fallbackTimer = setTimeout(() => {
    const text = voice.getText();
    if (!confirmed.value && text) {
      finish(text);
    } else if (!confirmed.value) {
      errorMessage.value = '没有听清，请再说一次';
    }
  }, 1200);
};

const close = () => {
  emit('update:show', false);
};

const onShowChange = (value: boolean) => {
  emit('update:show', value);
};

// 打开即开始收音；关闭时立刻释放麦克风，避免后台一直占用录音通道
watch(
    () => props.show,
    async (visible) => {
      clearFallbackTimer();
      if (visible) {
        draft.value = '';
        errorMessage.value = '';
        confirmed.value = false;
        await nextTick();
        void startListening();
      } else {
        listening.value = false;
        transcribing.value = false;
        voice.cancel();
      }
    },
);

onUnmounted(() => {
  clearFallbackTimer();
  voice.cancel();
});
</script>

<style lang="scss" scoped>
.voice-search {
  padding: 0.9rem 0.9rem calc(1.2rem + env(safe-area-inset-bottom));
  background: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.6rem;
  }

  &__title {
    font-size: 0.86rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  &__cancel {
    font-size: 0.78rem;
    color: #969799;
    padding: 0.1rem 0;
  }

  &__stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.5rem 0 0.2rem;
  }

  &__text {
    margin: 0.75rem 0 0;
    max-width: 100%;
    min-height: 1.5rem;
    padding: 0 0.4rem;
    text-align: center;
    font-size: 0.86rem;
    line-height: 1.5;
    color: #1f2b3d;
    word-break: break-all;

    &.is-placeholder {
      color: #9aa4b2;
      font-weight: 400;
    }
  }

  &__tip {
    margin: 0.35rem 0 0;
    min-height: 1rem;
    padding: 0 0.6rem;
    text-align: center;
    font-size: 0.66rem;
    line-height: 1.4;
    color: #9aa4b2;
  }

  &__retry {
    margin-top: 0.7rem;
    padding: 0 1rem;
    height: 1.7rem;
    font-size: 0.74rem;
    border: none;
    background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  }
}

/* 麦克风主按钮 */
.mic {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.4rem;
  height: 3.4rem;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  box-shadow: 0 6px 18px rgba(255, 122, 26, 0.28);
  transition: transform 0.16s ease, box-shadow 0.16s ease;

  &:active {
    transform: scale(0.96);
  }

  &.is-active {
    box-shadow: 0 8px 22px rgba(255, 122, 26, 0.4);
  }

  &__icon {
    font-size: 1.5rem;
    color: #fff;
  }

  /* 两圈扩散波纹，错开延迟形成连续呼吸感 */
  &__ring {
    position: absolute;
    inset: -0.1rem;
    border-radius: 50%;
    background: rgba(255, 122, 26, 0.28);
    animation: mic-ripple 1.8s ease-out infinite;

    &--delay {
      animation-delay: 0.9s;
    }
  }
}

@keyframes mic-ripple {
  0% {
    transform: scale(1);
    opacity: 0.55;
  }
  100% {
    transform: scale(1.65);
    opacity: 0;
  }
}

/* 声波柱 */
.wave {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 0.14rem;
  height: 1rem;
  margin-top: 0.7rem;

  i {
    width: 0.14rem;
    height: 0.35rem;
    border-radius: 999px;
    background: linear-gradient(180deg, #ffb27a 0%, #ff7a1a 100%);
    animation: wave-bounce 0.9s ease-in-out infinite;
  }
}

@keyframes wave-bounce {
  0%,
  100% {
    height: 0.3rem;
    opacity: 0.6;
  }
  50% {
    height: 1rem;
    opacity: 1;
  }
}
</style>
