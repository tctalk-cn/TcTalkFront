<template>
  <div class="mole-game">
    <div class="mole-stat">
      <span>得分 <b>{{ score }}</b></span>
      <span>剩余 <b>{{ seconds }}</b>s</span>
      <button class="mole-btn" @click="start">{{ running ? '重新开始' : '开始游戏' }}</button>
    </div>

    <div class="mole-grid">
      <div
          v-for="index in 9"
          :key="index"
          class="mole-hole"
          :class="{ 'is-active': index - 1 === activeIndex && running }"
          @click="hit(index - 1)"
      >
        <span v-if="index - 1 === activeIndex && running">🐹</span>
      </div>
    </div>

    <p class="mole-tip">30 秒内点中越多地鼠越好，每只 1 分</p>
  </div>
</template>

<script setup lang="ts">
import {onUnmounted, ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number }): void;
}>();

const TOTAL_SECONDS = 30;

const score = ref(0);
const seconds = ref(TOTAL_SECONDS);
const activeIndex = ref(-1);
const running = ref(false);

let spawnTimer: number | null = null;
let tickTimer: number | null = null;

const clearTimers = () => {
  if (spawnTimer !== null) window.clearInterval(spawnTimer);
  if (tickTimer !== null) window.clearInterval(tickTimer);
  spawnTimer = null;
  tickTimer = null;
};

const stop = () => {
  clearTimers();
  running.value = false;
  activeIndex.value = -1;
};

const start = () => {
  clearTimers();
  score.value = 0;
  seconds.value = TOTAL_SECONDS;
  running.value = true;

  spawnTimer = window.setInterval(() => {
    activeIndex.value = Math.floor(Math.random() * 9);
  }, 760);

  tickTimer = window.setInterval(() => {
    seconds.value -= 1;
    if (seconds.value <= 0) {
      stop();
      emits("result", {
        title: "时间到",
        desc: score.value >= 20 ? "手速惊人，去榜单上看看" : "再来一局，手速还能更快",
        score: `${score.value} 分`,
        raw: score.value,
      });
    }
  }, 1000);
};

const hit = (index: number) => {
  if (!running.value || index !== activeIndex.value) return;
  score.value += 1;
  activeIndex.value = -1;
};

onUnmounted(stop);
</script>

<style scoped lang="scss">
.mole-game {
  padding: 0.6rem 0.9rem 1.2rem;

  .mole-stat {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.72rem;
    color: #4b5563;
    margin-bottom: 0.7rem;

    b {
      color: #ef4444;
    }
  }

  .mole-btn {
    border: none;
    background: #eef4ff;
    color: #1f6fd0;
    font-size: 0.68rem;
    padding: 0.16rem 0.6rem;
    border-radius: 0.6rem;
    cursor: pointer;
  }

  .mole-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .mole-hole {
    aspect-ratio: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.6rem;
    background: radial-gradient(circle at 50% 65%, #d9c7a7, #c2ab88);
    font-size: 1.5rem;
    cursor: pointer;
    box-shadow: inset 0 -0.2rem 0.4rem rgba(0, 0, 0, 0.12);
    user-select: none;

    &.is-active {
      background: radial-gradient(circle at 50% 65%, #ffe8b8, #f5c86a);
      animation: pop 0.18s ease;
    }
  }

  @keyframes pop {
    from { transform: scale(0.9); }
    to { transform: scale(1); }
  }

  .mole-tip {
    margin-top: 0.8rem;
    font-size: 0.62rem;
    color: #9aa3b2;
    text-align: center;
  }
}
</style>