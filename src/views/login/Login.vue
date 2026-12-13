<template>
  <div class="login-page">
    <!-- 背景光晕 -->
    <span class="orb orb-brand"></span>
    <span class="orb orb-warm"></span>

    <div class="login-shell">
      <header class="brand">
        <div class="brand-logo">
          <van-icon name="volume-o"/>
        </div>
        <h1 class="brand-title">TcTalk</h1>
        <p class="brand-sub">听见更好的内容</p>
      </header>

      <section class="login-card">
        <div class="card-head">
          <h2>账号登录</h2>
          <p>未注册的手机号 / 邮箱登录后自动注册</p>
        </div>

        <div v-if="notice" class="notice-bar">
          <van-icon name="info-o"/>
          <span>{{ notice }}</span>
        </div>

        <form class="login-form" novalidate @submit.prevent="handleSubmit">
          <!-- 账号 -->
          <div class="form-item">
            <div class="field" :class="{ invalid: errors.account }">
              <van-icon name="user-o" class="field-icon"/>
              <input
                  ref="accountInputRef"
                  v-model.trim="account"
                  type="text"
                  name="username"
                  inputmode="email"
                  autocomplete="username"
                  autocapitalize="off"
                  spellcheck="false"
                  enterkeyhint="next"
                  placeholder="手机号 / 邮箱 / 用户名"
                  @input="errors.account = ''"
                  @blur="validateAccount"
                  @keydown.enter.prevent="focusPassword"
              />
              <button
                  v-if="account"
                  type="button"
                  class="field-clear"
                  aria-label="清空账号"
                  @click="account = ''"
              >
                <van-icon name="clear"/>
              </button>
            </div>
            <p v-if="errors.account" class="field-error">{{ errors.account }}</p>
          </div>

          <!-- 密码 -->
          <div class="form-item">
            <div class="field" :class="{ invalid: errors.password }">
              <van-icon name="lock" class="field-icon"/>
              <input
                  ref="passwordInputRef"
                  v-model="password"
                  :type="passwordVisible ? 'text' : 'password'"
                  name="password"
                  autocomplete="current-password"
                  enterkeyhint="next"
                  placeholder="请输入密码"
                  @input="errors.password = ''"
                  @blur="validatePassword"
                  @keydown.enter.prevent="focusCaptcha"
              />
              <button
                  type="button"
                  class="field-action"
                  :aria-label="passwordVisible ? '隐藏密码' : '显示密码'"
                  @click="passwordVisible = !passwordVisible"
              >
                <van-icon :name="passwordVisible ? 'closed-eye' : 'eye-o'"/>
              </button>
            </div>
            <p v-if="errors.password" class="field-error">{{ errors.password }}</p>
          </div>

          <!-- 图形验证码 -->
          <div class="form-item">
            <div class="captcha-row">
              <div class="field captcha-field" :class="{ invalid: errors.captcha }">
                <van-icon name="shield-o" class="field-icon"/>
                <input
                    ref="captchaInputRef"
                    v-model.trim="captcha"
                    type="text"
                    name="captcha"
                    inputmode="text"
                    autocomplete="off"
                    autocapitalize="characters"
                    spellcheck="false"
                    maxlength="4"
                    enterkeyhint="go"
                    placeholder="图形验证码"
                    @input="onCaptchaInput"
                    @blur="validateCaptcha"
                    @keydown.enter.prevent="handleSubmit"
                />
              </div>
              <button
                  type="button"
                  class="captcha-box"
                  :class="{ loading: captchaLoading }"
                  aria-label="点击刷新图形验证码"
                  @click="refreshCaptcha()"
              >
                <img v-if="captchaImageUrl && !captchaLoading" :src="captchaImageUrl" alt="图形验证码"/>
                <van-loading v-else-if="captchaLoading" size="16" color="#b9bec9"/>
                <span v-else class="captcha-retry">点击重试</span>
              </button>
            </div>
            <p v-if="errors.captcha" class="field-error">{{ errors.captcha }}</p>
          </div>

          <div class="form-meta">
            <label class="remember">
              <van-checkbox v-model="rememberAccount" icon-size="14px" checked-color="#ee5b3f"/>
              <span>记住账号</span>
            </label>
            <router-link class="forget" to="/forget">忘记密码？</router-link>
          </div>

          <button class="submit-btn" type="submit" :disabled="submitting">
            <van-loading v-if="submitting" size="16" color="#fff"/>
            <span>{{ submitting ? "登录中…" : "登 录" }}</span>
          </button>
        </form>
      </section>

      <p class="footer-tip">登录遇到问题？请联系客服或管理员重置账号</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import {onMounted, nextTick, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {useCaptcha, useLogin} from "@/api/login/login_api.ts";

const REMEMBER_KEY = "tctalk:login:account";

const account = ref("");
const password = ref("");
const captcha = ref("");
const passwordVisible = ref(false);
const rememberAccount = ref(true);
const submitting = ref(false);
const notice = ref("");
const captchaImageUrl = ref("");
const captchaUuid = ref("");
const captchaLoading = ref(false);
const accountInputRef = ref<HTMLInputElement | null>(null);
const passwordInputRef = ref<HTMLInputElement | null>(null);
const captchaInputRef = ref<HTMLInputElement | null>(null);

const errors = reactive({
  account: "",
  password: "",
  captcha: "",
});

const router = useRouter();
const route = useRoute();
const {setToken, clearToken, loadMemberInfo} = useProfileStore();

/** 加载图形验证码；失败时给出可点击重试的兜底 */
const refreshCaptcha = async () => {
  captchaLoading.value = true;
  try {
    const {uuid, image} = await useCaptcha();
    captchaUuid.value = uuid;
    captchaImageUrl.value = image;
  } catch (error) {
    captchaImageUrl.value = "";
  } finally {
    captchaLoading.value = false;
  }
};

/** 键盘录入：回车逐项前进，最后一项直接提交 */
const focusPassword = () => passwordInputRef.value?.focus();
const focusCaptcha = () => captchaInputRef.value?.focus();

const validateAccount = () => {
  if (!account.value) {
    errors.account = "请输入手机号、邮箱或用户名";
    return false;
  }
  errors.account = "";
  return true;
};

const validatePassword = () => {
  if (!password.value) {
    errors.password = "请输入密码";
    return false;
  }
  errors.password = "";
  return true;
};

const validateCaptcha = () => {
  if (!captcha.value) {
    errors.captcha = "请输入图形验证码";
    return false;
  }
  errors.captcha = "";
  return true;
};

/** 后端验证码为大写字母，输入时统一转大写 */
const onCaptchaInput = () => {
  captcha.value = captcha.value.toUpperCase();
  errors.captcha = "";
};

const validateAll = () => {
  // 三个都校验，一次把问题都标出来，避免逐项试错
  const accountOk = validateAccount();
  const passwordOk = validatePassword();
  const captchaOk = validateCaptcha();
  return accountOk && passwordOk && captchaOk;
};

const handleSubmit = async () => {
  if (submitting.value) return;
  if (!validateAll()) return;

  submitting.value = true;
  try {
    // 登录前清掉旧 token，避免脏登录态
    clearToken();
    const result = await useLogin(account.value, password.value, captchaUuid.value, captcha.value);

    if (result && String(result.code) === "200") {
      if (rememberAccount.value) {
        localStorage.setItem(REMEMBER_KEY, account.value);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
      setToken(result.data.token);
      loadMemberInfo();
      showToast({message: "登录成功", position: "top"});

      // 登录态失效被踢回登录页时带 redirect，登录后回到原页面
      const redirect = route.query.redirect;
      const target = typeof redirect === "string" && redirect.startsWith("/") ? redirect : "";
      if (target && !target.startsWith("/login")) {
        router.replace(target);
      } else {
        router.replace({name: Pages.recommend});
      }
      return;
    }

    // 账号 / 密码 / 验证码错误：提示并刷新验证码，避免旧码反复失败
    const message = (result as unknown as { message?: string })?.message;
    errors.captcha = message || "账号、密码或验证码不正确";
    captcha.value = "";
    await refreshCaptcha();
  } catch (error) {
    errors.captcha = "网络异常，请稍后重试";
    await refreshCaptcha();
  } finally {
    submitting.value = false;
  }
};

onMounted(async () => {
  // 因登录态过期被踢回登录页时，明确告诉用户原因
  if (route.query.reason === "expired") {
    notice.value = "登录状态已过期，请重新登录";
  }

  const savedAccount = localStorage.getItem(REMEMBER_KEY);
  if (savedAccount) {
    account.value = savedAccount;
    rememberAccount.value = true;
  }

  await refreshCaptcha();
  await nextTick();
  // 有记住的账号就直接聚焦到密码，减少一次点击
  if (!account.value) {
    accountInputRef.value?.focus();
  }
});
</script>

<style lang="scss" scoped>
.login-page {
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 32px 18px;
  overflow: hidden;
  background: linear-gradient(180deg, #fff7f5 0%, #f8f9fc 46%, #f1f3f8 100%);
}

/* 背景光晕，纯装饰 */
.orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(46px);
  pointer-events: none;
}

.orb-brand {
  top: -80px;
  left: -60px;
  width: 260px;
  height: 260px;
  background: rgba(255, 96, 52, 0.22);
}

.orb-warm {
  right: -70px;
  bottom: -90px;
  width: 300px;
  height: 300px;
  background: rgba(255, 137, 89, 0.18);
}

.login-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 400px;
}

.brand {
  margin-bottom: 20px;
  text-align: center;

  .brand-logo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    margin-bottom: 12px;
    color: #fff;
    font-size: 28px;
    background: linear-gradient(135deg, #ff7a45 0%, #d9432c 100%);
    border-radius: 18px;
    box-shadow: 0 10px 24px rgba(217, 67, 44, 0.24);
  }

  .brand-title {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.5px;
    color: #1f2329;
  }

  .brand-sub {
    margin: 6px 0 0;
    font-size: 12px;
    color: #9aa0aa;
    letter-spacing: 0.5px;
  }
}

.login-card {
  padding: 22px 20px 20px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 22px;
  box-shadow: 0 18px 44px rgba(17, 24, 39, 0.08), 0 2px 6px rgba(17, 24, 39, 0.03);
  backdrop-filter: blur(8px);
  animation: card-in 0.32s ease both;

  .card-head {
    margin-bottom: 16px;

    h2 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      color: #1f2329;
    }

    p {
      margin: 6px 0 0;
      font-size: 12px;
      color: #9aa0aa;
    }
  }
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.notice-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  padding: 8px 12px;
  font-size: 12px;
  color: #c2410c;
  background: #fff4ec;
  border: 1px solid #ffe2cf;
  border-radius: 10px;
}

