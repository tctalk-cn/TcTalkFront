<template>
  <article class="album-card" @click="navigateToDetail">
    <router-link
        class="album-card__cover"
        :to="detailRoute()"
        aria-label="查看专辑详情"
        @click.stop
    >
      <van-image :src="coverUrl" :alt="name" fit="cover"/>
    </router-link>

    <div class="album-card__content">
      <div class="album-card__heading">
        <router-link class="album-card__title" :to="detailRoute()" @click.stop>{{ name }}</router-link>
        <van-tag
            v-if="feeTypeText"
            round
            :color="feeTagColor.bg"
            :text-color="feeTagColor.text"
        >{{ feeTypeText }}</van-tag>
        <span class="album-card__time">{{ formatDateTime(updateTime) }}</span>
      </div>

      <!-- 审核状态：待审核/驳回必须让作者看得见，驳回时把原因和改法一起给出 -->
      <div v-if="auditTag" class="album-card__audit" :class="`album-card__audit--${auditTone}`">
        <van-tag round :color="auditTag.bg" :text-color="auditTag.text">{{ auditTag.label }}</van-tag>
        <span v-if="auditHint" class="album-card__audit-hint">{{ auditHint }}</span>
      </div>

      <div class="album-card__stats" @click.stop>
        <span v-if="showPlayCount" class="album-card__stat album-card__stat--link" @click="navigateToDetail">
          <IconPark :icon="Play" theme="filled" :size="12"/>
          <span>{{ useNumberFormat(playCount || 0) }}</span>
        </span>
        <span v-if="showCommentCount" class="album-card__stat">
          <IconPark :icon="Comment" theme="filled" :size="12"/>
          <span>{{ commentCount }}</span>
        </span>
        <span v-if="showLikeCount" class="album-card__stat">
          <IconPark :icon="Like" theme="filled" :size="12"/>
          <span>{{ likeCount }}</span>
        </span>
        <span v-if="showSubscriptionCount" class="album-card__stat">
          <IconPark :icon="Rss" theme="filled" :size="12"/>
          <span>{{ subscriptionCount }}</span>
        </span>
        <span v-if="showBarrageCount" class="album-card__stat">
          <IconPark :icon="AlarmClock" theme="filled" :size="12"/>
          <span>{{ barrageCount }}</span>
        </span>
      </div>

      <div class="album-card__actions" @click.stop>
        <button type="button" class="album-card__action album-card__action--primary" @click="() => props.onViewData?.()">数据</button>
        <button type="button" class="album-card__action" @click="() => props.onEdit?.()">编辑</button>
        <button type="button" class="album-card__action" @click="() => props.onShare?.()">分享</button>
        <button type="button" class="album-card__action album-card__action--more" aria-label="更多操作" @click="() => props.onMore?.()">···</button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import {AlarmClock, Comment, Like, Play, Rss} from '@icon-park/vue-next'
import IconPark from '@/components/common/IconPark.vue'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {computed} from 'vue'
import {useRouter} from 'vue-router'

const router = useRouter()

const props = defineProps({
  id: String,
  name: String,
  coverUrl: String,
  albumCreatorMemberId: String,
  creatorNickname: String,
  feeType: String,
  /** 审核状态：0 待审核 / 1 审核通过 / 2 审核未通过，见 AUDIT_STATUS_TEXT */
  auditStatus: Number,
  /** 驳回原因，审核未通过时展示 */
  frozenReason: String,
  showPlayCount: Boolean,
  playCount: Number,
  showCommentCount: Boolean,
  commentCount: Number,
  showBarrageCount: Boolean,
  barrageCount: Number,
  showLikeCount: Boolean,
  likeCount: Number,
  showSubscriptionCount: Boolean,
  subscriptionCount: Number,
  onPlay: Function,
  onPin2Top: Function,
  updateTime: String,
  onEdit: Function,
  onDelete: Function,
  onViewData: Function,
  onShare: Function,
  onMore: Function,
})

const detailRoute = () => ({
  path: '/creative/albumCreativeDetail',
  query: {albumId: props.id, albumCreatorMemberId: props.albumCreatorMemberId}
})

const feeTypeText = computed(() => {
  if (props.feeType === 'PAID') return '付费'
  if (props.feeType === 'VIP') return 'VIP专享'
  return '免费'
})

/** 审核徽标：通过时不打扰作者，只提示待审核与驳回两种需要作者行动的态 */
const auditTag = computed(() => {
  const status = Number(props.auditStatus ?? 1)
  if (status === 0) return { label: '审核中', bg: '#fff5e6', text: '#b7791f' }
  if (status === 2) return { label: '未通过', bg: '#fdeceb', text: '#c0392b' }
  return null
})

