<!-- 发布方式选择：上传音频/视频、录音、读短文、声音小记 -->
<template>
  <div class="publish-modes" :class="`publish-modes--${variant}`">
    <button
        v-for="mode in modes"
        :key="mode.key"
        type="button"
        class="publish-mode"
        :class="`publish-mode--${mode.theme}`"
        @click="emit('select', mode.key)"
    >
      <span class="publish-mode__icon"><van-icon :name="mode.icon"/></span>
      <span class="publish-mode__body">
        <span class="publish-mode__title">{{ mode.title }}</span>
        <span class="publish-mode__desc">{{ mode.desc }}</span>
      </span>
      <van-icon class="publish-mode__arrow" name="arrow"/>
    </button>
  </div>
</template>

<script setup lang="ts">
export type PublishModeKey = 'audio' | 'video' | 'record' | 'read' | 'note';

withDefaults(defineProps<{
  variant?: 'sheet' | 'panel';
}>(), {
  variant: 'sheet',
});

const emit = defineEmits<{
  select: [mode: PublishModeKey];
}>();

interface PublishMode {
  key: PublishModeKey;
  icon: string;
  title: string;
  desc: string;
  theme: string;
}

const modes: PublishMode[] = [
  {key: 'audio', icon: 'music-o', title: '上传音频', desc: 'mp3 / m4a / wav · 200MB 内', theme: 'blue'},
  {key: 'video', icon: 'video-o', title: '上传视频', desc: 'mp4 / mov · 200MB 内', theme: 'coral'},
  {key: 'record', icon: 'volume-o', title: '我要录音', desc: '打开麦克风，边说边录', theme: 'mint'},
  {key: 'read', icon: 'edit', title: '读短文', desc: '提词器跟读，轻松录有声', theme: 'purple'},
  {key: 'note', icon: 'notes-o', title: '声音小记', desc: '随手记灵感，快速发布', theme: 'amber'},
];
</script>

<style scoped lang="scss">
.publish-modes {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;

  &--sheet {
    margin-bottom: 0.9rem;
  }
}

.publish-mode {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  box-sizing: border-box;
  padding: 0.65rem 0.7rem;
  border: 1px solid transparent;
  border-radius: 0.85rem;
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 8px rgba(31, 43, 61, 0.08);
  }

  &__icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 0.6rem;
    color: #fff;
    font-size: 1rem;
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
  }

  &__title {
    font-size: 0.83rem;
    font-weight: 600;
    color: #1f2b3d;
  }

  &__desc {
    font-size: 0.65rem;
    color: #6b7789;
    line-height: 1.35;
  }

  &__arrow {
    flex: none;
    font-size: 0.85rem;
  }

  &--blue {
    background: linear-gradient(150deg, #eef6ff 0%, #dcebff 100%);
    border-color: #d3e4ff;

    .publish-mode__icon {
      background: linear-gradient(140deg, #6ea8ff 0%, #3178c6 100%);
    }

    .publish-mode__arrow {
      color: #3178c6;
    }
  }

  &--coral {
    background: linear-gradient(150deg, #fff3f0 0%, #ffe3dd 100%);
    border-color: #ffd9d1;

    .publish-mode__icon {
      background: linear-gradient(140deg, #ff9a86 0%, #e2523f 100%);
    }

    .publish-mode__arrow {
      color: #d4513f;
    }
  }

  &--mint {
    background: linear-gradient(150deg, #eefaf5 0%, #d9f3e8 100%);
    border-color: #cdeedd;

    .publish-mode__icon {
      background: linear-gradient(140deg, #55d3a4 0%, #12a175 100%);
    }

    .publish-mode__arrow {
      color: #12a175;
    }
  }

  &--purple {
    background: linear-gradient(150deg, #f6f1ff 0%, #e8dcff 100%);
    border-color: #e2d5ff;

    .publish-mode__icon {
      background: linear-gradient(140deg, #a48bff 0%, #7a5af8 100%);
    }

    .publish-mode__arrow {
      color: #7a5af8;
    }
  }

  &--amber {
    background: linear-gradient(150deg, #fff8e8 0%, #ffefcf 100%);
    border-color: #ffe5b5;

    .publish-mode__icon {
      background: linear-gradient(140deg, #ffc661 0%, #ed9414 100%);
    }

    .publish-mode__arrow {
      color: #d8880a;
    }
  }
}
</style>
