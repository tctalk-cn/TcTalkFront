<template>
  <div class="gomoku">
    <div class="gomoku-bar">
      <span class="gomoku-turn">
        <b :class="turn === PLAYER ? 'is-me' : 'is-ai'">{{ turn === PLAYER ? '你（黑）' : '电脑（白）' }}</b>
        {{ finished ? '对局结束' : '落子中…' }}
      </span>
      <span class="gomoku-ops">
        <select v-model="level" class="gomoku-level" @change="reset">
          <option :value="1">简单</option>
          <option :value="2">普通</option>
          <option :value="3">困难</option>
        </select>
        <button class="gomoku-btn" @click="reset">重开</button>
      </span>
    </div>

    <div class="gomoku-board" :style="boardStyle">
      <div
          v-for="(cell, index) in board"
          :key="index"
          class="gomoku-cell"
          @click="humanMove(index)"
      >
        <span v-if="cell" class="stone" :class="cell === PLAYER ? 'stone--black' : 'stone--white'"></span>
      </div>
    </div>

    <p class="gomoku-tip">
      你执黑先行，五子连珠即胜。当前难度：{{ ['简单', '普通', '困难'][level - 1] }}
    </p>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number; detail?: string }): void;
}>();

const SIZE = 15;
const PLAYER = 1;
const AI = 2;

const board = ref<number[]>(Array(SIZE * SIZE).fill(0));
const turn = ref(PLAYER);
const finished = ref(false);
const level = ref(2);
const moves = ref<string[]>([]);

const boardStyle = computed(() => ({
  gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))`,
}));

const at = (x: number, y: number) => board.value[y * SIZE + x];
const setAt = (x: number, y: number, role: number) => {
  board.value[y * SIZE + x] = role;
};
const inside = (x: number, y: number) => x >= 0 && x < SIZE && y >= 0 && y < SIZE;

/** 四方向连子数 + 活端数 → 分值 */
const patternScore = (count: number, openEnds: number): number => {
  if (count >= 5) return 1000000;
  if (count === 4) return openEnds === 2 ? 100000 : openEnds === 1 ? 12000 : 0;
  if (count === 3) return openEnds === 2 ? 9000 : openEnds === 1 ? 900 : 0;
  if (count === 2) return openEnds === 2 ? 600 : openEnds === 1 ? 90 : 0;
  if (count === 1) return openEnds === 2 ? 20 : openEnds === 1 ? 6 : 0;
  return 0;
};

const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];

const evalPoint = (x: number, y: number, role: number): number => {
  let total = 0;
  for (const [dx, dy] of DIRECTIONS) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [1, -1]) {
      let step = 1;
      while (step < 5) {
        const nx = x + dx * step * sign;
        const ny = y + dy * step * sign;
        if (!inside(nx, ny)) break;
        const value = at(nx, ny);
        if (value === role) {
          count += 1;
          step += 1;
          continue;
        }
        if (value === 0) openEnds += 1;
        break;
      }
    }
    total += patternScore(count, openEnds);
  }
  return total;
};

/** 只在已有棋子周围 2 格内搜索，避免全盘 225 点遍历 */
const candidates = (): number[] => {
  const result: number[] = [];
  const used = new Set<number>();
  board.value.forEach((value, index) => {
    if (!value) return;
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    for (let ox = -2; ox <= 2; ox++) {
      for (let oy = -2; oy <= 2; oy++) {
        const nx = x + ox;
        const ny = y + oy;
        if (!inside(nx, ny)) continue;
        const ni = ny * SIZE + nx;
        if (board.value[ni] || used.has(ni)) continue;
        used.add(ni);
        result.push(ni);
      }
    }
  });
  if (!result.length) {
    const center = Math.floor(SIZE / 2) * SIZE + Math.floor(SIZE / 2);
    result.push(center);
  }
  return result;
};

const aiMove = () => {
  if (finished.value) return;
  const points = candidates();
  const randomness = level.value === 1 ? 0.35 : level.value === 2 ? 0.12 : 0;

  let best = points[0];
  let bestScore = -Infinity;
  for (const index of points) {
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    const attack = evalPoint(x, y, AI);
    const defend = evalPoint(x, y, PLAYER);
    const noise = randomness ? Math.random() * 1200 * randomness : 0;
    const score = attack * 1.15 + defend + noise;
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  }

  setAt(best % SIZE, Math.floor(best / SIZE), AI);
  moves.value.push(`${best % SIZE},${Math.floor(best / SIZE)}`);

  if (checkWin(best % SIZE, Math.floor(best / SIZE), AI)) {
    finish(false, "电脑五子连珠，这局被带走了");
    return;
  }
  turn.value = PLAYER;
};

const checkWin = (x: number, y: number, role: number): boolean => {
  for (const [dx, dy] of DIRECTIONS) {
    let count = 1;
    for (const sign of [1, -1]) {
      let step = 1;
      while (step < 5) {
        const nx = x + dx * step * sign;
        const ny = y + dy * step * sign;
        if (!inside(nx, ny) || at(nx, ny) !== role) break;
        count += 1;
        step += 1;
      }
    }
    if (count >= 5) return true;
  }
  return false;
};

const finish = (win: boolean, desc: string) => {
  finished.value = true;
  emits("result", {
    title: win ? "你赢了" : "电脑赢了",
    desc,
    score: win ? "胜" : "负",
    raw: win ? 100 : 0,
    detail: JSON.stringify({size: SIZE, moves: moves.value, level: level.value}),
  });
};

const humanMove = (index: number) => {
  if (finished.value || turn.value !== PLAYER || board.value[index]) return;
  const x = index % SIZE;
  const y = Math.floor(index / SIZE);
  setAt(x, y, PLAYER);
  moves.value.push(`${x},${y}`);

  if (checkWin(x, y, PLAYER)) {
    finish(true, "五子连珠，漂亮");
    return;
  }
  turn.value = AI;
  setTimeout(aiMove, 260);
};

const reset = () => {
  board.value = Array(SIZE * SIZE).fill(0);
  turn.value = PLAYER;
  finished.value = false;
  moves.value = [];
};

reset();
</script>

<style scoped lang="scss">
.gomoku {
  padding: 0.6rem 0.7rem 1rem;

  &-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
  }

  &-turn {
    font-size: 0.7rem;
    color: #6b7280;

    .is-me {
      color: #1f2937;
    }

    .is-ai {
      color: #ef4444;
    }
  }

  &-ops {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &-level {
    font-size: 0.66rem;
    color: #1f6fd0;
    border: none;
    background: #eef4ff;
    border-radius: 0.5rem;
    padding: 0.14rem 0.3rem;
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
    gap: 1px;
    padding: 1px;
    background: #d8b98c;
    border-radius: 0.4rem;
    overflow: hidden;
  }

  &-cell {
    aspect-ratio: 1;
    background: #f3dfbc;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  &-tip {
    margin-top: 0.6rem;
    font-size: 0.6rem;
    color: #9aa3b2;
    text-align: center;
  }

  .stone {
    width: 82%;
    height: 82%;
    border-radius: 50%;
    display: block;
    box-shadow: 0 0.05rem 0.15rem rgba(0, 0, 0, 0.3);

    &--black {
      background: radial-gradient(circle at 35% 30%, #6b7280, #111827);
    }

    &--white {
      background: radial-gradient(circle at 35% 30%, #ffffff, #cbd5e1);
    }
  }
}
</style>