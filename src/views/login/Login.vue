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

        <!-- 第三方登录：仅渲染后端已配置好的渠道，避免出现点了没反应的入口 -->
        <div v-if="oauthAvailable" class="oauth-block">
          <div class="oauth-divider"><span>其他登录方式</span></div>
          <div class="oauth-buttons">
            <button
                v-if="wechatProvider"
                type="button"
                class="oauth-btn wechat"
                :disabled="!!oauthLoading"
                @click="handleOAuthLogin(wechatProvider)"
            >
              <span class="oauth-badge">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9.2 4C5.2 4 2 6.6 2 9.8c0 1.8 1 3.4 2.6 4.5l-.6 2 2.3-1.2c.9.3 1.9.4 2.9.4h.5a6 6 0 0 1-.2-1.6c0-3.4 3.2-6.1 7.1-6.1h.6C16.4 5.6 13.1 4 9.2 4Zm-2.5 3.4a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Zm5 0a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z"/>
                  <path d="M22 13.8c0-2.7-2.6-4.9-5.9-4.9s-5.9 2.2-5.9 4.9 2.6 4.9 5.9 4.9c.7 0 1.4-.1 2-.3l1.9 1-.5-1.7c1.5-.9 2.5-2.3 2.5-3.9Zm-7.8-1.5a.8.8 0 1 1 0 1.5.8.8 0 0 1 0-1.5Zm3.9 0a.8.8 0 1 1 0 1.5.8.8 0 0 1 0-1.5Z"/>
                </svg>
              </span>
              <span>{{ oauthLoading ? "跳转中…" : (isInWechat ? "微信登录" : "微信扫码登录") }}</span>
            </button>

            <button
                v-if="oauthProviders.alipay"
                type="button"
                class="oauth-btn alipay"
                :disabled="!!oauthLoading"
                @click="handleOAuthLogin('alipay')"
            >
              <span class="oauth-badge">支</span>
              <span>{{ oauthLoading === "alipay" ? "跳转中…" : "支付宝登录" }}</span>
            </button>
          </div>
        </div>
      </section>

      <p class="footer-tip">登录遇到问题？请联系客服或管理员重置账号</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, nextTick, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {useCaptcha, useLogin} from "@/api/login/login_api.ts";
import {useOAuthAuthorizeUrl, useOAuthProviders, type OAuthProvider} from "@/api/login/oauth_api.ts";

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

// 第三方登录渠道可用性：由后端配置决定，未配置的渠道不渲染
const oauthProviders = reactive<Record<OAuthProvider, boolean>>({wechat: false, wechat_mp: false, alipay: false});
// 正在跳转的渠道，用于禁用按钮并给出"跳转中"反馈
const oauthLoading = ref<OAuthProvider | "">("");

// 微信内置浏览器走公众号网页授权（免扫码），普通浏览器走开放平台扫码。
// UA 只用来选入口，渠道是否真的可用仍以后端 /providers 为准。
const isInWechat = /MicroMessenger/i.test(navigator.userAgent);
const wechatProvider = computed<OAuthProvider | "">(() => {
  if (isInWechat) {
    return oauthProviders.wechat_mp ? "wechat_mp" : (oauthProviders.wechat ? "wechat" : "");
  }
  // 网页授权页在普通浏览器会被微信拒绝，所以外部只展示扫码入口
  return oauthProviders.wechat ? "wechat" : "";
});
const oauthAvailable = computed(() => Boolean(wechatProvider.value) || oauthProviders.alipay);

/**
 * 探测可用渠道。
 * 第三方登录属于增强能力：接口失败时静默降级为只用账号密码登录，不打扰用户。
 */
const loadOAuthProviders = async () => {
  try {
    const result = await useOAuthProviders();
    if (result && String(result.code) === "200" && result.data) {
      oauthProviders.wechat = Boolean(result.data.wechat);
      oauthProviders.wechat_mp = Boolean(result.data.wechat_mp);
      oauthProviders.alipay = Boolean(result.data.alipay);
    }
  } catch (error) {
    console.warn("获取第三方登录渠道失败", error);
  }
};

/**
 * 跳转渠道授权页。
 * 地址由后端生成（含 state 与回调），前端只负责导航，不接触任何渠道凭证。
 */
const handleOAuthLogin = async (provider: OAuthProvider) => {
  if (oauthLoading.value) return;
  oauthLoading.value = provider;
  // 成功跳转后页面即将卸载，不能让 finally 把按钮复位成可点，否则会重复发起授权
  let redirecting = false;
  try {
    const redirect = typeof route.query.redirect === "string" && route.query.redirect.startsWith("/")
        ? route.query.redirect
        : "";
    const result = await useOAuthAuthorizeUrl(provider, redirect);
    if (result && String(result.code) === "200" && result.data?.url) {
      redirecting = true;
      window.location.href = result.data.url;
      return;
    }
    showToast({message: result?.message || "该登录方式暂不可用", position: "top"});
  } catch (error: any) {
    showToast({message: error?.message || "网络异常，请稍后重试", position: "top"});
  } finally {
    if (!redirecting) {
      oauthLoading.value = "";
    }
  }
};

const router = useRouter();
const route = useRoute();
const {setToken, clearToken, loadMemberInfo, resetProfile} = useProfileStore();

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
    // 换账号登录：先清上一个账号的登录态与资料缓存，避免新账号显示旧头像/手机号
    clearToken();
    resetProfile();
    const result = await useLogin(account.value, password.value, captchaUuid.value, captcha.value);

    if (result && String(result.code) === "200") {
      if (rememberAccount.value) {
        localStorage.setItem(REMEMBER_KEY, account.value);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
      setToken(result.data.token);
      // 资料加载失败不阻断登录跳转；失败时页面显示空资料，不会回落到上一个账号的资料
      void loadMemberInfo().catch((error) => console.warn("加载会员信息失败", error));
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
  // 与验证码并行探测渠道，失败不影响主流程
  void loadOAuthProviders();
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

/* 第三方登录 */
.oauth-block {
  margin-top: 18px;
}

.oauth-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: #b0b5bf;

  &::before,
  &::after {
    flex: 1;
    height: 1px;
    content: "";
    background: #eef0f3;
  }
}

.oauth-buttons {
  display: grid;
  /* 只开一个渠道时按钮自动占满整行，不用留半个空位 */
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.oauth-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 10px;
  font-size: 14px;
  font-weight: 500;
  color: #3a3f47;
  background: #fff;
  border: 1px solid #eef0f3;
  border-radius: 14px;
  transition: border-color 0.16s ease, background 0.16s ease, transform 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.99);
    background: #fafbfc;
  }

  &:disabled {
    opacity: 0.6;
  }

  .oauth-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
    border-radius: 50%;
  }

  &.wechat {
    .oauth-badge {
      background: #22c55e;
    }

    svg {
      width: 15px;
      height: 15px;
    }

    path {
      fill: #fff;
    }
  }

  &.alipay {
    .oauth-badge {
      background: #1677ff;
    }
  }
}
</style>
