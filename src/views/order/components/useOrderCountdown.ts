import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import type {OrderDTO} from "@/models/order.ts";

/**
 * 待支付订单倒计时
 * <p>
 * 约定：只有「创建 / 待支付」状态的订单才有倒计时；
 * 倒计时归零后置位 expired，由页面触发一次状态同步，后端会兜底自动关单。
 */
export function useOrderCountdown(order: OrderDTO) {
    const countdownText = ref("");
    const flashing = ref(false);
    const isWarning = ref(false);
    const expired = ref(false);
    const remainingSeconds = ref(0);

    let timer: number | undefined;

    // 是否允许倒计时（核心保护：只对待支付订单生效）
    const canCountdown = computed(() => {
        return [0, 1].includes(order.orderStatus) && !!order.expireTime;
    });

    const clearTimer = () => {
        if (timer) {
            clearInterval(timer);
            timer = undefined;
        }
    };

    const stop = () => {
        clearTimer();
        flashing.value = false;
        isWarning.value = false;
    };

    const format = (totalSeconds: number) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const mm = minutes.toString().padStart(2, "0");
        const ss = seconds.toString().padStart(2, "0");
        return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
    };

    const updateCountdown = () => {
        if (!canCountdown.value) {
            stop();
            countdownText.value = "";
            remainingSeconds.value = 0;
            return;
        }

        const diff = new Date(order.expireTime!).getTime() - Date.now();

        // 已过期：不改 order 对象，只做展示标记
        if (diff <= 0) {
            remainingSeconds.value = 0;
            countdownText.value = "00:00";
            expired.value = true;
            stop();
            return;
        }

        const totalSeconds = Math.floor(diff / 1000);
        remainingSeconds.value = totalSeconds;
        countdownText.value = format(totalSeconds);

        if (totalSeconds <= 60) {
            flashing.value = true;
            isWarning.value = false;
        } else if (totalSeconds <= 300) {
            flashing.value = false;
            isWarning.value = true;
        } else {
            flashing.value = false;
            isWarning.value = false;
        }
    };

    const start = () => {
        stop();
        updateCountdown();
        if (canCountdown.value && remainingSeconds.value > 0) {
            timer = window.setInterval(updateCountdown, 1000);
        }
    };

    // 订单状态刷新（例如超时关单后重新拉取）时重新计算
    watch(
        () => [order.orderStatus, order.expireTime],
        () => start()
    );

    onMounted(start);
    onUnmounted(stop);

    return {
        countdownText,
        flashing,
        isWarning,
        expired,
        remainingSeconds,
    };
}
