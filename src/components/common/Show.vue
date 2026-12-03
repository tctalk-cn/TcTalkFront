<template>
  <div class="show-card" @click="handlePlay">
    <!-- 左侧封面：无图时用类型兜底，右下角挂时长 -->
    <div class="show-cover">
      <img
          v-if="coverUrl && !coverFailed"
          class="show-cover__img"
          :src="coverUrl"
          :alt="title"
          loading="lazy"
          @error="coverFailed = true"
      />
      <div v-else class="show-cover__fallback">
        <van-icon :name="isVideo ? 'video-o' : 'music-o'"/>
      </div>

      <span v-if="durationInMs" class="show-cover__duration">{{ durationText }}</span>

      <span v-if="isVideo" class="show-cover__play">
        <van-icon name="play"/>
      </span>
    </div>

    <!-- 右侧信息 -->
    <div class="show-main">
      <div class="show-main__head">
        <span class="show-main__title">{{ title || '未命名节目' }}</span>
        <span class="show-main__more" @click.stop="showMoreDialog = true">
          <van-icon name="ellipsis"/>
        </span>
      </div>

      <p class="show-main__desc">{{ description || '暂无简介' }}</p>

      <div class="show-main__meta">
        <span v-if="pin2Top" class="meta-tag meta-tag--pin">置顶</span>
        <span class="meta-tag">{{ isVideo ? '视频' : '音频' }}</span>
        <span v-if="showPlayCount" class="meta-item">
          <van-icon name="play-circle-o"/>
          {{ useNumberFormat(playCount || 0) }}
        </span>
        <span v-if="showCommentCount" class="meta-item">
          <van-icon name="chat-o"/>
          {{ commentCount || 0 }}
        </span>
        <span class="meta-item meta-item--date">{{ displayDate }}</span>
      </div>
    </div>
  </div>

  <!--更多操作弹出框-->
  <van-popup v-model:show="showMoreDialog" round position="bottom" :style="{height:'60%'}"
             closeable
             close-icon="close"
             :close-on-click-overlay="false">
    <div class="show-popup-content">
      <van-cell-group inset>
        <van-cell title="置顶" icon="back-top" @click="handlePin2Top"/>
        <van-cell title="编辑" icon="edit" @click="handleEdit"/>
        <van-cell title="下载" icon="down"/>
        <van-cell title="删除" icon="delete-o" @click="handleDelete"/>
      </van-cell-group>
    </div>
  </van-popup>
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
}>();

const showMoreDialog = ref(false);
const coverFailed = ref(false);

const isVideo = computed(() => props.mediaType === 0);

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
.show-card {
  display: flex;
  align-items: stretch;
  gap: 0.5rem;
  padding: 0.5rem;
  margin: 0.25rem 0.2rem;
  background: #fff;
  border: 1px solid #f0f2f5;
  border-radius: 0.6rem;
  transition: background 0.15s, box-shadow 0.15s;

  &:active {
    background: #fafbfc;
    box-shadow: 0 0.1rem 0.5rem rgba(31, 45, 61, 0.06);
  }
}

.show-cover {
  position: relative;
  flex: none;
  width: 3.3rem;
  height: 1.9rem;
  border-radius: 0.35rem;
  overflow: hidden;
  background: linear-gradient(135deg, #eaf2fd, #dfeafc);

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;

    .van-icon {
      color: #9dc0ee;
      font-size: 0.9rem;
    }
  }

  &__duration {
    position: absolute;
    right: 0.1rem;
    bottom: 0.1rem;
    padding: 0 0.12rem;
    border-radius: 0.15rem;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 0.5rem;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }

  &__play {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0.85rem;
    height: 0.85rem;
    margin: -0.425rem 0 0 -0.425rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(2px);

    .van-icon {
      color: #fff;
      font-size: 0.5rem;
    }
  }
}

.show-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;

  &__head {
    display: flex;
    align-items: flex-start;
    gap: 0.25rem;
  }

  &__title {
    flex: 1;
    min-width: 0;
    color: #1f2329;
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__more {
    flex: none;
    margin: -0.1rem -0.15rem 0 0;
    padding: 0 0.1rem;
    color: #a7adb6;
    cursor: pointer;

    .van-icon {
      font-size: 0.85rem;
    }

    &:active {
      color: #6b7280;
    }
  }

  &__desc {
    margin: 0.15rem 0 0;
    color: #8a9099;
    font-size: 0.6rem;
    line-height: 1.5;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: auto;
    padding-top: 0.2rem;
  }
}

.meta-tag {
  padding: 0 0.18rem;
  border-radius: 0.15rem;
  background: #f2f4f7;
  color: #8a9099;
  font-size: 0.5rem;
  line-height: 1.5;

  &--pin {
    background: #fff1ea;
    color: #f56c3c;
  }
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.1rem;
  color: #a7adb6;
  font-size: 0.55rem;
  font-variant-numeric: tabular-nums;

  .van-icon {
    font-size: 0.6rem;
  }

  &--date {
    margin-left: auto;
  }
}

.show-popup-content {
  padding: 1rem 0;
}
</style>
