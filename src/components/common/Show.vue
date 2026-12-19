<template>
  <div class="show-card" :class="[`is-${layout}`, {'is-video': isVideo}]" @click="handlePlay">
    <!-- 列表版：序号（传了 index 就显示集数，否则显示媒介图标） -->
    <div v-if="layout === 'list'" class="show-card__index">
      <span v-if="index !== undefined" class="show-card__index-num">{{ index + 1 }}</span>
      <van-icon v-else :name="isVideo ? 'video-o' : 'music-o'"/>
    </div>

    <!-- 封面：列表版不展示大图，卡片版封面在上 -->
    <div v-if="layout !== 'list'" class="show-card__cover">
      <img
          v-if="coverUrl && !coverFailed"
          class="show-card__img"
          :src="coverUrl"
          :alt="title"
          loading="lazy"
          @error="coverFailed = true"
      />
      <div v-else class="show-card__fallback">
        <van-icon :name="isVideo ? 'video-o' : 'music-o'"/>
      </div>

      <span v-if="durationInMs" class="show-card__duration">{{ durationText }}</span>

      <span v-if="isVideo" class="show-card__play">
        <van-icon name="play"/>
      </span>
    </div>

    <!-- 右侧信息 -->
    <div class="show-card__body">
      <div class="show-card__head">
        <h3 class="show-card__title">{{ title || '未命名节目' }}</h3>
        <span v-if="!readonly" class="show-card__more" @click.stop="showMoreDialog = true">
          <van-icon name="ellipsis"/>
        </span>
      </div>

      <p class="show-card__desc">{{ description || '暂无简介' }}</p>

      <div class="show-card__meta">
        <span v-if="pin2Top" class="chip chip--pin">置顶</span>
        <span v-if="statusBadge" class="chip" :class="statusBadgeCls">{{ statusBadge }}</span>
        <span v-if="payBadge" class="chip" :class="payBadge.cls">
          <van-icon :name="payBadge.icon"/>{{ payBadge.text }}
        </span>
        <span class="chip">{{ isVideo ? '视频' : '音频' }}</span>
        <span v-if="showPlayCount" class="meta-item">
          <van-icon name="play-circle-o"/>
          {{ useNumberFormat(playCount || 0) }}
        </span>
        <span v-if="showCommentCount" class="meta-item">
          <van-icon name="chat-o"/>
          {{ useNumberFormat(commentCount || 0) }}
        </span>
        <span class="meta-item meta-item--date">{{ displayDate }}</span>
      </div>
    </div>

  <!--更多操作弹出框-->
  <van-popup v-if="!readonly" v-model:show="showMoreDialog" teleport="body" round position="bottom" :style="{height:'60%'}"
             closeable
             close-icon="close"
             :close-on-click-overlay="false">
    <div class="show-popup-content">
      <van-cell-group inset>
        <van-cell v-if="!hidePin" title="置顶" icon="back-top" @click="handlePin2Top"/>
        <van-cell :title="statusBadge ? '继续编辑' : '编辑'" icon="edit" @click="handleEdit"/>
        <van-cell v-if="!hidePin" title="下载" icon="down"/>
        <van-cell title="删除" icon="delete-o" @click="handleDelete"/>
      </van-cell-group>
    </div>
  </van-popup>
  </div>
</template>

<script setup lang="ts">
import {useFormatDuring, useNumberFormat} from "@/utils/number.ts";
import {formatDate} from "@/utils/date.ts";
import {computed, ref} from "vue";
import {showToast} from "vant";

const props = defineProps<{
  playCount?: number
  commentCount?: number
  title?: string
  description?: string
  coverUrl?: string
  showPlayCount?: boolean
  showCommentCount?: boolean
  onPlay?: () => void,
  onPin2Top?: () => void;
  mediaType: number,
  createTime?: string,
  durationInMs?: number,
  pin2Top?: boolean,
  onEdit?: () => void;
  onDelete?: () => void;
  // C 端消费页只读展示时隐藏置顶/编辑/删除入口
  readonly?: boolean;
  // row=左图右文（默认），card=封面在上，list=序号清单
  layout?: 'row' | 'card' | 'list';
  index?: number;
  // 播放鉴权结果：FULL / TRAIL / DENY，用于展示「锁 / 试听」角标
  payAuthType?: string;
  // 稿件状态角标文案（草稿 / 上传中），由稿件管理/专辑草稿场景传入
  statusBadge?: string;
  statusBadgeCls?: string;
  // 草稿没有置顶/下载语义，隐藏这两项
  hidePin?: boolean;
}>();

const showMoreDialog = ref(false);
const coverFailed = ref(false);

const isVideo = computed(() => props.mediaType === 0);

// 付费标识：DENY 显示锁，TRAIL 显示试听
const payBadge = computed(() => {
  if (props.payAuthType === 'DENY') {
    return {text: '付费', icon: 'lock', cls: 'chip--pay'};
  }
  if (props.payAuthType === 'TRAIL') {
    return {text: '试听', icon: 'volume-o', cls: 'chip--trial'};
  }
  return null;
});

