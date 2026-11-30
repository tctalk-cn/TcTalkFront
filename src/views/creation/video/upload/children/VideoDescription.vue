<template>
  <div class="video-description-container">
    <HeaderTop head-title="简介" go-back='true'>
      <template #actions>
        <span class="confirm-text" @click="confirm">确认</span>
      </template>
    </HeaderTop>
    <section class="video-description-input">
      <textarea class="w-full textarea" v-model="videoDescription" placeholder="请输入简介"></textarea>
    </section>
    <section class="video-description-input-suggest">
      <div class="video-description-input-suggest-content">
        <van-row>
          <van-col span="4">
            <span style="font-size: 0.8rem;color: #666666;">推荐小标题</span>
          </van-col>
          <van-col span="5">
            <van-button size="mini" round @click="addText('本期主题：')">本期主题</van-button>
          </van-col>
          <van-col span="5">
            <van-button size="mini" round @click="addText('主播介绍：')">主播介绍</van-button>
          </van-col>
          <van-col span="5">
            <van-button size="mini" round @click="addText('精彩剧透：')">精彩剧透</van-button>
          </van-col>
          <van-col span="5">
            <van-button size="mini" round @click="addText('嘉宾介绍：')">嘉宾介绍</van-button>
          </van-col>
        </van-row>
      </div>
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
  background-color: #f5f5f5;

  font-size: $font-size-sm;

  .video-description-input {
    flex: 0.6;

    .textarea {
      @include sc(.6rem, #000);
      width: 100%;
      height: 100%;
      border: 1px solid #ccc;
      border-radius: 4px;
      padding: 0.5rem;
      resize: none;
      box-sizing: border-box;
    }
  }

  .video-description-input-suggest {
    flex: 0.4;
    padding: 0.5rem;

    .video-description-input-suggest-content {
      .van-row {
        margin: 0.5rem 0;

        .van-col {
          display: flex;
          justify-content: center;

          .van-button {
            width: 90%;
          }
        }
      }
    }
  }

  // 头部右侧“确认”：放开 HeaderTop 里固定 1.2rem 的圆形尺寸，文字不换行
  :deep(#head_top .head-right .actions-wrapper) {
    width: auto;
    min-width: 1.2rem;
    height: 1.2rem;
    padding: 0 0.45rem;
    border-radius: 0.6rem;
  }

  .confirm-text {
    color: #fff;
    font-size: 0.7rem;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
  }
}

.header_style {
  @include sc(.65rem, #333);
  line-height: 2rem;
}


</style>
