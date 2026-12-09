<template>
  <div class="game-center">
    <HeaderTop go-back="true" head-title="游戏中心"/>

    <div class="game-center__body">
      <!-- 代理广告位：顶部横幅 -->
      <AdSlot slot-code="game_center_banner" layout="banner" :limit="1"/>

      <div class="section-head">
        <span class="section-head__title">小游戏</span>
        <span class="section-head__sub">共 {{ games.length }} 款，成绩自动上榜</span>
      </div>

      <div class="game-grid">
        <div
            v-for="item in games"
            :key="item.gameCode"
            class="game-card"
            :style="{ background: item.bg }"
            @click="openGame(item)"
        >
          <div class="game-card__emoji">{{ item.emoji }}</div>
          <div class="game-card__name">{{ item.gameName }}</div>
          <div class="game-card__desc">{{ item.desc }}</div>
          <div class="game-card__tag">{{ item.tag }}</div>
        </div>
      </div>

      <!-- 底部代理广告位 -->
      <div class="section-head">
        <span class="section-head__title">渠道推荐</span>
        <span class="section-head__sub">合作代理方投放内容</span>
      </div>
      <AdSlot slot-code="game_center_reward" layout="card" :limit="1"/>
    </div>

    <!-- 游戏弹层 -->
    <van-popup v-model:show="visible" position="bottom" round :style="{ height: '92vh' }">
      <div class="game-pop" v-if="activeGame">
        <div class="game-pop__head">
          <span class="game-pop__title">{{ activeGame.gameName }}</span>
          <span class="game-pop__ops">
            <span class="game-pop__rank" @click="showRank = !showRank">
              <van-icon name="bar-chart-o" size="14"/> 排行
            </span>
            <van-icon name="cross" size="18" @click="visible = false"/>
          </span>
        </div>

        <div class="game-pop__stage">
          <component :is="activeGame.component" :key="playKey" @result="onResult"/>

          <!-- 排行榜 / 我的战绩 -->
          <div v-if="showRank" class="rank-panel">
            <div class="rank-panel__head">
              <span>排行榜 · {{ activeGame.gameName }}</span>
              <van-icon name="cross" size="16" @click="showRank = false"/>
            </div>
            <div v-if="loadingRank" class="rank-panel__empty">加载中…</div>
            <template v-else>
              <div v-if="rankList.length" class="rank-list">
                <div v-for="(item, index) in rankList" :key="item.memberId" class="rank-item">
                  <span class="rank-item__no" :class="{ 'is-top': index < 3 }">{{ index + 1 }}</span>
                  <span class="rank-item__user">听友 {{ item.memberId }}</span>
                  <span class="rank-item__score">{{ item.score }}</span>
                </div>
              </div>
              <div v-else class="rank-panel__empty">还没有人上榜，做第一个</div>

              <div class="rank-panel__sub">我的最近战绩</div>
              <div v-if="myRecords.length" class="my-list">
                <div v-for="item in myRecords" :key="item.id" class="my-item">
                  <span>{{ resultText(item.result) }}</span>
                  <span>{{ item.score }} 分</span>
                  <span class="my-item__time">{{ (item.createTime || '').slice(5, 16) }}</span>
                </div>
              </div>
              <div v-else class="rank-panel__empty">还没有战绩记录</div>
            </template>
          </div>

          <!-- 结算浮层：游戏结束后展示，同时露出代理广告 -->
          <div v-if="result" class="game-result">
            <div class="game-result__card">
              <div class="game-result__title">{{ result.title }}</div>
              <div class="game-result__score">{{ result.score }}</div>
              <p class="game-result__desc">{{ result.desc }}</p>
              <p v-if="submitTip" class="game-result__tip">{{ submitTip }}</p>
              <div class="game-result__actions">
                <button class="game-result__btn game-result__btn--ghost" @click="visible = false">返回</button>
                <button class="game-result__btn" @click="replay">再来一局</button>
              </div>
              <div class="game-result__ad">
                <AdSlot slot-code="game_center_reward" layout="card" :limit="1"/>
              </div>
            </div>
          </div>
        </div>
      </div>
    </van-popup>

    <div class="game-center__footer">
      对局成绩由 talk-game 服务记录，代理广告位由运营后台统一配置
    </div>
  </div>
</template>

<script setup lang="ts">
import {defineAsyncComponent, markRaw, onMounted, ref, watch} from "vue";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import AdSlot from "@/components/ad/AdSlot.vue";
import {
  fetchGameList,
  fetchMyRecords,
  fetchRank,
  submitGameRecord,
  type GameRecordItem,
  type RankItem,
} from "@/api/game/game_api.ts";

interface GameDef {
  gameCode: string;
  gameName: string;
  desc: string;
  tag: string;
  emoji: string;
  bg: string;
  component: any;
}

