<template>
  <div class="album-description-container" :style="{'--desc-font': currentFontFamily}">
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
        <!--字体选择：每个按钮用自身字体预览-->
        <div class="font-picker">
          <span class="font-picker__label">字体</span>
          <div class="font-picker__list">
            <button type="button"
                    class="font-picker__item"
                    :class="{'font-picker__item--active': selectedFontKey === font.key}"
                    v-for="font in fontOptions"
                    :key="font.key"
                    @click="selectedFontKey = font.key">
              <span class="font-picker__sample" :style="{fontFamily: font.family}">字</span>
              <span class="font-picker__name">{{ font.name }}</span>
            </button>
          </div>
        </div>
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
import {backToAlbumForm} from "@/utils/album_form_nav.ts";
import {computed} from "vue";
import {useAlbumStore} from "@/stores/album_store.ts";
import {DESCRIPTION_FONTS, getDescriptionFontFamily} from "@/constants/description_fonts.ts";

const router = useRouter();
const {draftAlbumInfo} = storeToRefs(useAlbumStore());

// 简介字数
const descLength = computed(() => (draftAlbumInfo.value.description || "").length);

// 预置字体（编辑端与读者端共用），每个选项用自身字体渲染预览文字
const fontOptions = DESCRIPTION_FONTS;

// 当前选中的字体 key：草稿字段优先（编辑已有专辑时回填），缺省回退到系统字体
const selectedFontKey = computed({
  get: () => draftAlbumInfo.value.descriptionFont || 'system',
  set: (key: string) => {
    draftAlbumInfo.value.descriptionFont = key;
  },
});

// 当前选中的字体族，作为 CSS 变量注入到编辑区
const currentFontFamily = computed(() => getDescriptionFontFamily(selectedFontKey.value));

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
  // 退回原来那条表单记录，不要 push 新的 albumCreate（否则返回会再退回本页）
  backToAlbumForm(router);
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
  --ac-primary: #ee5b3f;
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
  // 这些子页是 position: fixed 铺满屏幕的，不吃 #app 的 padding-top（--st-top），
  // 必须自己让出状态栏：否则整条顶栏（返回 + 确认）会滑到系统状态栏底下被 #status-scrim 盖住，
  // 用户既看不到返回也看不到确认，等于卡死在这一页。
  padding: var(--st-top, 0px) 0 0;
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
    font-family: var(--desc-font);
    line-height: 1.75;
    color: var(--ac-text);
  }

  :deep(.desc-field .van-field__control::placeholder) {
    font-size: 0.62rem;
    color: #b9c1cd;
  }

  // 字体选择：横向可滚动的一排预览按钮
  .font-picker {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.3rem;
    padding-top: 0.6rem;
    border-top: 1px solid #eef1f6;

    &__label {
      flex: none;
      font-size: 0.62rem;
      color: var(--ac-text-sub);
    }

    &__list {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    &__item {
      flex: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.1rem;
      min-width: 2.5rem;
      height: 2.5rem;
      padding: 0 0.35rem;
      border: 1px solid #e8edf4;
      border-radius: $border-radius-mx;
      background-color: #f5f7fb;
      transition: border-color $transition-time-fast, background-color $transition-time-fast;

      &--active {
        border-color: var(--ac-primary);
        background-color: rgba(247, 91, 82, 0.06);
      }

      &:active {
        opacity: 0.75;
      }
    }

    &__sample {
      font-size: 1rem;
      line-height: 1;
      color: var(--ac-text);
    }

    &__name {
      font-size: 0.52rem;
      line-height: 1;
      color: var(--ac-text-sub);
    }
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