.field {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  height: 48px;
  padding: 0 12px;
  background: #f6f7f9;
  border: 1px solid transparent;
  border-radius: 14px;
  transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;

  &:focus-within {
    background: #fff;
    border-color: #ffd4ca;
    box-shadow: 0 0 0 3px rgba(238, 91, 63, 0.1);
  }

  &.invalid {
    background: #fff8f7;
    border-color: #ffd4ca;
  }

  .field-icon {
    flex: none;
    font-size: 17px;
    color: #b6bbc6;
  }

  &:focus-within .field-icon {
    color: #ee5b3f;
  }

  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    /* 16px 起：iOS Safari 聚焦时不会自动放大页面 */
    font-size: 16px;
    color: #1f2329;
    background: transparent;
    border: 0;
    outline: none;
    -webkit-appearance: none;

    &::placeholder {
      font-size: 14px;
      color: #b0b5bf;
    }

    /* 浏览器自动填充时不改成蓝底 */
    &:-webkit-autofill {
      -webkit-box-shadow: 0 0 0 1000px #f6f7f9 inset;
      -webkit-text-fill-color: #1f2329;
    }
  }

  .field-clear,
  .field-action {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    margin-right: -4px;
    color: #9aa0aa;
    background: transparent;
    border: 0;
    border-radius: 50%;

    &:active {
      background: #f0f2f5;
    }
  }

  .field-action {
    font-size: 20px;
  }
}

