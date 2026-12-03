<template>
  <div class="show-container">
    <div class="show-header">
      <div class="show-title">{{ title }}</div>
      <div class="show-right">
        <span>{{ displayDate }}</span>
      </div>
    </div>
    <p v-if="description" class="show-desc">{{ description }}</p>
    <div class="show-footer">
      <div class="show-meta">
        <div class="show-tag">
          <van-tag type="default" plain v-if="isVideo">视频</van-tag>
          <van-tag type="default" plain v-if="isAudio">音频</van-tag>
          <van-tag type="primary" plain v-if="pin2Top">置顶</van-tag>
        </div>
        <div class="show-count">
          <p v-if="showPlayCount">
            <IconPark :icon="isVideo?Play:Headset"
                      theme="filled"
                      :size="12"
                      @click="onPlay"/>
            <span> {{ useNumberFormat(playCount || 0) }}</span>
          </p>
          <p v-if="showCommentCount">
            <IconPark :icon="AlarmClock"
                      theme="filled"
                      :size="12"
                      @click="onPlay"/>
            <span> {{ useFormatDuring(durationInMs / 1000 || 0) }}</span>
          </p>
        </div>
      </div>
      <div class="show-actions">
        <van-icon name="video-o" v-if="isVideo" @click="onPlay"/>
        <van-icon name="music-o" v-if="isAudio" @click="onPlay"/>
        <van-icon name="more-o" @click="showMoreDialog = !showMoreDialog"/>
      </div>
    </div>
  </div>
  <!--更多操作弹出框-->
  <section>
    <van-popup v-model:show="showMoreDialog" round position="bottom" :style="{height:'60%'}"
               closeable
               close-icon="close"
               :close-on-click-overlay="false">
      <div class="show-popup-content">
        <van-cell-group>
          <van-cell title="置顶" icon="back-top" @click="handlePin2Top"/>
          <van-cell title="编辑" icon="edit" @click="onEdit"/>
          <van-cell title="下载" icon="down"/>
          <van-cell title="删除" icon="delete-o" @click="onDelete"/>
        </van-cell-group>
      </div>
    </van-popup>
  </section>
</template>

<script setup lang="ts">
import {AlarmClock, Headset, Play} from "@icon-park/vue-next";
import {useFormatDuring, useNumberFormat} from "@/utils/number.ts";
import IconPark from "@/components/common/IconPark.vue";
import {formatDate} from "@/utils/date.ts";
import {computed, ref} from "vue";
import {showToast} from "vant";

const props = defineProps<{
  playCount?: number
  commentCount?: number
  title: string
  description: string
  showPlayCount?: boolean
  showCommentCount?: boolean
  onPlay?: () => void,
  onPin2Top?: () => void;
  mediaType: number,
  createTime?: string,
  durationInMs: number,
  pin2Top: boolean,
  onEdit?: () => void;
  onDelete?: () => void;
}>();
const showMoreDialog = ref(false);
const handlePin2Top = () => {
  // 首先操作置顶
  if (props.onPin2Top) {
    props.onPin2Top();
    showMoreDialog.value = false;
    showToast('此声音已置顶');
  }
}
const isVideo = computed(() => props.mediaType === 0);
const isAudio = computed(() => props.mediaType === 1);
const displayDate = computed(() => {
  return props.createTime ? formatDate(new Date(props.createTime), 'yyyy-MM') : '--';
});
</script>
<style lang="scss" scoped>

.show-container {
  display: flex;
  flex-direction: column;
  margin: 0.25rem 0.2rem;
  background-color: #fff;
  border: 1px solid #eef0f3;
  border-radius: 0.6rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  padding: 0.6rem 0.7rem;
  overflow: hidden;
  transition: box-shadow 0.2s ease-in-out;

  &:active {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .show-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;

    .show-title {
      font-size: 0.85rem;
      font-weight: 600;
      color: #1f2329;
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .show-right {
      flex-shrink: 0;
      font-size: 0.65rem;
      color: #9aa0a6;
    }
  }

  .show-desc {
    margin-top: 0.3rem;
    font-size: 0.7rem;
    line-height: 1.5;
    color: #6b7280;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  .show-footer {
    display: flex;
    align-items: center;
    margin-top: 0.5rem;

    .show-meta {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;

      .show-tag {
        display: flex;
        gap: 0.25rem;
      }

      .show-count {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        font-size: 0.65rem;
        color: #8a9099;

        p {
          display: flex;
          align-items: center;
          margin: 0;

          span {
            margin-left: 0.15rem;
          }
        }
      }
    }

    .show-actions {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      justify-content: flex-end;
      flex-shrink: 0;
      margin-left: 0.5rem;

      .van-icon {
        font-size: 18px;
        color: #5f6672;
        padding: 0.15rem;
        border-radius: 50%;

        &:active {
          background: #f2f3f5;
        }
      }
    }
  }
}

.show-popup-content {
  margin-top: 1.5rem !important;
  padding: 1rem 1rem;
}


</style>