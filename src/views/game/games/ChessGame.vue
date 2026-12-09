<template>
  <div class="chess">
    <div class="chess-bar">
      <span class="chess-turn">
        {{ finished ? '对局结束' : (turn === 'r' ? '轮到你（红）' : '电脑思考中…') }}
      </span>
      <button class="chess-btn" @click="reset">重开</button>
    </div>

    <div class="chess-board" :style="{ gridTemplateColumns: `repeat(9, minmax(0, 1fr))` }">
      <div
          v-for="(piece, index) in board"
          :key="index"
          class="chess-cell"
          :class="{
            'is-selected': selected === index,
            'is-target': targets.includes(index),
            'is-last': lastMove.includes(index),
          }"
          @click="onClick(index)"
      >
        <span
            v-if="piece"
            class="chess-piece"
            :class="piece[0] === 'r' ? 'chess-piece--red' : 'chess-piece--black'"
        >{{ NAME_BY[piece] || piece }}</span>
      </div>
    </div>

    <p class="chess-tip">你执红先行，点棋子选中、再点落点；被将军时必须应将</p>
  </div>
</template>

<script setup lang="ts">
import {ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number; detail?: string }): void;
}>();

const COLS = 9;
const ROWS = 10;
const NAME_BY: Record<string, string> = {
  rK: "帅", rA: "仕", rB: "相", rN: "马", rR: "车", rC: "炮", rP: "兵",
  bK: "将", bA: "士", bB: "象", bN: "马", bR: "车", bC: "炮", bP: "卒",
};
const VALUE: Record<string, number> = {K: 10000, R: 900, C: 450, N: 400, B: 200, A: 200, P: 100};

/** 棋盘：90 格，下标 = y*9+x；棋子用 'rK' / 'bp' 表示（首字母为阵营） */
const board = ref<(string | null)[]>([]);
const turn = ref<"r" | "b">("r");
const selected = ref(-1);
const targets = ref<number[]>([]);
const lastMove = ref<number[]>([]);
const finished = ref(false);

const xy = (index: number) => ({x: index % COLS, y: Math.floor(index / COLS)});
const at = (x: number, y: number): string | null =>
    (x < 0 || x >= COLS || y < 0 || y >= ROWS) ? null : board.value[y * COLS + x];
const sideOf = (piece: string | null) => (piece ? piece[0] : "");
const typeOf = (piece: string | null) => (piece ? piece[1].toUpperCase() : "");

const setup = () => {
  const empty: (string | null)[] = Array(ROWS * COLS).fill(null);
  const back = ["R", "N", "B", "A", "K", "A", "B", "N", "R"];
  back.forEach((type, x) => {
    empty[x] = "b" + type;
    empty[9 * COLS + x] = "r" + type;
  });
  empty[2 * COLS + 1] = "bC";
  empty[2 * COLS + 7] = "bC";
  empty[7 * COLS + 1] = "rC";
  empty[7 * COLS + 7] = "rC";
  [0, 2, 4, 6, 8].forEach((x) => {
    empty[3 * COLS + x] = "bP";
    empty[6 * COLS + x] = "rP";
  });
  board.value = empty;
};

const inPalace = (x: number, y: number, side: string) => {
  if (x < 3 || x > 5) return false;
  return side === "r" ? y >= 7 && y <= 9 : y >= 0 && y <= 2;
};