/** 端上注册的游戏实现，与后端 game_info 里的 game_code 一一对应 */
const REGISTRY: Record<string, Omit<GameDef, "gameCode" | "gameName">> = {
  gomoku: {
    desc: "15 路棋盘，三档难度电脑对手",
    tag: "棋类",
    emoji: "⚫",
    bg: "linear-gradient(135deg,#f3f4f6,#e2e8f0)",
    component: markRaw(defineAsyncComponent(() => import("./games/GomokuGame.vue"))),
  },
  chess: {
    desc: "完整走子规则，电脑会吃子会护将",
    tag: "棋类",
    emoji: "🀄",
    bg: "linear-gradient(135deg,#fff1e6,#ffe0c7)",
    component: markRaw(defineAsyncComponent(() => import("./games/ChessGame.vue"))),
  },
  mole: {
    desc: "30 秒手速挑战",
    tag: "手速",
    emoji: "🐹",
    bg: "linear-gradient(135deg,#eafaf1,#d3f5e2)",
    component: markRaw(defineAsyncComponent(() => import("./games/MoleGame.vue"))),
  },
  game2048: {
    desc: "滑动合成，目标 2048",
    tag: "益智",
    emoji: "🔢",
    bg: "linear-gradient(135deg,#fef9c3,#fde68a)",
    component: markRaw(defineAsyncComponent(() => import("./games/Game2048.vue"))),
  },
  memory: {
    desc: "配对 8 组音效卡",
    tag: "益智",
    emoji: "🃏",
    bg: "linear-gradient(135deg,#e8f0ff,#d6e4ff)",
    component: markRaw(defineAsyncComponent(() => import("./games/MemoryGame.vue"))),
  },
  wheel: {
    desc: "8 个奖区，积分与会员福利",
    tag: "福利",
    emoji: "🎡",
    bg: "linear-gradient(135deg,#fff7d6,#ffeab3)",
    component: markRaw(defineAsyncComponent(() => import("./games/WheelGame.vue"))),
  },
  rps: {
    desc: "三局两胜对战电脑",
    tag: "休闲",
    emoji: "✊",
    bg: "linear-gradient(135deg,#f4ecff,#e7dbff)",
    component: markRaw(defineAsyncComponent(() => import("./games/RpsGame.vue"))),
  },
};

const games = ref<GameDef[]>([]);
const activeGame = ref<GameDef | null>(null);
const visible = ref(false);
const showRank = ref(false);
const playKey = ref(0);
const result = ref<{ title: string; desc: string; score: string; raw: number; detail?: string } | null>(null);
const submitTip = ref("");
const startAt = ref(0);

const rankList = ref<RankItem[]>([]);
const myRecords = ref<GameRecordItem[]>([]);
const loadingRank = ref(false);

const buildLocalGames = (): GameDef[] =>
    Object.entries(REGISTRY).map(([gameCode, item], index) => ({
      gameCode,
      gameName: {
        gomoku: "五子棋",
        chess: "中国象棋",
        mole: "打地鼠",
        game2048: "2048",
        memory: "记忆翻牌",
        wheel: "幸运大转盘",
        rps: "猜拳对战",
      }[gameCode] ?? gameCode,
      ...item,
      sort: index,
    })) as GameDef[];

const loadGames = async () => {
  const local = buildLocalGames();
  const remote = await fetchGameList();
  if (!remote.length) {
    // 服务未启动时仍可用端上注册的游戏
    games.value = local;
    return;
  }
  games.value = remote
      .filter((item) => REGISTRY[item.gameCode])
      .map((item) => ({
        gameCode: item.gameCode,
        gameName: item.gameName,
        desc: item.description || REGISTRY[item.gameCode].desc,
        tag: item.category || REGISTRY[item.gameCode].tag,
        emoji: REGISTRY[item.gameCode].emoji,
        bg: REGISTRY[item.gameCode].bg,
        component: REGISTRY[item.gameCode].component,
      }));
  if (!games.value.length) games.value = local;
};

const openGame = (game: GameDef) => {
  activeGame.value = game;
  result.value = null;
  submitTip.value = "";
  showRank.value = false;
  playKey.value += 1;
  startAt.value = Date.now();
  visible.value = true;
};

const resultText = (value?: string) => {
  if (value === "win") return "胜";
  if (value === "lose") return "负";
  if (value === "draw") return "平";
  return "完成";
};

const onResult = async (payload: { title: string; desc: string; score: string; raw: number; detail?: string }) => {
  result.value = payload;
  if (!activeGame.value) return;

  const duration = Math.max(1, Math.round((Date.now() - startAt.value) / 1000));
  const saved = await submitGameRecord({
    gameCode: activeGame.value.gameCode,
    result: payload.raw > 0 ? "win" : "finish",
    score: payload.raw,
    duration,
    detail: payload.detail,
  });

  submitTip.value = saved
      ? `今日第 ${saved.todayCount} 局，历史最佳 ${saved.bestScore}${saved.newBest ? "（新纪录）" : ""}`
      : "成绩未上报：游戏服务未启动";
};

const loadRank = async () => {
  if (!activeGame.value) return;
  loadingRank.value = true;
  const [rank, mine] = await Promise.all([
    fetchRank(activeGame.value.gameCode, 10),
    fetchMyRecords(activeGame.value.gameCode, 5),
  ]);
  rankList.value = rank;
  myRecords.value = mine;
  loadingRank.value = false;
};

