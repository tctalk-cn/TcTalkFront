<template>
  <div class="video-title-container">
    <HeaderTop head-title="标题" go-back='true'>
      <template #actions>
        <button
            type="button"
            class="confirm-btn"
            :class="{ 'confirm-btn--disabled': !canConfirm }"
            @click="confirm"
        >
          确认
        </button>
      </template>
    </HeaderTop>

    <section class="video-title-body">
      <div class="title-card">
        <div class="title-card__head">
          <span class="title-card__label">
            <van-icon name="records" />
            视频标题
          </span>
          <span class="title-card__count">
            <em>{{ title.length }}</em>/200
          </span>
        </div>

        <van-field
            v-model="title"
            class="title-field"
            type="textarea"
            rows="8"
            maxlength="200"
            :border="false"
            placeholder="一句话说清这期讲什么，更容易被推荐"
        />
      </div>

      <p class="title-tip">
        <van-icon name="info-o" />
        建议 10–30 个字，不用堆砌关键词，避免特殊符号
      </p>
    </section>
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {Pages} from "@/router/pages.ts";
import {computed, onMounted, ref} from "vue";
import {useVideoStore} from "@/stores/video_store.ts";
import {showToast} from "vant";

const router = useRouter();
const showLoading = ref(true);
const {title} = storeToRefs(useVideoStore());
const canConfirm = computed(() => !!(title.value || '').trim());
onMounted(() => {
  showLoading.value = false;
})
const confirm = () => {
  if (!canConfirm.value) {
    showToast('标题不可以为空');
    return;
  }
  router.push({name: Pages.videoUpload,});
}
</script>

<style lang="scss" scoped>
.video-title-container {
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

  // 头部右侧“确认”改成白色胶囊按钮，不再挤在 1.2rem 的圆形图标里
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

    &--disabled {
      background: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.45);
      pointer-events: none;
    }
  }

  .video-title-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.6rem 0.5rem;
    box-sizing: border-box;
  }

  .title-card {
    padding: 0.55rem 0.55rem 0.35rem;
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

  .title-field {
    padding: 0.45rem 0 0;
    background: transparent;

    :deep(.van-field__body) {
      width: 100%;
    }

    :deep(.van-field__control) {
      min-height: 6.4rem;
      padding: 0;
      color: #1f2d3d;
      font-size: 0.78rem;
      line-height: 1.85;
      background: transparent;
      caret-color: $blue;

      &::placeholder {
        color: #c2c8d0;
        font-size: 0.74rem;
      }
    }
  }

  .title-tip {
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