/** 生成伪合法走法（不校验自陷将军） */
const pseudoMoves = (index: number): number[] => {
  const piece = board.value[index];
  if (!piece) return [];
  const side = sideOf(piece);
  const type = typeOf(piece);
  const {x, y} = xy(index);
  const result: number[] = [];
  const push = (nx: number, ny: number) => {
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;
    const target = at(nx, ny);
    if (target && sideOf(target) === side) return false;
    result.push(ny * COLS + nx);
    return !target;
  };

  if (type === "R" || type === "C") {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let nx = x + dx;
      let ny = y + dy;
      let jumped = false;
      while (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS) {
        const target = at(nx, ny);
        if (type === "R") {
          if (!target) {
            result.push(ny * COLS + nx);
          } else {
            if (sideOf(target) !== side) result.push(ny * COLS + nx);
            break;
          }
        } else {
          if (!jumped) {
            if (!target) {
              result.push(ny * COLS + nx);
            } else {
              jumped = true;
            }
          } else if (target) {
            if (sideOf(target) !== side) result.push(ny * COLS + nx);
            break;
          }
        }
        nx += dx;
        ny += dy;
      }
    }
    return result;
  }

  if (type === "N") {
    const jumps = [
      {dx: 1, dy: 2, lx: 0, ly: 1}, {dx: -1, dy: 2, lx: 0, ly: 1},
      {dx: 1, dy: -2, lx: 0, ly: -1}, {dx: -1, dy: -2, lx: 0, ly: -1},
      {dx: 2, dy: 1, lx: 1, ly: 0}, {dx: 2, dy: -1, lx: 1, ly: 0},
      {dx: -2, dy: 1, lx: -1, ly: 0}, {dx: -2, dy: -1, lx: -1, ly: 0},
    ];
    for (const jump of jumps) {
      if (at(x + jump.lx, y + jump.ly)) continue; // 马腿被别
      push(x + jump.dx, y + jump.dy);
    }
    return result;
  }

  if (type === "B") {
    for (const [dx, dy] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
      if (at(x + dx / 2, y + dy / 2)) continue; // 塞象眼
      const nx = x + dx;
      const ny = y + dy;
      if (side === "r" && ny < 5) continue; // 象不过河
      if (side === "b" && ny > 4) continue;
      push(nx, ny);
    }
    return result;
  }

  if (type === "A") {
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (inPalace(x + dx, y + dy, side)) push(x + dx, y + dy);
    }
    return result;
  }

  if (type === "K") {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (inPalace(x + dx, y + dy, side)) push(x + dx, y + dy);
    }
    return result;
  }

  // 兵/卒
  const forward = side === "r" ? -1 : 1;
  push(x, y + forward);
  const crossed = side === "r" ? y <= 4 : y >= 5;
  if (crossed) {
    push(x - 1, y);
    push(x + 1, y);
  }
  return result;
};

const findKing = (side: string): number => {
  const king = side + "K";
  return board.value.findIndex((piece) => piece === king);
};

/** 双方将帅照面 */
const kingsFacing = (): boolean => {
  const red = findKing("r");
  const black = findKing("b");
  if (red < 0 || black < 0) return false;
  const r = xy(red);
  const b = xy(black);
  if (r.x !== b.x) return false;
  const from = Math.min(r.y, b.y) + 1;
  const to = Math.max(r.y, b.y);
  for (let y = from; y < to; y++) {
    if (at(r.x, y)) return false;
  }
  return true;
};

/** 某方是否被将军（含将帅照面） */
const isChecked = (side: string): boolean => {
  if (kingsFacing()) return true;
  const king = findKing(side);
  if (king < 0) return true;
  const enemy = side === "r" ? "b" : "r";
  for (let index = 0; index < board.value.length; index++) {
    const piece = board.value[index];
    if (!piece || sideOf(piece) !== enemy) continue;
    if (pseudoMoves(index).includes(king)) return true;
  }
  return false;
};

const applyMove = (from: number, to: number): string | null => {
  const captured = board.value[to];
  const piece = board.value[from];
  board.value[to] = piece;
  board.value[from] = null;
  return captured;
};

const undoMove = (from: number, to: number, captured: string | null) => {
  board.value[from] = board.value[to];
  board.value[to] = captured;
};

