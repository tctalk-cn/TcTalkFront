<template>
  <div class="auto-renew-card">
    <div class="head">
      <van-icon name="warning-o" class="head-icon"/>
      <span class="head-title">关于自动续费</span>
    </div>

    <p class="desc">
      为不中断会员服务，系统会在会员到期前自动扣费。已支付周期不受影响，可随时取消。
    </p>

    <ul class="info-list">
      <li>扣费金额：¥{{ renewPrice }} / 期</li>
      <!-- 扣费时间与实际任务一致：next_renew_time = 到期时刻，任务每 10 分钟扫一次，到点即扣 -->
      <li>扣费时间：会员到期当日自动扣费，扣费前 3 天发送站内信提醒</li>
      <!-- 文案必须与真实能力一致：当前只做余额代扣，写"微信/支付宝免密代扣"等于虚假承诺 -->
      <li>扣费方式：账户余额（余额不足不扣费、不产生欠费）</li>
      <li>取消方法：我的 → 我的订阅 → 关闭对应订阅的自动续费</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { defineProps } from "vue";

const props = defineProps<{
  renewPrice: string | number;
}>();
</script>

<style scoped lang="scss">
.auto-renew-card {
  margin-bottom: 12px;
  padding: 14px;
  background: #fffbf2;
  border: 1px solid #fbe7c2;
  border-radius: 16px;

  .head {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;

    .head-icon {
      font-size: 15px;
      color: $warning;
    }

    .head-title {
      font-size: 13.5px;
      font-weight: 600;
      color: #8a5a00;
    }
  }

  .desc {
    margin: 0 0 10px;
    font-size: 12.5px;
    line-height: 1.6;
    color: $ink-600;
  }

  .info-list {
    margin: 0;
    padding-left: 16px;
    list-style: disc;
    font-size: 12.5px;
    line-height: 1.7;
    color: $ink-600;

    li {
      margin-bottom: 2px;
    }
  }
}
</style>
