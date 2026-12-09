<template>
  <div class="memory-game">
    <div class="memory-stat">
      <span>步数 <b>{{ moves }}</b></span>
      <span>配对 <b>{{ matched }}/{{ totalPairs }}</b></span>
      <button class="memory-reset" @click="reset">重开</button>
    </div>

    <div class="memory-grid">
      <div
          v-for="card in cards"
          :key="card.id"
          class="memory-card"
          :class="{ 'is-open': card.opened || card.done, 'is-done': card.done }"
          @click="flip(card)"
      >
        <span v-if="card.opened || card.done">{{ card.emoji }}</span>
        <span v-else class="memory-card__back">?</span>
      </div>
    </div>

    <p class="memory-tip">把相同的两张音效卡翻出来，全部配对即通关</p>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number }): void;
}>();

const EMOJIS = ["🎧", "🎙️", "📻", "🎵", "🎼", "🔔", "🥁", "🎤"];

interface Card {
  id: number;
  emoji: string;
  opened: boolean;
  done: boolean;
}

const cards = ref<Card[]>([]);
const moves = ref(0);
const opened = ref<number[]>([]);
const locked = ref(false);
const finished = ref(false);

const totalPairs = EMOJIS.length;

const matched = computed(() => cards.value.filter((item) => item.done).length / 2);

const build = () => {
  const deck = [...EMOJIS, ...EMOJIS]
      .map((emoji, index) => ({emoji, sort: Math.random(), index}))
      .sort((a, b) => a.sort - b.sort)
      .map((item, index) => ({id: index, emoji: item.emoji, opened: false, done: false}));
  cards.value = deck;
  opened.value = [];
  moves.value = 0;
  locked.value = false;
  finished.value = false;
};

const reset = () => build();

const flip = (card: Card) => {
  if (locked.value || card.done || card.opened) return;
  card.opened = true;
  opened.value.push(card.id);

  if (opened.value.length < 2) return;

  moves.value += 1;
  const [firstId, secondId] = opened.value;
  const first = cards.value.find((item) => item.id === firstId)!;
  const second = cards.value.find((item) => item.id === secondId)!;

  if (first.emoji === second.emoji) {
    first.done = true;
    second.done = true;
    opened.value = [];
    if (cards.value.every((item) => item.done) && !finished.value) {
      finished.value = true;
      setTimeout(() => {
        emits("result", {
          title: "全部配对完成",
          desc: `用了 ${moves.value} 步，记忆力不错`,
          score: `${moves.value} 步`,
          raw: Math.max(1, 200 - moves.value * 8),
        });
      }, 350);
    }
    return;
  }

  locked.value = true;
  setTimeout(() => {
    first.opened = false;
    second.opened = false;
    opened.value = [];
    locked.value = false;
  }, 620);
};

build();
</script>

<style scoped lang="scss">
.memory-game {
  padding: 0.6rem 0.9rem 1.2rem;

  .memory-stat {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.72rem;
    color: #4b5563;
    margin-bottom: 0.7rem;

    b {
      color: #1f6fd0;
    }
  }

  .memory-reset {
    border: none;
    background: #eef4ff;
    color: #1f6fd0;
    font-size: 0.68rem;
    padding: 0.16rem 0.6rem;
    border-radius: 0.6rem;
    cursor: pointer;
  }

  .memory-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.45rem;
  }

  .memory-card {
    aspect-ratio: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.5rem;
    background: linear-gradient(135deg, #4aa3f5, #1f6fd0);
    color: #fff;
    font-size: 1.2rem;
    cursor: pointer;
    transition: background 0.2s ease, transform 0.15s ease;
    user-select: none;

    &__back {
      font-size: 0.9rem;
      opacity: 0.75;
    }

    &.is-open {
      background: #fff;
      border: 1px solid #e5e7eb;
    }

    &.is-done {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      cursor: default;
    }

    &:active {
      transform: scale(0.96);
    }
  }

  .memory-tip {
    margin-top: 0.8rem;
    font-size: 0.62rem;
    color: #9aa3b2;
    text-align: center;
  }
}
</style>