const replay = () => {
  result.value = null;
  submitTip.value = "";
  startAt.value = Date.now();
  playKey.value += 1;
};

onMounted(loadGames);

// 打开排行面板时拉数据
watch(showRank, (value) => {
  if (value) loadRank();
});
</script>

<style scoped lang="scss">
.game-center {
  min-height: 100vh;
  background: #f5f6f8;
  padding-bottom: 1.2rem;

  &__body {
    padding: 0.6rem 0.5rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  &__footer {
    margin: 0.8rem 0.5rem 0;
    font-size: 0.6rem;
    line-height: 1.6;
    color: #9aa3b2;
    text-align: center;
  }

  .section-head {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    padding: 0.2rem 0.2rem 0;

    &__title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #1f2937;
    }

    &__sub {
      font-size: 0.6rem;
      color: #9aa3b2;
    }
  }

  .game-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .game-card {
    position: relative;
    padding: 0.7rem 0.7rem 0.8rem;
    border-radius: 0.8rem;
    cursor: pointer;
    overflow: hidden;
    box-shadow: 0 0.1rem 0.35rem rgba(17, 24, 39, 0.06);
    transition: transform 0.15s ease;

    &:active {
      transform: scale(0.98);
    }

    &__emoji {
      font-size: 1.5rem;
      line-height: 1;
    }

    &__name {
      margin-top: 0.35rem;
      font-size: 0.82rem;
      font-weight: 700;
      color: #1f2937;
    }

    &__desc {
      margin-top: 0.15rem;
      font-size: 0.6rem;
      color: #6b7280;
      line-height: 1.4;
    }

    &__tag {
      position: absolute;
      right: 0.5rem;
      top: 0.5rem;
      padding: 0.02rem 0.3rem;
      font-size: 0.55rem;
      color: #ffffff;
      background: rgba(31, 41, 55, 0.35);
      border-radius: 0.5rem;
      backdrop-filter: blur(2px);
    }
  }
}

.game-pop {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.7rem 0.9rem;
    border-bottom: 1px solid #f0f1f4;
  }

  &__title {
    font-size: 0.85rem;
    font-weight: 700;
    color: #1f2937;
  }

  &__ops {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  &__rank {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    font-size: 0.66rem;
    color: #1f6fd0;
    cursor: pointer;
  }

  &__stage {
    position: relative;
    flex: 1;
    overflow-y: auto;
  }
}

.rank-panel {
  position: absolute;
  inset: 0;
  background: #fff;
  padding: 0.8rem 0.9rem;
  overflow-y: auto;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.8rem;
    font-weight: 700;
    color: #1f2937;
    margin-bottom: 0.6rem;
  }

  &__empty {
    padding: 0.6rem 0;
    font-size: 0.66rem;
    color: #9aa3b2;
    text-align: center;
  }

  &__sub {
    margin: 0.9rem 0 0.4rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: #374151;
  }
}

.rank-item,
.my-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.32rem 0;
  border-bottom: 1px dashed #f1f2f5;
  font-size: 0.68rem;
  color: #4b5563;
}

.rank-item {
  &__no {
    width: 1.1rem;
    text-align: center;
    font-weight: 700;
    color: #9aa3b2;

    &.is-top {
      color: #f59e0b;
    }
  }

  &__user {
    flex: 1;
  }

  &__score {
    font-weight: 700;
    color: #1f6fd0;
  }
}

.my-item {
  &__time {
    margin-left: auto;
    font-size: 0.6rem;
    color: #9aa3b2;
  }
}

.game-result {
  position: absolute;
  inset: 0;
  background: rgba(17, 24, 39, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;

  &__card {
    width: 100%;
    max-width: 17rem;
    background: #fff;
    border-radius: 0.9rem;
    padding: 1rem 0.9rem 0.9rem;
    text-align: center;
  }

  &__title {
    font-size: 0.92rem;
    font-weight: 700;
    color: #1f2937;
  }

  &__score {
    margin-top: 0.3rem;
    font-size: 1.25rem;
    font-weight: 800;
    color: #ff5a3c;
  }

  &__desc {
    margin: 0.35rem 0 0;
    font-size: 0.68rem;
    color: #6b7280;
    line-height: 1.5;
  }

  &__tip {
    margin: 0.2rem 0 0.6rem;
    font-size: 0.6rem;
    color: #10b981;
  }

  &__actions {
    display: flex;
    gap: 0.5rem;
    margin: 0.6rem 0 0.8rem;
  }

  &__btn {
    flex: 1;
    height: 1.7rem;
    border: none;
    border-radius: 0.85rem;
    background: linear-gradient(135deg, #ff8a4c, #ff5a3c);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 700;
    cursor: pointer;

    &--ghost {
      background: #f3f4f6;
      color: #4b5563;
    }
  }

  &__ad {
    text-align: left;
  }
}
</style>