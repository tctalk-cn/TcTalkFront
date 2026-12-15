<template>
  <div class="nickname-page">
    <HeaderTop head-title="修改昵称" go-back="true"/>

    <div class="nickname-body">
      <div class="nickname-head">
        <h2 class="nickname-head__title">设置你的昵称</h2>
        <p class="nickname-head__desc">5-24 个字符，展示在个人主页与作品评论区</p>
      </div>

      <div class="nickname-card" :class="{ 'is-invalid': showError && !canSubmit }">
        <input
            v-model="nicknameRef"
            class="nickname-card__input"
            type="text"
            maxlength="24"
            placeholder="请输入昵称"
            @input="onInput"
        />
        <span class="nickname-card__count">{{ nicknameRef.length }}/24</span>
      </div>

      <p v-if="showError && !canSubmit" class="nickname-tip nickname-tip--error">
        昵称长度在 5 到 24 位之间
      </p>

      <button class="nickname-submit" :class="{ 'is-active': canSubmit }" @click="changeNickname">
        确认修改
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {computed, ref} from "vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";
import {useProfileStore} from "@/stores/member_store.ts";

const profileStore = useProfileStore();
// memberInfo 需保持响应式引用，直接解构会丢掉 ref 后无法取 .value
const {resetNickname} = profileStore;
const {memberInfo} = storeToRefs(profileStore);

// 输入框初始值取原始资料；getNickname 带“未设置昵称”兜底文案，不能直接回填到输入框
const nicknameRef = ref(memberInfo.value?.nickname || "");
// 校验函数
const isValidLength = (val: string) => val.length >= 5 && val.length <= 24;
// 透明度按钮控制（computed 自动跟随）
const canSubmit = computed(() => isValidLength(nicknameRef.value));
// 显示提示文本颜色
const showError = ref(false);

// 路由
const router = useRouter();

// 输入时清除上一次的校验报错
const onInput = () => {
  showError.value = false;
};

// 提交修改
const changeNickname = () => {
  if (!canSubmit.value) {
    showError.value = true;
    return;
  }
  resetNickname(nicknameRef.value);
  router.go(-1);
};
</script>

<style lang="scss" scoped>
.nickname-page {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 202;
  background: $page-bg;
}

.nickname-body {
  padding: 0.6rem 0.5rem 0;
}

.nickname-head {
  padding: 0.2rem 0.1rem 0.5rem;

  &__title {
    @include sc(0.95rem, $ink-900);
    font-weight: 700;
  }

  &__desc {
    margin-top: 0.16rem;
    @include sc(0.55rem, $ink-500);
  }
}

.nickname-card {
  display: flex;
  align-items: center;
  background: $surface;
  border-radius: $border-radius-mx;
  padding: 0 0.5rem;
  border: 1px solid $line;
  box-shadow: 0 2px 10px rgba(20, 40, 70, 0.05);
  transition: border-color $transition-time-normal, box-shadow $transition-time-normal;

  &:focus-within {
    border-color: $brand-500;
    box-shadow: 0 4px 14px rgba(238, 91, 63, 0.12);
  }

  &.is-invalid {
    border-color: $danger;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 1.5rem;
    padding: 0.3rem 0;
    background: transparent;
    @include sc(0.7rem, $ink-900);

    &::placeholder {
      color: $ink-300;
    }
  }

  &__count {
    flex: none;
    margin-left: 0.3rem;
    @include sc(0.5rem, $ink-400);
  }
}

.nickname-tip {
  margin: 0.3rem 0.1rem 0;
  @include sc(0.55rem, $ink-500);

  &--error {
    color: $danger;
  }
}

.nickname-submit {
  display: block;
  width: 100%;
  margin-top: 0.8rem;
  height: 2rem;
  line-height: 2rem;
  border: none;
  border-radius: $border-radius-mx;
  background: $line-strong;
  @include sc(0.7rem, $fc);
  font-weight: 600;
  transition: opacity $transition-time-normal, background $transition-time-normal,
  box-shadow $transition-time-normal;

  &.is-active {
    background: $brand-gradient;
    box-shadow: 0 6px 16px rgba(238, 91, 63, 0.28);
  }

  &:active {
    opacity: 0.85;
  }
}
</style>
