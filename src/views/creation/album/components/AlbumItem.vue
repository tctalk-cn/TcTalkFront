<template>
  <article class="album-card" @click="navigateToDetail">
    <router-link
        class="album-card__cover"
        :to="detailRoute()"
        aria-label="查看专辑详情"
        @click.stop
    >
      <van-image :src="coverUrl" :alt="name" fit="cover"/>
      <!-- 已完结角标压在封面上：完结是"整本收尾"的状态，比挤在标题旁的小标签更醒目，也不占标题宽度 -->
      <span v-if="finishedTag" class="album-card__finished">已完结</span>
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
        <!-- 付费推广在投标记：作者只有在这一页能看到自己哪本专辑正在花钱买曝光 -->
        <van-tag v-if="promoting" round color="#fff1f0" text-color="#ff4d4f">推广中</van-tag>
      </div>

      <!-- 更新时间单独一行、与标题左边缘对齐：塞进标题行会和付费标签互相顶，
           塞进统计行又会因为宽度不够被折成两行，单独一行最稳 -->
      <div class="album-card__time" :title="updateTime ? `最后更新：${formatDate(updateTime, 'yyyy-MM-dd HH:mm')}` : '暂无更新'">
        {{ formatDateTime(updateTime) }}
      </div>

      <!-- 审核状态：待审核/驳回必须让作者看得见，驳回时把原因和改法一起给出 -->
      <div v-if="auditTag" class="album-card__audit" :class="`album-card__audit--${auditTone}`">
        <van-tag round :color="auditTag.bg" :text-color="auditTag.text">{{ auditTag.label }}</van-tag>
        <!-- 原因可能很长，行内截断，鼠标悬停/长按可看全文 -->
        <span v-if="auditHint" class="album-card__audit-hint" :title="auditHint">{{ auditHint }}</span>
      </div>

      <!-- 标签：只铺前 3 个，让作者确认"我选的标签确实生效了"，多出来的折叠成 +n，
           否则 6 个标签会把卡片撑高、把统计和操作区挤下去 -->
      <div v-if="tagList.length" class="album-card__tags">
        <span v-for="tag in tagList" :key="tag" class="album-card__tag">{{ tag }}</span>
        <span v-if="tagRestCount > 0" class="album-card__tag album-card__tag--more">+{{ tagRestCount }}</span>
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
        <!-- 更新时间已移到标题下方单独一行 -->
      </div>

      <!-- 操作区按"使用频次"排序：上传作品是作者最常点的动作，必须放在外面一次可达；
           数据属于低频的经营分析，收进"···"里，避免抢占主按钮的视觉重量。
           审核未通过时，作者的下一步是改资料重提，而不是继续往未上架专辑里塞内容，
           所以主按钮换成"修改重提"，并把重复的"编辑"收起；
           审核中（待审）不给"上传"：作品传上去也一样卡在待审队列，先等结论再传；
           "分享"同样只给已上架的专辑：待审/被驳回的专辑在搜索和推荐里都找不到，
           分享出去的链接对方打开是空的，等于给作者一个说谎的按钮；
           已完结的专辑不再给"上传"入口（收尾了就不再收新作品） -->
      <div class="album-card__actions" @click.stop>
        <button
            v-if="isRejected || canUpload"
            type="button"
            class="album-card__action album-card__action--primary"
            :title="isRejected ? '先按驳回原因修改专辑信息，再重新提交审核' : `上传作品到「${name}」`"
            @click="() => (isRejected ? props.onEdit?.() : props.onUpload?.())"
        >
          <van-icon v-if="isRejected" name="edit" class="album-card__action-icon"/>
          <span>{{ isRejected ? '修改重提' : '上传' }}</span>
        </button>
        <button v-if="!isRejected" type="button" class="album-card__action" @click="() => props.onEdit?.()">编辑</button>
        <button v-if="canShare" type="button" class="album-card__action" @click="() => props.onShare?.()">分享</button>
        <button
            type="button"
            class="album-card__action album-card__action--more"
            aria-label="更多操作：推广、查看数据、删除专辑"
            @click="() => props.onMore?.()"
        >···</button>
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
  /** 是否在付费推广投放中（来自 /promotion/active，父级统一拉一次） */
  promoting: Boolean,
  /** 审核状态：0 待审核 / 1 审核通过 / 2 审核未通过，见 AUDIT_STATUS_TEXT */
  auditStatus: Number,
  /** 驳回原因，审核未通过时展示 */
  frozenReason: String,
  /**
   * 是否已完结（crms_album.finished）。
   * 兼容布尔与 0/1：后端 Jackson 会把数字序列化成字符串，直接 Boolean() 判断会踩坑。
   */
  finished: {
    type: [Boolean, Number, String],
    default: false,
  },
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
  /** 标签，逗号分隔（crms_album.tag_names）；自定义标签与推荐标签在这里已经无法区分 */
  tagNames: String,
  onEdit: Function,
  /** 上传作品：作者最高频动作，卡片上直接暴露，点开即发布到本专辑 */
  onUpload: Function,
  onDelete: Function,
  onShare: Function,
  /** 更多操作：承载数据、删除等低频动作，具体项由父级 action sheet 提供 */
  onMore: Function,
})

