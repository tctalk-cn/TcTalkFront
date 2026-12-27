<template>
  <div class="album-title-container">
    <HeaderTop head-title="标题" go-back='true'>
      <template #actions>
        <span class="confirm-text" :class="{ disabled: !(draftAlbumInfo.name || '').trim() }"
              @click="confirm">确认</span>
      </template>
    </HeaderTop>
    <section class="album-title-input">
      <div class="title-card">
        <van-field
            v-model="draftAlbumInfo.name"
            type="textarea"
            maxlength="200"
            show-word-limit
            placeholder="请输入标题，清晰的主题更容易被听到"
            class="title-field"
        />
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {useAlbumStore} from "@/stores/album_store.ts";
import {backToAlbumForm} from "@/utils/album_form_nav.ts";
import {showToast} from "vant";

const router = useRouter();
const {draftAlbumInfo} = storeToRefs(useAlbumStore());
const confirm = () => {
  if (!draftAlbumInfo.value.name.trim()) {
    showToast('标题不可以为空');
    return;
  }
  // 退回原来那条表单记录，不要 push 新的 albumCreate（否则返回会再退回本页）
  backToAlbumForm(router);
}
</script>

<style lang="scss" scoped>

.album-title-container {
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
  // fixed 全屏容器不吃 #app 的 padding-top（--st-top），必须自己让出状态栏，
  // 否则顶栏的返回箭头会被系统状态栏盖住，用户退不出这一页
  padding-top: var(--st-top, 0px);
  // 与创建专辑页、简介页统一的浅蓝白渐变底色
  background-color: #f5f8fc;
  background-image:
          radial-gradient(120% 42% at 50% -6%, rgba(49, 144, 232, 0.16) 0%, rgba(49, 144, 232, 0) 72%),
          linear-gradient(180deg, #f4f8fd 0%, #f8fafd 46%, #f2f5fa 100%);
  background-repeat: no-repeat;

  .album-title-input {
    flex: 1 !important;
    min-height: 0;
    padding: 0.55rem 0.6rem;
    overflow-y: auto;
  }

  // 标题输入卡片
  .title-card {
    padding: 0.7rem 0.75rem 0.5rem;
    background-color: #fff;
    border-radius: 0.6rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  }

  // 去掉 van-field 默认的 cell 边框与内边距
  :deep(.title-field) {
    padding: 0;
    background: transparent;

    &::after {
      display: none;
    }
  }

  :deep(.title-field .van-field__control) {
    min-height: 8.5rem;
    padding: 0;
    font-size: 0.8rem;
    line-height: 1.7;
    color: $text;
  }

  :deep(.title-field .van-field__control::placeholder) {
    font-size: 0.7rem;
    color: #c8c9cc;
  }

  :deep(.title-field .van-field__word-limit) {
    margin-top: 0.45rem;
    text-align: right;
    font-size: 0.55rem;
    color: $text-secondary;
  }

  // 头部右侧“确认”：放开固定 1.2rem 的圆形尺寸，文字不换行
  // 选择器带上 #head_top .head-right，才能盖过 HeaderTop 内部 #head_top .head-right .actions-wrapper 的优先级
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

  .disabled {
    color: #ccc;
    pointer-events: none;
  }

}


</style>
