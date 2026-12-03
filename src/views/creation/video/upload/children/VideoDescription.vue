<template>
  <div class="video-description-container">
    <HeaderTop head-title="简介" go-back='true'>
      <template #actions>
        <button type="button" class="confirm-btn" @click="confirm">确认</button>
      </template>
    </HeaderTop>

    <section class="video-description-body">
      <div class="desc-card">
        <div class="desc-card__head">
          <span class="desc-card__label">
            <van-icon name="description" />
            视频简介
          </span>
          <span class="desc-card__count">
            <em>{{ videoDescription.length }}</em>/1000
          </span>
        </div>

        <van-field
            v-model="videoDescription"
            class="desc-field"
            type="textarea"
            rows="8"
            maxlength="1000"
            :border="false"
            placeholder="说说这期的内容，让人听完标题就想点进来"
        />
      </div>

      <div class="quick-insert">
        <p class="quick-insert__title">常用句式</p>
        <div class="quick-insert__chips">
          <button
              v-for="item in quickTexts"
              :key="item.text"
              type="button"
              class="quick-chip"
              @click="addText(item.text)"
          >
            <van-icon name="plus" />
            {{ item.label }}
          </button>
        </div>
      </div>

      <p class="desc-tip">
        <van-icon name="info-o" />
        不同小节之间用换行分开，阅读更清楚
      </p>
    </section>
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {Pages} from "@/router/pages.ts";
import {onMounted, ref} from "vue";
import {useVideoStore} from "@/stores/video_store.ts";

const router = useRouter();
const showLoading = ref(true);
const {videoDescription} = storeToRefs(useVideoStore());

// 常用句式：点一下把前缀插到光标内容后面
const quickTexts = [
  {label: '本期主题', text: '本期主题：'},
  {label: '主播介绍', text: '主播介绍：'},
  {label: '精彩剧透', text: '精彩剧透：'},
  {label: '嘉宾介绍', text: '嘉宾介绍：'},
];

onMounted(() => {
  showLoading.value = false;
})
const confirm = () => {
  router.push({name: Pages.videoUpload,});
}
// Function to append button text to the textarea
const addText = (text: string) => {
  // Append the text to the existing content with a newline
  videoDescription.value += (videoDescription.value ? "\n" : "") + text;
};
</script>

<style lang="scss" scoped>
.video-description-container {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  background-color: #f5f6f8;

  // 头部“确认”改成白色胶囊按钮，不再受图标圆形尺寸约束
  :deep(#head_top .head-right .actions-wrapper) {
    height: auto;
    align-items: center;
  }

  .confirm-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 1.2rem;
    padding: 0 0.55rem;
    border: none;
    border-radius: 0.6rem;
    background: rgba(255, 255, 255, 0.2);
    color: #fff;
    font-size: 0.68rem;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: background 0.15s, transform 0.1s;

    &:active {
      background: rgba(255, 255, 255, 0.32);
      transform: scale(0.96);
    }
  }

  .video-description-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.6rem 0.5rem;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }

  .desc-card {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 9rem;
    padding: 0.55rem 0.55rem 0.4rem;
    background: #fff;
    border-radius: 0.6rem;
    box-shadow: 0 0.1rem 0.5rem rgba(31, 45, 61, 0.05);

    &__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 0.4rem;
      border-bottom: 1px solid #f2f4f7;
    }

    &__label {
      display: flex;
      align-items: center;
      gap: 0.2rem;
      color: #1f2d3d;
      font-size: 0.72rem;
      font-weight: 600;

      .van-icon {
        color: $blue;
        font-size: 0.8rem;
      }
    }

    &__count {
      color: #b6bec8;
      font-size: 0.6rem;

      em {
        color: $blue;
        font-style: normal;
        font-weight: 600;
      }
    }
  }

  .desc-field {
    flex: 1;
    display: flex;
    padding: 0.45rem 0 0;
    background: transparent;

    :deep(.van-field__body) {
      flex: 1;
      width: 100%;
    }

    :deep(.van-field__control) {
      height: 100%;
      min-height: 6rem;
      padding: 0;
      color: #1f2d3d;
      font-size: 0.76rem;
      line-height: 1.85;
      background: transparent;
      caret-color: $blue;

      &::placeholder {
        color: #c2c8d0;
        font-size: 0.72rem;
      }
    }
  }

  .quick-insert {
    margin-top: 0.55rem;

    &__title {
      margin: 0 0 0.35rem 0.15rem;
      color: #9aa3ad;
      font-size: 0.62rem;
    }

    &__chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
    }
  }

  .quick-chip {
    display: flex;
    align-items: center;
    gap: 0.12rem;
    height: 1.15rem;
    padding: 0 0.45rem;
    border: 1px solid #dce8fb;
    border-radius: 0.575rem;
    background: #eef5fe;
    color: #2f88e0;
    font-size: 0.64rem;
    line-height: 1;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: background 0.15s, transform 0.1s;

    .van-icon {
      font-size: 0.62rem;
    }

    &:active {
      background: #e0edfd;
      transform: scale(0.96);
    }
  }

  .desc-tip {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    margin: 0.5rem 0.15rem 0;
    color: #9aa3ad;
    font-size: 0.6rem;
    line-height: 1.5;

    .van-icon {
      flex: none;
      color: #b6bec8;
      font-size: 0.68rem;
    }
  }
}
</style>