/** 过滤掉自陷将军的走法 */
const legalMoves = (index: number): number[] => {
  const piece = board.value[index];
  if (!piece) return [];
  const side = sideOf(piece);
  return pseudoMoves(index).filter((to) => {
    const captured = applyMove(index, to);
    const bad = isChecked(side);
    undoMove(index, to, captured);
    return !bad;
  });
};

const allLegalMoves = (side: string): { from: number; to: number }[] => {
  const result: { from: number; to: number }[] = [];
  board.value.forEach((piece, index) => {
    if (!piece || sideOf(piece) !== side) return;
    legalMoves(index).forEach((to) => result.push({from: index, to}));
  });
  return result;
};

const pieceValue = (piece: string | null): number => (piece ? VALUE[typeOf(piece)] ?? 0 : 0);

/** 电脑（黑方）：优先吃子、将军，避免落子后被白吃 */
const aiMove = () => {
  if (finished.value) return;
  const moves = allLegalMoves("b");
  if (!moves.length) {
    finish(true, "电脑无子可走，你赢了");
    return;
  }

  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const captured = applyMove(move.from, move.to);
    let score = pieceValue(captured);
    if (isChecked("r")) score += 60;
    // 落子后被对方直接吃掉的风险
    let risky = 0;
    board.value.forEach((piece, index) => {
      if (!piece || sideOf(piece) !== "r") return;
      if (pseudoMoves(index).includes(move.to)) {
        risky = Math.max(risky, pieceValue(board.value[move.to]) * 0.75);
      }
    });
    score -= risky;
    score += Math.random() * 12;
    undoMove(move.from, move.to, captured);

    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }

  applyMove(best.from, best.to);
  lastMove.value = [best.from, best.to];
  turn.value = "r";

  if (isChecked("r") && !allLegalMoves("r").length) {
    finish(false, "你被将死了");
    return;
  }
  if (!allLegalMoves("r").length) {
    finish(true, "红方无子可走，判你赢");
  }
};

const onClick = (index: number) => {
  if (finished.value || turn.value !== "r") return;
  const piece = board.value[index];

  if (selected.value >= 0 && targets.value.includes(index)) {
    const captured = applyMove(selected.value, index);
    lastMove.value = [selected.value, index];
    selected.value = -1;
    targets.value = [];
    turn.value = "b";

    if (captured && typeOf(captured) === "K") {
      finish(true, "吃掉对方将帅，胜");
      return;
    }
    setTimeout(aiMove, 220);
    return;
  }

  if (piece && sideOf(piece) === "r") {
    selected.value = index;
    targets.value = legalMoves(index);
    return;
  }

  selected.value = -1;
  targets.value = [];
};

const finish = (win: boolean, desc: string) => {
  finished.value = true;
  emits("result", {
    title: win ? "你赢了" : "电脑赢了",
    desc,
    score: win ? "胜" : "负",
    raw: win ? 100 : 0,
  });
};

const reset = () => {
  setup();
  turn.value = "r";
  selected.value = -1;
  targets.value = [];
  lastMove.value = [];
  finished.value = false;
};

reset();
</script>

<style scoped lang="scss">
.chess {
  padding: 0.6rem 0.5rem 1rem;

  &-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
    padding: 0 0.2rem;
  }

  &-turn {
    font-size: 0.7rem;
    color: #6b7280;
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
    background: #c98f4e;
    border: 2px solid #a5703a;
    border-radius: 0.3rem;
    overflow: hidden;
  }

  &-cell {
    position: relative;
    aspect-ratio: 1;
    background: #f6e3c4;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;

    &.is-selected {
      background: #ffe6b0;
      box-shadow: inset 0 0 0 2px #f59e0b;
    }

    &.is-target::after {
      content: "";
      width: 24%;
      height: 24%;
      border-radius: 50%;
      background: rgba(239, 68, 68, 0.55);
    }

    &.is-last {
      background: #eaf3ff;
    }
  }

  &-piece {
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1;
    user-select: none;

    &--red {
      color: #d92b2b;
    }

    &--black {
      color: #1f2937;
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