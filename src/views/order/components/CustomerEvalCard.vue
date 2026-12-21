<template>
  <!-- 会话结束时系统下发的评价卡：extJson.evalCard=true 才走卡片，否则退回普通文本 -->
  <div class="eval-card">
    <div class="eval-card__head">
      <span class="eval-card__title">
        <van-icon name="comment-o"/>
        服务评价
      </span>
      <span class="eval-card__badge" :class="{ 'is-done': evaluated }">
        {{ evaluated ? '已评价' : '待评价' }}
      </span>
    </div>

    <p class="eval-card__text">{{ content || '本次服务还满意吗？点这里给个评价吧～' }}</p>

    <!-- 已评价：直接回显星级，避免会员点进去才发现评过了 -->
    <div v-if="evaluated" class="eval-card__stars">
      <van-rate :model-value="score" readonly :size="14" color="#ff8b5c"/>
      <span class="eval-card__score">{{ score }} 星</span>
    </div>

    <div class="eval-card__actions">
      <span
          v-if="!evaluated"
          class="eval-card__action"
          :class="{ 'is-disabled': !sessionId }"
          @click="goEval"
      >去评价</span>
      <span v-else class="eval-card__action is-disabled">已完成评价</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGetSessionEval } from '@/api/customer/customer_api.ts'

const props = withDefaults(defineProps<{
  /** 所属会话ID：评价的唯一凭据，同时用于回查是否已评过 */
  sessionId?: string
  /** 系统消息正文，作为卡片主文案 */
  content?: string
  /** 系统消息扩展信息 JSON，仅用于识别卡片类型与标签提示 */
  extJson?: string
}>(), {
  sessionId: '',
  content: '',
  extJson: '',
})

const router = useRouter()
const evaluated = ref(false)
const score = ref(0)

/**
 * 回查评价状态：会话结束后会员可能已从别的入口评过，
 * 这里只做只读回显，失败（未登录/网络）就按「待评价」展示，不打断聊天
 */
async function loadEvalState() {
  if (!props.sessionId) {
    return
  }
  try {
    const { data } = await useGetSessionEval(props.sessionId)
    if (data) {
      evaluated.value = true
      score.value = Number(data.score) || 0
    }
  } catch (e) {
    evaluated.value = false
  }
}

function goEval() {
  if (!props.sessionId || evaluated.value) {
    return
  }
  router.push(`/serviceEval?sessionId=${encodeURIComponent(props.sessionId)}`)
}

onMounted(() => loadEvalState())
</script>

<style scoped>
.eval-card {
  width: 100%;
  max-width: 268px;
  padding: 10px 12px;
  border-radius: 10px;
  background: linear-gradient(160deg, #fffdfc 0%, #fff6f3 100%);
  border: 1px solid #ffd9cc;
  box-shadow: 0 2px 8px rgba(238, 91, 63, 0.08);
}

.eval-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid #ffe7de;
}

.eval-card__title {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #262626;
}

.eval-card__badge {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  color: #d9432c;
  background: #ffede8;
}

.eval-card__badge.is-done {
  color: #389e0d;
  background: #f6ffed;
}

.eval-card__text {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #595959;
}

.eval-card__stars {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}

.eval-card__score {
  font-size: 11px;
  color: #d9432c;
}

.eval-card__actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 6px;
}

.eval-card__action {
  font-size: 12px;
  color: #ee5b3f;
  cursor: pointer;
}

.eval-card__action.is-disabled {
  color: #bfbfbf;
  cursor: default;
}
</style>
