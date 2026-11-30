<template>
  <div class="album-description-container">
    <HeaderTop head-title="简介" go-back="true">
      <template #actions>
        <span class="confirm-text" @click="confirm">确认</span>
      </template>
    </HeaderTop>

    <div class="album-description-body">
      <!--简介编辑-->
      <section class="editor-card">
        <div class="card-head">
          <span class="card-head__title">简介</span>
          <span class="card-head__tip">已输入 {{ descLength }} 字</span>
        </div>
        <van-field
            v-model="draftAlbumInfo.description"
            type="textarea"
            rows="8"
            autosize
            placeholder="前150字为外显简介部分，建议将重要信息前置"
            class="desc-field"
        />
      </section>

      <!--快捷小标题-->
      <section class="suggest-card">
        <div class="card-head">
          <span class="card-head__title">快捷小标题</span>
          <span class="card-head__action" @click="insertAllHeadings">一键插入</span>
        </div>
        <div class="suggest-grid">
          <button type="button"
                  class="suggest-item"
                  v-for="heading in quickHeadings"
                  :key="heading"
                  @click="addText(heading)">
            <van-icon name="plus"/>{{ heading }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {Pages} from "@/router/pages.ts";
import {computed} from "vue";
import {useAlbumStore} from "@/stores/album_store.ts";

const router = useRouter();
const {draftAlbumInfo} = storeToRefs(useAlbumStore());

// 简介字数
const descLength = computed(() => (draftAlbumInfo.value.description || "").length);

// 快捷小标题
const quickHeadings = [
  "节目主题：",
  "适合谁听：",
  "书籍信息：",
  "内容重点：",
  "主播介绍：",
  "主播寄语：",
  "更新频率：",
  "适合人群：",
];

const confirm = () => {
  draftAlbumInfo.value.description = (draftAlbumInfo.value.description || "").trim();
  router.push({name: Pages.albumCreate,});
};

// 追加小标题：末尾已有内容时换行，避免出现空行堆积
const addText = (text: string) => {
  const current = (draftAlbumInfo.value.description || "").replace(/\s+$/, "");
  draftAlbumInfo.value.description = current ? current + "\n" + text : text;
};

// 一键插入全部小标题
const insertAllHeadings = () => {
  const current = (draftAlbumInfo.value.description || "").replace(/\s+$/, "");
  const block = quickHeadings.join("\n");
  draftAlbumInfo.value.description = current ? current + "\n" + block : block;
};
</script>

<style lang="scss" scoped>
.album-description-container {
  --ac-primary: #f75b52;
  --ac-text: #25272c;
  --ac-text-sub: #8a93a3;
  --ac-card-shadow: 0 0.1rem 0.6rem rgba(31, 51, 82, 0.06), 0 0.02rem 0.12rem rgba(31, 51, 82, 0.04);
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
  padding: 0 0 0;
  background-color: #f5f8fc;
  background-image:
          radial-gradient(120% 42% at 50% -6%, rgba(49, 144, 232, 0.16) 0%, rgba(49, 144, 232, 0) 72%),
          linear-gradient(180deg, #f4f8fd 0%, #f8fafd 46%, #f2f5fa 100%);
  background-repeat: no-repeat;
  color: var(--ac-text);
  overflow: hidden;

  :deep(#head_top) {
    flex: none;
  }

  .album-description-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.6rem 0.6rem calc(0.6rem + env(safe-area-inset-bottom));
  }

  .editor-card,
  .suggest-card {
    background-color: #fff;
    border-radius: $border-radius-mx;
    box-shadow: var(--ac-card-shadow);
    margin-bottom: 0.55rem;
    padding: 0 0.9rem 0.6rem;
    overflow: hidden;
  }

  .card-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.7rem 0 0.4rem;

    &__title {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--ac-text);
    }

    &__tip {
      font-size: 0.58rem;
      color: var(--ac-text-sub);
    }

    &__action {
      font-size: 0.58rem;
      color: var(--ac-primary);
      padding: 0.18rem 0.5rem;
      border-radius: 999px;
      background-color: rgba(247, 91, 82, 0.08);

      &:active {
        opacity: 0.7;
      }
    }
  }

  // 去掉 van-field 默认的单元格边框与内边距
  :deep(.desc-field) {
    padding: 0;
    background-color: transparent;

    &::after {
      display: none;
    }
  }

  :deep(.desc-field .van-field__control) {
    min-height: 9rem;
    padding: 0;
    font-size: 0.75rem;
    line-height: 1.75;
    color: var(--ac-text);
  }

  :deep(.desc-field .van-field__control::placeholder) {
    font-size: 0.62rem;
    color: #b9c1cd;
  }

  // 快捷小标题：两列胶囊按钮
  .suggest-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.45rem;
    padding: 0.1rem 0 0.2rem;
  }

  .suggest-item {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.22rem;
    height: 1.9rem;
    padding: 0 0.3rem;
    border: 1px solid #e8edf4;
    border-radius: 999px;
    background-color: #f5f7fb;
    font-size: 0.62rem;
    color: #5b6472;
    white-space: nowrap;
    transition: opacity $transition-time-fast;

    .van-icon {
      font-size: 0.55rem;
      color: var(--ac-primary);
    }

    &:active {
      opacity: 0.75;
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
</style>
