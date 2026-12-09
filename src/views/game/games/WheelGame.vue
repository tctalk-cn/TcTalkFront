<template>
  <div class="wheel-game">
    <div class="wheel-wrap">
      <div class="wheel-pointer">▲</div>
      <div class="wheel" :style="wheelStyle">
        <div
            v-for="(item, index) in prizes"
            :key="index"
            class="wheel__label"
            :style="labelStyle(index)"
        >
          {{ item.label }}
        </div>
        <div class="wheel__hub">转</div>
      </div>
    </div>

    <button class="wheel-btn" :disabled="spinning" @click="spin">
      {{ spinning ? '转动中…' : (used ? '再来一次' : '开始抽奖') }}
    </button>
    <p class="wheel-tip">转盘每日 3 次机会，抽中的奖品会记入「我的权益」</p>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";

const emits = defineEmits<{
  (e: "result", payload: { title: string; desc: string; score: string; raw: number }): void;
}>();

/** 8 个奖区，顺序即视觉顺序（从正上方顺时针） */
const prizes = [
  {label: "10 积分", color: "#fff1e6"},
  {label: "谢谢参与", color: "#f3f4f6"},
  {label: "会员 3 天", color: "#e8f0ff"},
  {label: "5 元券", color: "#fff7d6"},
  {label: "耳机 8 折", color: "#eafaf1"},
  {label: "谢谢参与", color: "#f3f4f6"},
  {label: "50 积分", color: "#f4ecff"},
  {label: "有声书券", color: "#e6f7ff"},
];

const spinning = ref(false);
const used = ref(false);
const rotation = ref(0);

const SEGMENT = 360 / prizes.length;

const wheelStyle = computed(() => ({
  transform: `rotate(${rotation.value}deg)`,
  transition: spinning.value ? "transform 4s cubic-bezier(.17,.67,.2,1)" : "none",
  background: `conic-gradient(${prizes
      .map((item, index) => {
        const from = index * SEGMENT;
        const to = (index + 1) * SEGMENT;
        return `${item.color} ${from}deg ${to}deg`;
      })
      .join(",")})`,
}));

const labelStyle = (index: number) => ({
  transform: `rotate(${index * SEGMENT + SEGMENT / 2}deg) translateY(-3.1rem)`,
});

const spin = () => {
  if (spinning.value) return;
  spinning.value = true;
  used.value = true;

  const index = Math.floor(Math.random() * prizes.length);
  // 让中奖扇区停到正上方的指针处
  const target = 360 * 4 + (360 - (index * SEGMENT + SEGMENT / 2));
  rotation.value += target;

  setTimeout(() => {
    spinning.value = false;
    const prize = prizes[index];
    const win = !prize.label.includes("谢谢");
    emits("result", {
      title: win ? "中奖啦" : "差一点点",
      desc: win ? `恭喜抽中「${prize.label}」` : "这次没抽中，再转一次试试",
      score: prize.label,
      raw: win ? 1 : 0,
    });
  }, 4100);
};
</script>

<style scoped lang="scss">
.wheel-game {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1rem 0 1.4rem;

  .wheel-wrap {
    position: relative;
    width: 11rem;
    height: 11rem;
    margin-bottom: 1rem;
  }

  .wheel-pointer {
    position: absolute;
    top: -0.5rem;
    left: 50%;
    transform: translateX(-50%);
    color: #ff5a3c;
    font-size: 1rem;
    z-index: 3;
  }

  .wheel {
    position: relative;
    width: 11rem;
    height: 11rem;
    border-radius: 50%;
    box-shadow: 0 0.2rem 0.8rem rgba(17, 24, 39, 0.16);
    border: 0.2rem solid #fff;

    &__label {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 4rem;
      margin-left: -2rem;
      text-align: center;
      font-size: 0.6rem;
      font-weight: 600;
      color: #7a4a12;
      transform-origin: center center;
      line-height: 1.2;
      pointer-events: none;
    }

    &__hub {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 2.2rem;
      height: 2.2rem;
      margin: -1.1rem 0 0 -1.1rem;
      border-radius: 50%;
      background: linear-gradient(135deg, #ff8a4c, #ff5a3c);
      color: #fff;
      font-size: 0.85rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0.1rem 0.4rem rgba(255, 90, 60, 0.5);
    }
  }

  .wheel-btn {
    width: 8rem;
    height: 1.9rem;
    border: none;
    border-radius: 1rem;
    background: linear-gradient(135deg, #ff8a4c, #ff5a3c);
    color: #fff;
    font-size: 0.78rem;
    font-weight: 700;
    cursor: pointer;

    &:disabled {
      opacity: 0.6;
    }
  }

  .wheel-tip {
    margin-top: 0.6rem;
    font-size: 0.62rem;
    color: #9aa3b2;
  }
}
</style>