const durationText = computed(() => useFormatDuring((props.durationInMs || 0) / 1000));

const displayDate = computed(() => {
  return props.createTime ? formatDate(new Date(props.createTime), 'yyyy-MM-dd') : '';
});

const handlePlay = () => {
  props.onPlay?.();
}

const handlePin2Top = () => {
  if (props.onPin2Top) {
    props.onPin2Top();
    showMoreDialog.value = false;
    showToast('此声音已置顶');
  }
}

const handleEdit = () => {
  showMoreDialog.value = false;
  props.onEdit?.();
}

const handleDelete = () => {
  showMoreDialog.value = false;
  props.onDelete?.();
}
</script>

<style lang="scss" scoped>
/* 说明：本项目 1rem = 16px，故统一用 px：标题 14~15px、正文 12.5~13px、角标 11px */
.show-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  padding: 12px;
  margin: 0 12px 10px;
  background: #fff;
  border-radius: 14px;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);
  transition: transform 0.12s ease, box-shadow 0.12s ease;

  &:active {
    transform: scale(0.995);
    box-shadow: 0 1px 6px rgba(17, 35, 60, 0.06);
  }

  &__cover {
    position: relative;
    flex: none;
    width: 96px;
    aspect-ratio: 16 / 9;
    align-self: center;
    border-radius: 10px;
    overflow: hidden;
    background: linear-gradient(135deg, #eef4fd, #e2ebfa);
    box-shadow: 0 2px 8px rgba(31, 35, 41, 0.1);

    .show-card__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;

    .van-icon {
      color: #a8c6ee;
      font-size: 20px;
    }
  }

  &__duration {
    position: absolute;
    right: 4px;
    bottom: 4px;
    padding: 0 5px;
    border-radius: 5px;
    background: rgba(17, 24, 39, 0.66);
    color: #fff;
    font-size: 10.5px;
    line-height: 16px;
    font-variant-numeric: tabular-nums;
    backdrop-filter: blur(2px);
  }

  &__play {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 26px;
    height: 26px;
    margin: -13px 0 0 -13px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(17, 24, 39, 0.42);
    border: 1px solid rgba(255, 255, 255, 0.65);
    backdrop-filter: blur(2px);

    .van-icon {
      color: #fff;
      font-size: 12px;
      margin-left: 1px;
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }

  &__title {
    flex: 1;
    min-width: 0;
    margin: 0;
    color: #1f2329;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__more {
    flex: none;
    padding: 0 2px;
    margin: -2px -2px 0 0;
    color: #aab0b8;
    cursor: pointer;

    .van-icon {
      font-size: 16px;
    }

    &:active {
      color: #6b7280;
    }
  }

  &__desc {
    margin: 5px 0 0;
    color: #8b929e;
    font-size: 12.5px;
    line-height: 1.5;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: auto;
    padding-top: 8px;
    overflow: hidden;
  }
}

.chip {
  flex: none;
  padding: 1px 6px;
  border-radius: 5px;
  background: #f4f6f9;
  color: #8b929e;
  font-size: 11px;
  line-height: 1.6;

  &--pin {
    background: #fff1ea;
    color: #ee5b3f;
    font-weight: 600;
  }

  /* 付费专享：锁标识 */
  &--pay {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    background: #fff4e6;
    color: #d9822b;
  }

  /* 可试听：试听标识 */
  &--trial {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    background: #eaf5ff;
    color: #2f7fd8;
  }

  /* 草稿：灰底；上传中：橙底 */
  &--draft {
    background: #f2f3f5;
    color: #86909c;
  }

  &--uploading {
    background: #fff4e6;
    color: #d9822b;
  }
}

.meta-item {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: #9aa0a8;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  .van-icon {
    font-size: 13px;
    color: #b6bcc4;
  }

  &--date {
    margin-left: auto;
    color: #b0b6be;
  }
}

@media (max-width: 360px) {
  .meta-item--date {
    display: none;
  }
}

/* 列表版序号：有 index 时显示集数，否则显示媒介图标 */
.show-card__index {
  flex: none;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #fff5f1;
  color: #ee5b3f;

  .van-icon {
    font-size: 15px;
  }
}

.show-card__index-num {
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.show-card.is-card {
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 10px 10px 12px;

  & .show-card__cover {
    width: 100%;
    align-self: stretch;
    border-radius: 10px;
  }

  & .show-card__title {
    flex: 1;
    min-width: 0;
    min-height: 2.8em;
    font-size: 14px;
  }

  & .show-card__desc {
    font-size: 12px;
    margin-top: 4px;
  }
}

.show-card.is-list {
  align-items: center;
  gap: 12px;
  padding: 14px;

  & .show-card__title {
    font-size: 15px;
    font-weight: 600;
    -webkit-line-clamp: 1;
  }

  & .show-card__desc {
    display: none;
  }

  & .show-card__meta {
    padding-top: 6px;
  }
}

.show-popup-content {
  padding: 16px 0;
}
</style>