const detailRoute = () => ({
  path: '/creative/albumCreativeDetail',
  query: {albumId: props.id, albumCreatorMemberId: props.albumCreatorMemberId}
})

/** 卡片上最多铺 3 个标签，其余折成 +n */
const MAX_CARD_TAGS = 3

const tagList = computed(() => {
  const names = String(props.tagNames || '')
      .split(',')
      .map(name => name.trim())
      .filter(name => name)
  return names.slice(0, MAX_CARD_TAGS)
})

const tagRestCount = computed(() => {
  const names = String(props.tagNames || '')
      .split(',')
      .map(name => name.trim())
      .filter(name => name)
  return Math.max(0, names.length - MAX_CARD_TAGS)
})

const feeTypeText = computed(() => {  if (props.feeType === 'PAID') return '付费'
  if (props.feeType === 'VIP') return 'VIP专享'
  return '免费'
})

/**
 * 完结徽标：完结后作者不会再更新，订阅者需要知道"不用等更新了"。
 * 用中性偏冷的青绿，与付费橙/VIP金区分，避免一排都是暖色。
 */
const finishedTag = computed(() => {
  const flag = Number(props.finished as any)
  if (!(flag === 1 || props.finished === true)) return null
  return { label: '已完结' }
})

/** 审核徽标：通过时不打扰作者，只提示待审核与驳回两种需要作者行动的态 */const auditTag = computed(() => {
  const status = Number(props.auditStatus ?? 1)
  if (status === 0) return { label: '审核中', bg: '#fff5e6', text: '#b7791f' }
  if (status === 2) return { label: '未通过', bg: '#fdeceb', text: '#c0392b' }
  return null
})

const auditTone = computed(() => (Number(props.auditStatus ?? 1) === 2 ? 'reject' : 'pending'))

/** 审核未通过：主操作改为"修改重提"，上传入口让位（审核未通过的专辑传了也不会展示） */
const isRejected = computed(() => Number(props.auditStatus) === 2)

/**
 * 已完结：整本收尾后不再收新作品，卡片上不该再出现"上传"这个主操作，
 * 否则作者点了会被后端拒（或白白传进一本已封存的书），所以直接不给入口
 */
const isFinished = computed(() => {
  const flag = Number(props.finished as any)
  return flag === 1 || props.finished === true
})

/**
 * 能不能上传：只有「审核通过 + 未完结 + 未被驳回」的专辑才给上传入口。
 * 待审核的专辑作品传上去也一样卡在队列里看不到，先让作者等审核结论；
 * auditStatus 缺失（历史数据）按通过处理，避免老数据整排都传不了。
 */
const canUpload = computed(() => !isFinished.value && !isRejected.value && Number(props.auditStatus ?? 1) === 1)

/**
 * 能不能分享：只有已上架（审核通过）的专辑才有可访问的详情页。
 * 待审和被驳回的专辑对外不可见，分享链接对方打开是空的，所以干脆不给入口。
 */
