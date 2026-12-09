<template>
  <div class="rps-game">
    <div class="rps-stat">
      <span>你 <b>{{ playerScore }}</b></span>
      <span>第 {{ Math.min(round, ROUNDS) }}/{{ ROUNDS }} 局</span>
      <span>电脑 <b>{{ cpuScore }}</b></span>
    </div>

    <div class="rps-stage">
      <div class="rps-hand">{{ playerHand }}</div>
      <div class="rps-vs">VS</div>
      <div class="rps-hand rps-hand--cpu">{{ cpuHand }}</div>
    </div>

    <p class="rps-verdict">{{ verdict }}</p>

    <div class="rps-actions">
      <button
          v-for="item in CHOICES"
          :key="item.key"
          class="rps-choice"
          :disabled="locked || finished"
          @click="play(item.key)"
      >
        <span>{{ item.emoji }}</span>
        {{ item.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number }): void;
}>();

const CHOICES = [
  {key: "rock", label: "石头", emoji: "✊"},
  {key: "scissor", label: "剪刀", emoji: "✌️"},
  {key: "paper", label: "布", emoji: "✋"},
] as const;

const ROUNDS = 3;
const BEAT: Record<string, string> = {rock: "scissor", scissor: "paper", paper: "rock"};

const round = ref(1);
const playerScore = ref(0);
const cpuScore = ref(0);
const playerHand = ref("✊");
const cpuHand = ref("✊");
const verdict = ref("出拳吧，三局定胜负");
const locked = ref(false);
const finished = ref(false);

const play = (key: string) => {
  if (locked.value || finished.value) return;
  locked.value = true;

  const cpuKey = CHOICES[Math.floor(Math.random() * CHOICES.length)].key;
  playerHand.value = CHOICES.find((item) => item.key === key)!.emoji;
  cpuHand.value = CHOICES.find((item) => item.key === cpuKey)!.emoji;

  if (key === cpuKey) {
    verdict.value = "平局，再来一局";
  } else if (BEAT[key] === cpuKey) {
    playerScore.value += 1;
    verdict.value = "这局你赢了";
  } else {
    cpuScore.value += 1;
    verdict.value = "这局电脑赢了";
  }

  setTimeout(() => {
    locked.value = false;
    if (round.value >= ROUNDS) {
      finished.value = true;
      const win = playerScore.value > cpuScore.value;
      emits("result", {
        title: win ? "你赢了电脑" : playerScore.value === cpuScore.value ? "打平了" : "电脑小胜",
        desc: `最终比分 ${playerScore.value} : ${cpuScore.value}`,
        score: `${playerScore.value} : ${cpuScore.value}`,
        raw: playerScore.value * 30,
      });
      return;
    }
    round.value += 1;
  }, 700);
};
</script>

<style scoped lang="scss">
.rps-game {
  padding: 0.6rem 0.9rem 1.2rem;

  .rps-stat {
    display: flex;
    justify-content: space-between;
    font-size: 0.72rem;
    color: #4b5563;
    margin-bottom: 0.9rem;

    b {
      color: #1f6fd0;
    }
  }

  .rps-stage {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    margin-bottom: 0.6rem;
  }

  .rps-hand {
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 1rem;
    background: #f5f7fb;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
  }

  .rps-vs {
    font-size: 0.8rem;
    font-weight: 700;
    color: #c0c7d2;
  }

  .rps-verdict {
    text-align: center;
    font-size: 0.72rem;
    color: #6b7280;
    min-height: 1.1rem;
    margin-bottom: 0.9rem;
  }

  .rps-actions {
    display: flex;
    gap: 0.5rem;
  }

  .rps-choice {
    flex: 1;
    border: 1px solid #e5e7eb;
    background: #fff;
    border-radius: 0.7rem;
    padding: 0.5rem 0;
    font-size: 0.7rem;
    color: #374151;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.15rem;

    span {
      font-size: 1.3rem;
    }

    &:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  }
}
</style>