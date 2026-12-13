<template>
  <!-- extJson 解析不出字段时退回摘要文本，避免出现一张空卡 -->
  <div v-if="!hasCard" class="album-card album-card--plain">{{ content || '专辑信息' }}</div>
  <div v-else class="album-card">
    <div class="album-card__head">
      <span class="album-card__title">
        <van-icon name="music-o"/>
        专辑信息
      </span>
      <span class="album-card__badge" :class="badgeClass">{{ auditText }}</span>
    </div>

    <div class="album-card__body">
      <div class="album-card__cover">
        <span>{{ initial }}</span>
      </div>
      <div class="album-card__info">
        <p class="album-card__name">{{ card.albumName || '专辑' }}</p>
        <p class="album-card__fee">{{ feeText }}</p>
        <p class="album-card__state">{{ stateText }}</p>
      </div>
    </div>

    <div class="album-card__stats">
      <div class="stat">
        <span class="stat-value">{{ viewsText }}</span>
        <span class="stat-label">累计播放</span>
      </div>
      <div class="stat">
        <span class="stat-value">{{ card.subscriptionCount || 0 }}</span>
        <span class="stat-label">订阅</span>
      </div>
      <div class="stat">
        <span class="stat-value">{{ card.worksCount || 0 }}</span>
        <span class="stat-label">作品</span>
      </div>
    </div>

    <div v-if="card.categoryName || card.creatorNickname" class="album-card__meta">
      <span v-if="card.categoryName">{{ card.categoryName }}</span>
      <span v-if="card.creatorNickname">创作者：{{ card.creatorNickname }}</span>
    </div>

    <div class="album-card__actions">
      <span class="action" :class="{ 'action--disabled': !card.albumId }" @click="goAlbum">查看专辑</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { CsAlbumCardExt } from '@/models/customer.ts'

const props = withDefaults(defineProps<{
  /** 卡片摘要文本，extJson 解析失败时兜底展示 */
  content?: string
  /** 专辑卡片扩展信息 JSON */
  extJson?: string
}>(), {
  content: '',
  extJson: '',
})

const router = useRouter()

function parseExt(): CsAlbumCardExt {
  const raw = (props.extJson || '').trim()
  if (!raw || !raw.startsWith('{')) {
    return {}
  }
  try {
    return JSON.parse(raw) as CsAlbumCardExt
  } catch {
    return {}
  }
}

const card = computed<CsAlbumCardExt>(() => parseExt())

/** 有任一核心字段才算拿到了卡片数据 */
const hasCard = computed(() => !!(card.value.albumId || card.value.albumName))

const initial = computed(() => (card.value.albumName || '专').trim().slice(0, 1))

const auditText = computed(() => {
  const status = card.value.auditStatus
  if (status === 1) {
    return '审核通过'
  }
  if (status === 2) {
    return '审核未通过'
  }
  return '待审核'
})

const badgeClass = computed(() => ({
  'is-pass': card.value.auditStatus === 1,
  'is-fail': card.value.auditStatus === 2,
}))

/** 付费信息：整张 / 单期，试听集数单独标出来 */
const feeText = computed(() => {
  if (!card.value.paid) {
    return '免费专辑'
  }
  if (!card.value.price || card.value.price === '0.00') {
    return card.value.feeType === 'VIP' ? '会员专享' : '付费专辑'
  }
  const unit = card.value.priceUnit === 'ALBUM' ? '整张' : '单期'
  const trial = card.value.trialEpisodeCount ? ` · 试听 ${card.value.trialEpisodeCount} 集` : ''
  return `¥${card.value.price}/${unit}${trial}`
})

/** 上架 / 冻结状态一行说完，和 AI 正文口径一致 */
const stateText = computed(() => {
  const parts = [card.value.onSale ? '已上架' : '未上架']
  if (card.value.frozen) {
    parts.push(card.value.frozenReason ? `已冻结（${card.value.frozenReason}）` : '已冻结')
  } else {
    parts.push('未冻结')
  }
  return parts.join(' · ')
})

const viewsText = computed(() => {
  const value = card.value.viewsCount || 0
  return value >= 10000 ? `${(value / 10000).toFixed(1)}w` : String(value)
})

function goAlbum() {
  if (!card.value.albumId) {
    return
  }
  router.push({
    path: '/album/albumDetail',
    query: {
      albumId: String(card.value.albumId),
      albumCreatorMemberId: card.value.creatorMemberId ? String(card.value.creatorMemberId) : '',
    },
  })
}
</script>

<style scoped>
.album-card {
  width: 100%;
  max-width: 268px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid #f0f0f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

/* 无结构化字段时的纯文本兜底 */
.album-card--plain {
  font-size: 12px;
  line-height: 1.6;
  color: #595959;
  white-space: pre-wrap;
}

.album-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid #f5f5f5;
}

.album-card__title {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #262626;
}

.album-card__badge {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  color: #d46b08;
  background: #fff7e6;
}

.album-card__badge.is-pass {
  color: #389e0d;
  background: #f6ffed;
}

.album-card__badge.is-fail {
  color: #cf1322;
  background: #fff1f0;
}

.album-card__body {
  display: flex;
  gap: 10px;
  padding: 10px 0;
}

.album-card__cover {
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #ff7a45, #ff4d4f);
}

.album-card__info {
  flex: 1;
  min-width: 0;
}

.album-card__name {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: #262626;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.album-card__fee {
  margin: 3px 0 0;
  font-size: 12px;
  color: #ee5b3f;
}

.album-card__state {
  margin: 2px 0 0;
  font-size: 11px;
  color: #8c8c8c;
}

.album-card__stats {
  display: flex;
  padding: 8px 0;
  border-top: 1px dashed #f0f0f0;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.stat-value {
  font-size: 14px;
  font-weight: 600;
  color: #262626;
}

.stat-label {
  font-size: 11px;
  color: #bfbfbf;
}

.album-card__meta {
  display: flex;
  gap: 10px;
  padding-bottom: 6px;
  font-size: 11px;
  color: #8c8c8c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.album-card__actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 6px;
  border-top: 1px dashed #f0f0f0;
}

.action {
  font-size: 12px;
  color: #ee5b3f;
}

.action--disabled {
  color: #bfbfbf;
}
</style>