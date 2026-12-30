<template>
  <!-- extJson 解析不出字段时退回摘要文本，避免出现一张空卡 -->
  <div v-if="!hasCard" class="refund-card refund-card--plain">{{ content || '退款申请' }}</div>
  <div v-else class="refund-card">
    <div class="refund-card__head">
      <span class="refund-card__title">
        <van-icon name="balance-list-o"/>
        退款申请
      </span>
      <span v-if="card.orderTypeText" class="refund-card__badge">{{ card.orderTypeText }}</span>
    </div>

    <div class="refund-card__body">
      <p class="refund-card__name">{{ card.productName || '订单商品' }}</p>
      <p class="refund-card__amount">
        可退金额
        <span v-if="card.refundableAmount">¥{{ card.refundableAmount }}</span>
        <template v-else>以提交后审核为准</template>
      </p>
      <p class="refund-card__tip">如需退款，请在下方自行提交申请，提交后由平台审核。</p>
    </div>

    <div class="refund-card__actions">
      <van-button
          round
          size="small"
          type="primary"
          color="#ee5b3f"
          :disabled="!card.orderNo"
          @click="onApply"
      >申请退款</van-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { CsRefundCardExt } from '@/models/customer.ts'

const props = withDefaults(defineProps<{
  /** 卡片摘要文本，extJson 解析失败时兜底展示 */
  content?: string
  /** 退款卡片扩展信息 JSON */
  extJson?: string
}>(), {
  content: '',
  extJson: '',
})

const emit = defineEmits<{
  (e: 'apply', ext: CsRefundCardExt): void
}>()

function parseExt(): CsRefundCardExt {
  const raw = (props.extJson || '').trim()
  if (!raw || !raw.startsWith('{')) {
    return {}
  }
  try {
    return JSON.parse(raw) as CsRefundCardExt
  } catch {
    return {}
  }
}

const card = computed<CsRefundCardExt>(() => parseExt())

/** 有订单号才算拿到了可操作的卡片数据 */
const hasCard = computed(() => !!card.value.orderNo)

function onApply() {
  if (!card.value.orderNo) {
    return
  }
  emit('apply', card.value)
}
</script>

<style scoped>
.refund-card {
  width: 100%;
  max-width: 268px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid #f0f0f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

/* 无结构化字段时的纯文本兜底 */
.refund-card--plain {
  font-size: 12px;
  line-height: 1.6;
  color: #595959;
  white-space: pre-wrap;
}

.refund-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid #f5f5f5;
}

.refund-card__title {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #262626;
}

.refund-card__badge {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  color: #d46b08;
  background: #fff7e6;
}

.refund-card__body {
  padding: 10px 0 6px;
}

.refund-card__name {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: #262626;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.refund-card__amount {
  margin: 4px 0 0;
  font-size: 12px;
  color: #8c8c8c;

  span {
    margin-left: 4px;
    font-size: 16px;
    font-weight: 700;
    color: #ee5b3f;
  }
}

.refund-card__tip {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.6;
  color: #8c8c8c;
}

.refund-card__actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 6px;
  border-top: 1px dashed #f0f0f0;

  .van-button {
    min-width: 88px;
  }
}
</style>
