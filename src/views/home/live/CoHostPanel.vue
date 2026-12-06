<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      :style="{background: 'transparent'}"
      @update:show="emit('update:show', $event)"
  >
    <div class="cohost-panel">
      <div class="cohost-panel__head">
        <div>
          <div class="cohost-panel__title">连麦</div>
          <div class="cohost-panel__sub">与主播实时语音互动，最多 6 位</div>
        </div>
        <van-icon name="cross" class="cohost-panel__close" @click="emit('update:show', false)"/>
      </div>

      <div class="cohost-panel__host">
        <div class="host-seat__ava" :style="{background: hostColor}">{{ hostInitial }}</div>
        <div class="host-seat__meta">
          <div class="host-seat__name">
            {{ hostName }}
            <span class="host-seat__tag">主播</span>
          </div>
          <div class="host-seat__sub">
            <span class="host-seat__dot"/>
            正在连麦 · {{ seats.filter(s => s.name).length + 1 }} 人在麦上
          </div>
        </div>
      </div>

      <div class="cohost-panel__grid">
        <div v-for="(seat, i) in displaySeats" :key="seat.id" class="seat"
             :class="{'is-empty': !seat.name, 'is-speaking': seat.speaking, 'is-self': seat.isSelf}">
          <div v-if="seat.name" class="seat__avatar" :style="{background: seat.color || '#5b4b7a'}">
            {{ seat.initial }}
          </div>
          <div v-else class="seat__avatar seat__avatar--empty">
            <van-icon name="plus" size="14"/>
          </div>
          <div class="seat__name">{{ seat.name || `麦位 ${i + 1}` }}</div>
          <div v-if="seat.isSelf" class="seat__tag seat__tag--self">我</div>
        </div>
      </div>

      <div class="cohost-panel__foot">
        <template v-if="onMic">
          <button class="cohost-ctrl" :class="{off: muted}" @click="emit('toggle-mute')">
            <van-icon :name="muted ? 'volume-o' : 'volume'"/>
            <span>{{ muted ? '取消静音' : '静音' }}</span>
          </button>
          <button class="cohost-ctrl" :class="{off: !cameraOn}" @click="emit('toggle-camera')">
            <van-icon :name="cameraOn ? 'photograph' : 'closed-eye'"/>
            <span>{{ cameraOn ? '关摄像头' : '开摄像头' }}</span>
          </button>
          <button class="cohost-ctrl cohost-ctrl--danger" @click="emit('hangup')">
            <van-icon name="phone-o"/>
            <span>挂断</span>
          </button>
        </template>
        <template v-else-if="applying">
          <div class="cohost-queue">
            <span class="cohost-queue__dot"/>
            排队中，前面还有 {{ Math.max(queueIndex, 0) }} 位
          </div>
          <button class="cohost-apply cohost-apply--ghost" @click="emit('cancel')">取消申请</button>
        </template>
        <template v-else>
          <div class="cohost-tip">连麦需主播同意，请保持环境安静</div>
          <button class="cohost-apply" @click="emit('apply')">申请连麦</button>
        </template>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed} from "vue";
import type {CoHostSeat} from "./live_room_data";

const props = defineProps<{
    show: boolean;
    seats: CoHostSeat[];
    applying: boolean;
    queueIndex: number;
    onMic: boolean;
    muted: boolean;
    cameraOn: boolean;
    hostName: string;
    hostInitial: string;
    hostColor: string;
    selfName?: string;
}>();

const emit = defineEmits<{
    (e: 'update:show', value: boolean): void;
    (e: 'apply'): void;
    (e: 'cancel'): void;
    (e: 'hangup'): void;
    (e: 'toggle-mute'): void;
    (e: 'toggle-camera'): void;
}>();

/** 6 个空位；自己上麦时占用第一个空位 */
const displaySeats = computed(() => {
    const used = props.seats.filter((s) => s.name);
    const list: Array<CoHostSeat & { isSelf?: boolean }> = used.map((s) => ({...s}));
    if (props.onMic && !used.some((s) => s.isSelf)) {
        list.push({
            id: 99,
            name: props.selfName || "我",
            initial: (props.selfName || "我").slice(0, 1),
            color: "linear-gradient(135deg,#ff9a6b,#f2427e)",
            speaking: !props.muted,
            isSelf: true,
        });
    }
    while (list.length < 6) {
        list.push({id: 100 + list.length});
    }
    return list;
});
</script>