const canShare = computed(() => Number(props.auditStatus ?? 1) === 1)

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

  // 短文案：这行和统计图标挤在同一行右侧，"更新"两个字省下来刚好不换行
  if (diffMin < 1) return '刚刚'
  if (diffMin < 60) return `${Math.floor(diffMin)}分钟前`
  if (diffHour < 24) return `${Math.floor(diffHour)}小时前`
  if (diffDay < 30) return `${Math.floor(diffDay)}天前`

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

  /* 已完结角标：实色青绿压在封面左上，浅色封面上也看得清 */
  &__finished {
    position: absolute;
    left: 0.3rem;
    top: 0.3rem;
    padding: 0.05rem 0.32rem;
    border-radius: 0.5rem 0.5rem 0.5rem 0.12rem;
    background: rgba(23, 106, 68, 0.92);
    color: #fff;
    font-size: 0.6rem;
    line-height: 1.5;
    letter-spacing: 0.02rem;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
    pointer-events: none;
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

  /* 更新时间：单独一行左对齐，视觉上和标题同一条左边线 */
  &__time {
    margin-top: 0.12rem;
    color: var(--text-secondary, #999);
    font-size: 0.66rem;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 标签行：中性浅底胶囊，弱于标题和统计，避免和付费/审核徽标抢眼。
     字号比统计行小半档、行高留足，否则贴着小屏会糊成一片灰条 */
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.24rem;
    margin: 0.3rem 0 0.12rem;
  }

  &__tag {
    padding: 0 0.42rem;
    height: 1.02rem;
    line-height: 1.02rem;
    border-radius: 0.28rem;
    background-color: rgba(17, 24, 39, 0.045);
    color: var(--text-secondary, #6b7280);
    font-size: 0.62rem;
    white-space: nowrap;

    &--more {
      background-color: transparent;
      border: 1px dashed rgba(17, 24, 39, 0.14);
      line-height: 0.98rem;
      color: var(--text-tertiary, #a6adb8);
    }
  }

  &__audit {    display: flex;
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
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.28rem;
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
    align-items: center;
    gap: 0.35rem;
    /* 内容少的卡片按钮也贴底：同屏几张卡片按钮落在同一条水平线上，扫视更稳 */
    margin-top: auto;
    padding-top: 0.55rem;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__action {
    /* 次级按钮（编辑/分享）按文案宽度自适应，不撑满整行；只有主按钮占剩余空间，更多按钮固定宽度 */
    flex: 0 1 auto;
    min-width: 2.8rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.12rem;
    height: 1.75rem;
    padding: 0 0.3rem;
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 999px;
    background: transparent;
    color: var(--text-secondary, #666);
    font-size: 0.75rem;
    line-height: 1;
    white-space: nowrap;
    transition: transform 0.15s ease, opacity 0.15s ease, box-shadow 0.15s ease;

    &:active {
      transform: scale(0.97);
      opacity: 0.75;
    }

    &-icon {
      font-size: 0.8rem;
    }

    /* 主按钮：品牌渐变 + 轻投影，和右侧描边按钮形成明确的主次关系。
       文案只有"上传"两个字，去掉图标后宽度按普通按钮走，不用再撑一条 */
    &--primary {
      flex: 1;
      border-color: transparent;
      background: $brand-gradient;
      color: #fff;
      font-weight: 600;
      box-shadow: 0 2px 6px rgba(238, 91, 63, 0.22);
    }

    /* "···"只留图标宽度，把横向空间让给上传作品；无主按钮的卡片把它顶到行尾 */
    &--more {
      flex: 0 0 1.7rem;
      margin-left: auto;
      padding: 0;
      font-size: 0.95rem;
      letter-spacing: 0.04rem;
    }
  }
}

/* 窄屏（小手机）：四个按钮挤在一行，收字号和间距，保证"修改重提"不被折断 */
@media (max-width: 23rem) {
  .album-card__action {
    height: 1.65rem;
    padding: 0 0.2rem;
    font-size: 0.68rem;

    &--primary {
      flex: 1.2;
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
