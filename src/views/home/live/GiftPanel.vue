<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      :style="{background: 'transparent'}"
      @update:show="emit('update:show', $event)"
  >
    <div class="gift-panel">
      <div class="gift-panel__head">
        <div class="gift-panel__balance">
          <span class="gift-panel__diamond">💎</span>
          <span>{{ balance.toLocaleString() }}</span>
        </div>
        <div class="gift-panel__rank">
          <span class="gift-panel__rank-label">贡献榜</span>
          <div v-for="(u, i) in ranks.slice(0, 3)" :key="u.senderId" class="rank-avatar"
               :style="{background: rankColor(i)}" :title="`${u.senderName || '观众'} ${u.score} 钻`">
            {{ (u.senderName || "观").slice(0, 1) }}
            <span class="rank-avatar__no">{{ i + 1 }}</span>
          </div>
          <span v-if="!ranks.length" class="gift-panel__rank-empty">暂无</span>
        </div>
      </div>

      <div class="gift-panel__grid">
        <div
            v-for="g in gifts"
            :key="g.code"
            class="gift-item"
            :class="{active: g.code === selected?.code}"
            @click="selected = g"
        >
          <div class="gift-item__icon" :style="{background: g.color}">{{ g.emoji }}</div>
          <div class="gift-item__name">{{ g.name }}</div>
          <div class="gift-item__price">{{ g.price }} 钻</div>
        </div>
      </div>

      <div class="gift-panel__combo">
        <span
            v-for="c in GIFT_COUNTS"
            :key="c"
            class="combo-item"
            :class="{active: c === count}"
            @click="count = c"
        >{{ c === 99 ? '99 连' : `×${c}` }}</span>
      </div>

      <div class="gift-panel__foot">
        <div class="gift-panel__total">
          <span>合计</span>
          <strong>{{ total.toLocaleString() }}</strong>
          <span>钻</span>
        </div>
        <button
            class="gift-panel__send"
            :class="{disabled: !enough}"
            @click="send"
        >
          {{ selected ? (enough ? `送出${selected.name}` : '钻石不足') : '加载中…' }}
        </button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {GIFT_COUNTS} from "./live_room_data";
import type {LiveGift, LiveGiftRank} from "@/models/live";

const props = defineProps<{
    show: boolean;
    balance: number;
    gifts: LiveGift[];
    ranks: LiveGiftRank[];
}>();

const emit = defineEmits<{
    (e: 'update:show', value: boolean): void;
    (e: 'send', payload: { gift: LiveGift; count: number }): void;
}>();

const selected = ref<LiveGift | null>(props.gifts[0] || null);
const count = ref(1);

const total = computed(() => (selected.value ? selected.value.price * count.value : 0));
const enough = computed(() => total.value <= props.balance);
const rankColor = (i: number) => ["#ff8a5c", "#8f7dff", "#4ecdc4"][i % 3];

watch(() => props.gifts, (list) => {
    if (!selected.value || !list.some((g) => g.code === selected.value?.code)) {
        selected.value = list[0] || null;
    }
}, {deep: false});

function send() {
    if (!selected.value || !enough.value) {
        return;
    }
    emit('send', {gift: selected.value, count: count.value});
}
</script>

<style lang="scss" scoped>
.gift-panel {
  padding: 0.7rem 0.75rem calc(0.9rem + env(safe-area-inset-bottom));
  border-radius: 1rem 1rem 0 0;
  background: linear-gradient(180deg, #2a2038 0%, #17111f 100%);
  color: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0.15rem 0.6rem;
  }

  &__balance {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  &__diamond {
    font-size: 0.85rem;
    filter: drop-shadow(0 0 0.2rem rgba(120, 200, 255, 0.7));
  }

  &__rank {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  &__rank-label {
    margin-right: 0.1rem;
    color: rgba(255, 255, 255, 0.55);
    font-size: 0.62rem;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
    max-height: 42vh;
    overflow-y: auto;
    padding: 0.1rem;
  }

  &__combo {
    display: flex;
    justify-content: flex-end;
    gap: 0.35rem;
    padding: 0.55rem 0.1rem 0.3rem;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding-top: 0.35rem;
  }

  &__total {
    flex: 1;
    display: flex;
    align-items: baseline;
    gap: 0.2rem;
    color: rgba(255, 255, 255, 0.6);
    font-size: 0.66rem;

    strong {
      color: #ffd75e;
      font-size: 0.95rem;
      font-weight: 800;
    }
  }

  &__send {
    min-width: 6.4rem;
    padding: 0.46rem 1.1rem;
    border: none;
    border-radius: 1.2rem;
    background: linear-gradient(135deg, #ff7a5c 0%, #f2427e 55%, #b3188f 100%);
    box-shadow: 0 0.3rem 0.8rem rgba(242, 66, 126, 0.4);
    color: #fff;
    font-size: 0.78rem;
    font-weight: 700;

    &.disabled {
      background: #3a3346;
      box-shadow: none;
      color: rgba(255, 255, 255, 0.45);
    }

    &:active {
      transform: scale(0.97);
    }
  }
}

.rank-avatar {
  position: relative;
  width: 1.35rem;
  height: 1.35rem;
  margin-left: -0.3rem;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 50%;
  color: #fff;
  font-size: 0.6rem;
  font-weight: 700;
  line-height: 1.35rem;
  text-align: center;

  &:first-of-type {
    margin-left: 0;
  }

  &__no {
    position: absolute;
    right: -0.15rem;
    bottom: -0.18rem;
    width: 0.72rem;
    height: 0.72rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #ffd75e, #f09a00);
    color: #4a2a00;
    font-size: 0.5rem;
    line-height: 0.72rem;
    text-align: center;
  }
}

.gift-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.45rem 0.1rem 0.35rem;
  border: 1px solid transparent;
  border-radius: 0.6rem;
  background: rgba(255, 255, 255, 0.04);
  transition: all 0.16s ease;

  &__icon {
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.7rem;
    font-size: 1.24rem;
    line-height: 2.4rem;
    text-align: center;
    box-shadow: inset 0 -0.1rem 0.3rem rgba(0, 0, 0, 0.18);
  }

  &__name {
    color: rgba(255, 255, 255, 0.88);
    font-size: 0.66rem;
    white-space: nowrap;
  }

  &__price {
    color: rgba(255, 255, 255, 0.42);
    font-size: 0.6rem;
  }

  &.active {
    border-color: #ff5b9c;
    background: rgba(255, 91, 156, 0.14);
    box-shadow: 0 0 0.5rem rgba(255, 91, 156, 0.35);

    .gift-item__price {
      color: #ffd75e;
    }
  }
}

.combo-item {
  padding: 0.16rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 1rem;
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.62rem;

  &.active {
    border-color: #ff5b9c;
    background: rgba(255, 91, 156, 0.16);
    color: #fff;
    font-weight: 600;
  }
}
</style>