.form-item + .form-item {
  margin-top: 12px;
}

.field-error {
  margin: 6px 2px 0;
  font-size: 12px;
  line-height: 16px;
  color: #f04438;
}

.captcha-row {
  display: flex;
  gap: 10px;

  .captcha-field {
    flex: 1;
    min-width: 0;
  }

  .captcha-box {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 112px;
    height: 48px;
    padding: 0;
    overflow: hidden;
    background: #fff;
    border: 1px solid #eef0f3;
    border-radius: 14px;

    &:active {
      border-color: #ffd4ca;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .captcha-retry {
      font-size: 12px;
      color: #b0b5bf;
    }
  }
}

.form-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
  font-size: 12px;

  .remember {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #8a9099;
  }

  .forget {
    color: #ee5b3f;
  }
}

.submit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 48px;
  margin-top: 18px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #fff;
  background: linear-gradient(135deg, #ee5b3f 0%, #d9432c 100%);
  border: 0;
  border-radius: 14px;
  box-shadow: 0 10px 22px rgba(217, 67, 44, 0.24);
  transition: transform 0.12s ease, box-shadow 0.12s ease, opacity 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.99);
    box-shadow: 0 6px 16px rgba(217, 67, 44, 0.2);
  }

  &:disabled {
    opacity: 0.7;
    box-shadow: none;
  }
}

.footer-tip {
  margin: 18px 0 0;
  font-size: 11px;
  color: #a9aeb8;
  text-align: center;
}
</style>