const auditTone = computed(() => (Number(props.auditStatus ?? 1) === 2 ? 'reject' : 'pending'))

/** 驳回时给出原因与下一步动作，避免作者只看到"未通过"不知道改什么 */
const auditHint = computed(() => {
  const status = Number(props.auditStatus ?? 1)
  if (status === 0) return '审核通过后才会出现在搜索和推荐里'
  if (status === 2) return props.frozenReason ? `原因：${props.frozenReason}` : '修改专辑信息后可重新提交审核'
  return ''
})

// 标签配色：免费=中性灰，付费=品牌橙，VIP=会员金，全部走设计令牌
const feeTagColor = computed(() => {
  if (props.feeType === 'VIP') return {bg: '#fbf3e2', text: '#b8863b'}
  if (props.feeType === 'PAID') return {bg: '#ffede8', text: '#b93a24'}
  return {bg: '#f2f3f5', text: '#7b828e'}
})

const formatDateTime = (time?: string) => {
  if (!time) return '暂无更新'
  const now = Date.now()
  const updated = new Date(time).getTime()
  const diffMin = (now - updated) / 60000
  const diffHour = diffMin / 60
  const diffDay = diffHour / 24

  if (diffMin < 1) return '刚刚更新'
  if (diffMin < 60) return `${Math.floor(diffMin)}分钟前更新`
  if (diffHour < 24) return `${Math.floor(diffHour)}小时前更新`
  if (diffDay < 30) return `${Math.floor(diffDay)}天前更新`

  return formatDate(updated, 'yyyy-MM-dd')
}

const navigateToDetail = () => {
  router.push(detailRoute())
}
</script>

<style lang="scss" scoped>
.album-card {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: var(--module-bg, $fc);
  border: 1px solid rgba(0, 0, 0, 0.04);
  border-radius: 0.75rem;
  box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);
  cursor: pointer;
  transition: box-shadow 0.2s ease, transform 0.2s ease;

  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 4px rgba(17, 24, 39, 0.06);
  }

  &__cover {
    position: relative;
    flex: 0 0 6.5rem;
    width: 6.5rem;
    height: 4.875rem;
    border-radius: 0.5rem;
    overflow: hidden;
    background: var(--body-bg, #f0f0f0) url('@/assets/images/tv.png') no-repeat center / 2.5rem;

    :deep(.van-image),
    :deep(img) {
      display: block;
      width: 100%;
      height: 100%;
    }

    :deep(img) {
      object-fit: cover;
    }
  }

  &__content {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;

    :deep(.van-tag) {
      flex: none;
      margin-top: 0.12rem;
      font-size: 0.6rem;
    }
  }

  &__title {
    flex: 1;
    min-width: 0;
    color: var(--text, #333);
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    word-break: break-all;
  }

  &__time {
    flex-shrink: 0;
    margin-top: 0.1rem;
    color: var(--text-secondary, #999);
    font-size: 0.6875rem;
    line-height: 1.4;
    white-space: nowrap;
  }

  &__audit {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: 0.35rem;

    :deep(.van-tag) {
      flex: none;
      font-size: 0.6rem;
    }

    &--reject .album-card__audit-hint {
      color: #c0392b;
    }
  }

  &__audit-hint {
    min-width: 0;
    color: var(--text-secondary, #999);
    font-size: 0.6875rem;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.4rem;
  }

  &__stat {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.1rem 0.35rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.035);
    color: var(--text-secondary, #999);
    font-size: 0.6875rem;
    line-height: 1.4;

    :deep(svg) {
      flex-shrink: 0;
    }

    &--link {
      cursor: pointer;

      &:active {
        background: rgba(210, 57, 49, 0.12);
      }
    }
  }

  &__actions {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.6rem;
    padding-top: 0.6rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__action {
    flex: 1;
    min-width: 0;
    height: 1.75rem;
    padding: 0 0.35rem;
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 999px;
    background: transparent;
    color: var(--text-secondary, #666);
    font-size: 0.75rem;
    line-height: 1;
    white-space: nowrap;
    transition: transform 0.15s ease, opacity 0.15s ease;

    &:active {
      transform: scale(0.97);
      opacity: 0.75;
    }

    &--primary {
      border-color: var(--primary, #ee5b3f);
      background: var(--primary, #ee5b3f);
      color: #fff;
    }

    &--more {
      flex: 0 0 2rem;
      font-size: 1rem;
      letter-spacing: 0.05rem;
    }
  }
}

:global(#root-body.dark) .album-card {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);

  .album-card__stat {
    background: rgba(255, 255, 255, 0.06);
  }

  .album-card__actions {
    border-color: rgba(255, 255, 255, 0.08);
  }

  .album-card__action {
    border-color: rgba(255, 255, 255, 0.18);
  }
}
</style>
