<template>
  <div class="g2048" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
    <div class="g2048-bar">
      <span>得分 <b>{{ score }}</b></span>
      <span>最高 <b>{{ best }}</b></span>
      <button class="g2048-btn" @click="reset">重开</button>
    </div>

    <div class="g2048-board">
      <div v-for="(value, index) in cells" :key="index" class="g2048-cell" :class="tileClass(value)">
        {{ value || '' }}
      </div>
    </div>

    <div class="g2048-pad">
      <button @click="move('up')">↑</button>
      <div>
        <button @click="move('left')">←</button>
        <button @click="move('down')">↓</button>
        <button @click="move('right')">→</button>
      </div>
    </div>
    <p class="g2048-tip">滑动或用方向键操作，相同数字合并，目标 2048</p>
  </div>
</template>

<script setup lang="ts">
import {onMounted, onUnmounted, ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number }): void;
}>();

const SIZE = 4;
const cells = ref<number[]>(Array(SIZE * SIZE).fill(0));
const score = ref(0);
const best = ref(0);
const finished = ref(false);

const tileClass = (value: number) => {
  if (!value) return "g2048-cell--empty";
  const level = Math.min(11, Math.log2(value));
  return `g2048-cell--v${level}`;
};

const emptyIndexes = () => cells.value.map((value, index) => (value ? -1 : index)).filter((index) => index >= 0);

const spawn = () => {
  const empty = emptyIndexes();
  if (!empty.length) return;
  const index = empty[Math.floor(Math.random() * empty.length)];
  cells.value[index] = Math.random() < 0.9 ? 2 : 4;
};

const merge = (list: number[]): { list: number[]; gained: number } => {
  const values = list.filter((value) => value);
  const result: number[] = [];
  let gained = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === values[i + 1]) {
      const merged = values[i] * 2;
      result.push(merged);
      gained += merged;
      i += 1;
    } else {
      result.push(values[i]);
    }
  }
  while (result.length < SIZE) result.push(0);
  return {list: result, gained};
};

const canMove = (): boolean => {
  if (emptyIndexes().length) return true;
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const value = cells.value[row * SIZE + col];
      if (col + 1 < SIZE && cells.value[row * SIZE + col + 1] === value) return true;
      if (row + 1 < SIZE && cells.value[(row + 1) * SIZE + col] === value) return true;
    }
  }
  return false;
};

const mergeLine = (indexes: number[]): number => {
  const values = indexes.map((index) => cells.value[index]);
  const {list, gained} = merge(values);
  indexes.forEach((index, position) => {
    cells.value[index] = list[position];
  });
  return gained;
};

const move = (direction: string) => {
  if (finished.value) return;
  const before = cells.value.join(",");
  let gainedTotal = 0;

  for (let line = 0; line < SIZE; line++) {
    const indexes: number[] = [];
    for (let step = 0; step < SIZE; step++) {
      if (direction === "left") indexes.push(line * SIZE + step);
      if (direction === "right") indexes.push(line * SIZE + (SIZE - 1 - step));
      if (direction === "up") indexes.push(step * SIZE + line);
      if (direction === "down") indexes.push((SIZE - 1 - step) * SIZE + line);
    }
    gainedTotal += mergeLine(indexes);
  }

  if (cells.value.join(",") === before) return;
  score.value += gainedTotal;
  if (score.value > best.value) best.value = score.value;
  spawn();

  if (cells.value.includes(2048) && !finished.value) {
    finished.value = true;
    emits("result", {title: "达成 2048", desc: `最终得分 ${score.value}`, score: String(score.value), raw: score.value});
    return;
  }
  if (!canMove()) {
    finished.value = true;
    emits("result", {title: "无子可动", desc: `最终得分 ${score.value}`, score: String(score.value), raw: score.value});
  }
};

const reset = () => {
  cells.value = Array(SIZE * SIZE).fill(0);
  score.value = 0;
  finished.value = false;
  spawn();
  spawn();
};

let touchX = 0;
let touchY = 0;
const onTouchStart = (event: TouchEvent) => {
  touchX = event.changedTouches[0].clientX;
  touchY = event.changedTouches[0].clientY;
};
const onTouchEnd = (event: TouchEvent) => {
  const dx = event.changedTouches[0].clientX - touchX;
  const dy = event.changedTouches[0].clientY - touchY;
  if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
};

const KEY_MAP: Record<string, string> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

const onKeydown = (event: KeyboardEvent) => {
  const direction = KEY_MAP[event.key];
  if (!direction) return;
  event.preventDefault();
  move(direction);
};

onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));

reset();
</script>

<style scoped lang="scss">
.g2048 {
  padding: 0.6rem 0.8rem 1rem;

  &-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.7rem;
    color: #4b5563;
    margin-bottom: 0.6rem;

    b {
      color: #1f6fd0;
    }
  }

  &-btn {
    border: none;
    background: #eef4ff;
    color: #1f6fd0;
    font-size: 0.66rem;
    padding: 0.16rem 0.55rem;
    border-radius: 0.5rem;
    cursor: pointer;
  }

  &-board {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.35rem;
    padding: 0.35rem;
    background: #bbada0;
    border-radius: 0.5rem;
  }

  &-cell {
    aspect-ratio: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.3rem;
    font-weight: 700;
    font-size: 0.9rem;
    color: #776e65;

    &--empty {
      background: #cdc1b4;
    }

    &--v1 { background: #eee4da; }
    &--v2 { background: #ede0c8; }
    &--v3 { background: #f2b179; color: #fff; }
    &--v4 { background: #f59563; color: #fff; }
    &--v5 { background: #f67c5f; color: #fff; }
    &--v6 { background: #f65e3b; color: #fff; }
    &--v7 { background: #edcf72; color: #fff; }
    &--v8 { background: #edcc61; color: #fff; }
    &--v9 { background: #edc850; color: #fff; }
    &--v10 { background: #edc53f; color: #fff; }
    &--v11 { background: #edc22e; color: #fff; }
  }

  &-pad {
    margin-top: 0.7rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;

    div {
      display: flex;
      gap: 0.25rem;
    }

    button {
      width: 1.9rem;
      height: 1.9rem;
      border: none;
      border-radius: 0.4rem;
      background: #eef4ff;
      color: #1f6fd0;
      font-size: 0.85rem;
      cursor: pointer;
    }
  }

  &-tip {
    margin-top: 0.6rem;
    font-size: 0.6rem;
    color: #9aa3b2;
    text-align: center;
  }
}
</style>