<style lang="scss" scoped>
.cohost-panel {
  padding: 0.75rem 0.8rem calc(0.9rem + env(safe-area-inset-bottom));
  border-radius: 1rem 1rem 0 0;
  background: linear-gradient(180deg, #2a2038 0%, #17111f 100%);
  color: #fff;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
  }

  &__title {
    font-size: 0.92rem;
    font-weight: 700;
  }

  &__sub {
    margin-top: 0.1rem;
    color: rgba(255, 255, 255, 0.45);
    font-size: 0.62rem;
  }

  &__close {
    padding: 0.2rem;
    color: rgba(255, 255, 255, 0.5);
    font-size: 0.9rem;
  }

  &__host {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    margin-top: 0.6rem;
    padding: 0.5rem 0.6rem;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 0.7rem;
    background: rgba(255, 255, 255, 0.04);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
    margin-top: 0.6rem;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }
}

.host-seat {
  &__ava {
    width: 2.1rem;
    height: 2.1rem;
    border-radius: 50%;
    color: #fff;
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 2.1rem;
    text-align: center;
    box-shadow: 0 0 0 0.08rem rgba(255, 255, 255, 0.18);
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    overflow: hidden;
    color: #fff;
    font-size: 0.76rem;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__tag {
    flex: 0 0 auto;
    padding: 0.02rem 0.22rem;
    border-radius: 0.25rem;
    background: linear-gradient(135deg, #ff7a5c, #f2429e);
    font-size: 0.46rem;
    font-weight: 600;
  }

  &__sub {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    margin-top: 0.16rem;
    color: rgba(255, 255, 255, 0.5);
    font-size: 0.6rem;
  }

  &__dot {
    width: 0.3rem;
    height: 0.3rem;
    border-radius: 50%;
    background: #4be3b0;
    box-shadow: 0 0 0.3rem #4be3b0;
    animation: blink 1.4s ease-in-out infinite;
  }
}

.seat {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.45rem 0.2rem 0.4rem;
  border-radius: 0.6rem;
  background: rgba(255, 255, 255, 0.05);

  &__avatar {
    position: relative;
    width: 1.8rem;
    height: 1.8rem;
    border-radius: 50%;
    color: #fff;
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.8rem;
    text-align: center;

    &--empty {
      border: 1px dashed rgba(255, 255, 255, 0.25);
      background: transparent;
      color: rgba(255, 255, 255, 0.35);
      line-height: 1.62rem;
    }
  }

  &__name {
    max-width: 4.2rem;
    overflow: hidden;
    color: rgba(255, 255, 255, 0.8);
    font-size: 0.62rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__tag {
    position: absolute;
    top: 0.25rem;
    right: 0.3rem;
    padding: 0 0.18rem;
    border-radius: 0.25rem;
    background: linear-gradient(135deg, #ffd75e, #f09a00);
    color: #4a2a00;
    font-size: 0.46rem;
    font-weight: 700;
    line-height: 1.1;

    &--self {
      background: linear-gradient(135deg, #ffd75e, #f09a00);
      color: #4a2a00;
    }
  }

  &.is-empty {
    background: rgba(255, 255, 255, 0.02);
  }

  &.is-speaking .seat__avatar {
    box-shadow: 0 0 0 0.1rem rgba(75, 227, 176, 0.75), 0 0 0.6rem rgba(75, 227, 176, 0.45);
  }
}

.cohost-tip {
  flex: 1;
  color: rgba(255, 255, 255, 0.42);
  font-size: 0.6rem;
}

@keyframes blink {
  0%, 100% {
    opacity: 0.3;
  }
  50% {
    opacity: 1;
  }
}

.cohost-apply {
  padding: 0.46rem 1.2rem;
  border: none;
  border-radius: 1.2rem;
  background: linear-gradient(135deg, #8f6bff 0%, #d63aa0 100%);
  box-shadow: 0 0.3rem 0.8rem rgba(160, 60, 190, 0.35);
  color: #fff;
  font-size: 0.76rem;
  font-weight: 700;

  &--ghost {
    background: transparent;
    border: 1px solid rgba(255, 255, 255, 0.2);
    box-shadow: none;
    color: rgba(255, 255, 255, 0.7);
  }
}

.cohost-queue {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.66rem;

  &__dot {
    width: 0.32rem;
    height: 0.32rem;
    border-radius: 50%;
    background: #ffd75e;
    box-shadow: 0 0 0.3rem #ffd75e;
    animation: blink 1s ease-in-out infinite;
  }
}

@keyframes blink {
  0%, 100% {
    opacity: 0.3;
  }
  50% {
    opacity: 1;
  }
}

.cohost-ctrl {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.4rem 0;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.6rem;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.6rem;

  &.off {
    color: rgba(255, 255, 255, 0.4);
  }

  &--danger {
    border-color: rgba(255, 90, 120, 0.4);
    background: rgba(255, 60, 100, 0.16);
    color: #ff8fa8;
  }
}
</style>