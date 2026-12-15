<template>
  <div class="phone-page">
    <HeaderTop head-title="设置手机号" go-back="true"/>

    <div class="phone-body">
      <div class="phone-head">
        <h2 class="phone-head__title">设置手机号</h2>
        <p class="phone-head__desc">手机号将用于登录和身份验证，请输入 11 位大陆手机号</p>
      </div>

      <div class="phone-card" :class="{ 'is-invalid': showError && !isValid }">
        <input
            v-model="phone"
            class="phone-card__input"
            type="tel"
            maxlength="11"
            placeholder="请输入手机号"
            @input="onInput"
        />
        <span class="phone-card__count">{{ phone.length }}/11</span>
      </div>

      <p v-if="showError && !isValid" class="phone-tip phone-tip--error">
        请输入有效的 11 位手机号
      </p>

      <button class="phone-submit" :class="{ 'is-active': isValid }" @click="submitPhone">
        确认设置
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
const {resetPhone} = profileStore;
const {memberInfo} = storeToRefs(profileStore);

// 输入框初始值取当前已绑定手机号
const phone = ref(memberInfo.value?.phone || "");
// 大陆手机号校验：1 开头，第二位 3-9，共 11 位数字
const isValidPhone = (val: string) => /^1[3-9]\d{9}$/.test(val);
const isValid = computed(() => isValidPhone(phone.value));
const showError = ref(false);

const router = useRouter();

// 输入时清除上一次的校验报错
const onInput = () => {
  showError.value = false;
};

const submitPhone = async () => {
  if (!isValid.value) {
    showError.value = true;
    return;
  }
  await resetPhone(phone.value);
  router.go(-1);
};
</script>

<style lang="scss" scoped>
.phone-page {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 202;
  background: $page-bg;
}

.phone-body {
  padding: 0.6rem 0.5rem 0;
}

.phone-head {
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

.phone-card {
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

.phone-tip {
  margin: 0.3rem 0.1rem 0;
  @include sc(0.55rem, $ink-500);

  &--error {
    color: $danger;
  }
}

.phone-submit {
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
