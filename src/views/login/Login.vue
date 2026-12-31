<template>
  <div class="login-page">
    <!-- 背景光晕：纯装饰，营造"浅色分区 + 品牌色"的层次 -->
    <span class="orb orb-brand"></span>
    <span class="orb orb-warm"></span>

    <div class="login-shell">
      <header class="brand">
        <!-- 图标本身已经是"浅奶油底 + 橙色翻书声字标"，所以直接整枚展示，
             不再套橙色渐变底块；下面也不再重复写品名，只留 slogan -->
        <div class="brand-logo">
          <img class="brand-mark" :src="brandIcon" alt="翻书声"/>
        </div>
        <p class="brand-sub">听，也是一种读</p>
      </header>

      <section class="login-card">
        <!-- 登录 / 注册 分段切换：注册指"邮箱验证注册"，两条路径互不混淆 -->
        <div class="mode-tabs" role="tablist">
          <button
              type="button"
              role="tab"
              :aria-selected="mode === 'login'"
              :class="{ active: mode === 'login' }"
              @click="switchMode('login')"
          >
            登录
          </button>
          <button
              type="button"
              role="tab"
              :aria-selected="mode === 'register'"
              :class="{ active: mode === 'register' }"
              @click="switchMode('register')"
          >
            注册
          </button>
          <span class="tab-thumb" :class="{ right: mode === 'register' }"></span>
        </div>

        <div v-if="notice" class="notice-bar">
          <van-icon name="info-o"/>
          <span>{{ notice }}</span>
        </div>

        <!-- ============ 登录 ============ -->
        <form v-if="mode === 'login'" class="login-form" novalidate @submit.prevent="handleLogin">
          <div class="form-item">
            <div class="field" :class="{ invalid: errors.account }">
              <van-icon name="user-o" class="field-icon"/>
              <input
                  ref="accountInputRef"
                  v-model.trim="account"
                  type="text"
                  name="username"
                  inputmode="text"
                  autocomplete="username"
                  autocapitalize="off"
                  spellcheck="false"
                  enterkeyhint="next"
                  placeholder="用户名"
                  @input="errors.account = ''"
                  @blur="validateAccount"
                  @keydown.enter.prevent="focusPassword"
              />
              <button v-if="account" type="button" class="field-clear" aria-label="清空账号" @click="account = ''">
                <van-icon name="clear"/>
              </button>
            </div>
            <p v-if="errors.account" class="field-error">{{ errors.account }}</p>
          </div>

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
                    @keydown.enter.prevent="handleLogin"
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

        <!-- ============ 注册（必须邮箱验证；邮箱只做验证，登录名是自填的用户名） ============ -->
        <form v-else class="login-form" novalidate @submit.prevent="handleRegister">
          <div class="form-item">
            <div class="field" :class="{ invalid: errors.regUsername }">
              <van-icon name="user-o" class="field-icon"/>
              <input
                  ref="regUsernameInputRef"
                  v-model.trim="regUsername"
                  type="text"
                  name="username"
                  autocomplete="username"
                  autocapitalize="off"
                  spellcheck="false"
                  maxlength="20"
                  enterkeyhint="next"
                  placeholder="用户名（登录时使用）"
                  @input="errors.regUsername = ''"
                  @blur="validateRegUsername"
                  @keydown.enter.prevent="focusEmailInput"
              />
            </div>
            <p v-if="errors.regUsername" class="field-error">{{ errors.regUsername }}</p>
          </div>

          <div class="form-item">
            <div class="field" :class="{ invalid: errors.email }">
              <van-icon name="envelop-o" class="field-icon"/>
              <input
                  ref="emailInputRef"
                  v-model.trim="email"
                  type="email"
                  name="email"
                  inputmode="email"
                  autocomplete="email"
                  autocapitalize="off"
                  spellcheck="false"
                  enterkeyhint="next"
                  placeholder="邮箱（仅用于验证身份）"
                  @input="errors.email = ''"
                  @blur="validateEmail"
                  @keydown.enter.prevent="focusEmailCode"
              />
            </div>
            <p v-if="errors.email" class="field-error">{{ errors.email }}</p>
          </div>

          <div class="form-item">
            <div class="code-row">
              <div class="field code-field" :class="{ invalid: errors.emailCode }">
                <van-icon name="shield-o" class="field-icon"/>
                <input
                    ref="emailCodeInputRef"
                    v-model.trim="emailCode"
                    type="text"
                    name="emailCode"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxlength="6"
                    enterkeyhint="next"
                    placeholder="6 位邮箱验证码"
                    @input="onEmailCodeInput"
                    @keydown.enter.prevent="focusRegPassword"
                />
              </div>
              <button
                  type="button"
                  class="code-btn"
                  :disabled="codeSending || resendLeft > 0"
                  @click="handleSendCode"
              >
                {{ codeSending ? "发送中…" : (resendLeft > 0 ? `${resendLeft}s 后重发` : "获取验证码") }}
              </button>
            </div>
            <p v-if="errors.emailCode" class="field-error">{{ errors.emailCode }}</p>
            <p v-else-if="codeHint" class="field-hint">{{ codeHint }}</p>
          </div>

          <div class="form-item">
            <div class="field" :class="{ invalid: errors.regPassword }">
              <van-icon name="lock" class="field-icon"/>
              <input
                  ref="regPasswordInputRef"
                  v-model="regPassword"
                  :type="passwordVisible ? 'text' : 'password'"
                  name="newPassword"
                  autocomplete="new-password"
                  enterkeyhint="go"
                  placeholder="设置登录密码（至少 6 位）"
                  @input="errors.regPassword = ''"
                  @keydown.enter.prevent="handleRegister"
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
            <p v-if="errors.regPassword" class="field-error">{{ errors.regPassword }}</p>
          </div>

          <button class="submit-btn" type="submit" :disabled="registering">
            <van-loading v-if="registering" size="16" color="#fff"/>
            <span>{{ registering ? "注册中…" : "验证并注册" }}</span>
          </button>

          <p class="register-tip">
            新账号必须先通过邮箱验证；邮箱只用于验证身份，登录请使用你设置的用户名。验证码 {{ codeExpireText }} 分钟内有效。
          </p>
        </form>

        <!-- 第三方登录：仅渲染后端已配置好的渠道；微信与支付宝同级并列 -->
        <div v-if="wechatProvider || oauthProviders.alipay" class="oauth-block">
          <div class="oauth-divider"><span>其他登录方式</span></div>
          <div class="oauth-grid">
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
              <span>{{ oauthLoading === wechatProvider ? "跳转中…" : "微信登录" }}</span>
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
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import brandIcon from "@/assets/brand/brand-icon.png";
import {useProfileStore} from "@/stores/member_store.ts";
import {useCaptcha, useLogin} from "@/api/login/login_api.ts";
import {useEmailRegister, useSendEmailCode} from "@/api/login/email_api.ts";
import {useOAuthAuthorizeUrl, useOAuthProviders, type OAuthProvider} from "@/api/login/oauth_api.ts";

const REMEMBER_KEY = "tctalk:login:account";

/** 后端"账号未注册"的业务码：登录接口据此引导去邮箱验证注册 */
const CODE_NOT_REGISTERED = "1404";

const mode = ref<"login" | "register">("login");

// 登录表单
const account = ref("");
const password = ref("");
const captcha = ref("");
const passwordVisible = ref(false);
const rememberAccount = ref(true);

// 注册表单
const regUsername = ref("");
const email = ref("");
const emailCode = ref("");
const regPassword = ref("");

const submitting = ref(false);
const registering = ref(false);
const codeSending = ref(false);
// 重发倒计时：与后端 resend-interval-seconds 对齐，避免按钮可点但接口必然被限流
const resendLeft = ref(0);
const codeExpireSeconds = ref(300);
const codeHint = ref("");
let resendTimer: number | null = null;

const notice = ref("");
const captchaImageUrl = ref("");
const captchaUuid = ref("");
const captchaLoading = ref(false);
const accountInputRef = ref<HTMLInputElement | null>(null);
const passwordInputRef = ref<HTMLInputElement | null>(null);
const captchaInputRef = ref<HTMLInputElement | null>(null);
const emailInputRef = ref<HTMLInputElement | null>(null);
const regUsernameInputRef = ref<HTMLInputElement | null>(null);
const emailCodeInputRef = ref<HTMLInputElement | null>(null);
const regPasswordInputRef = ref<HTMLInputElement | null>(null);

const errors = reactive({
  account: "",
  password: "",
  captcha: "",
  regUsername: "",
  email: "",
  emailCode: "",
  regPassword: "",
});

// 第三方登录渠道可用性：由后端配置决定（微信在未接真实开放平台时以后端 mock 模式提供）
const oauthProviders = reactive<Record<OAuthProvider, boolean>>({wechat: false, wechat_mp: false, alipay: false});
const oauthLoading = ref<OAuthProvider | "">("");

// 微信内置浏览器走公众号网页授权（免扫码），普通浏览器走扫码/模拟扫码页。
// UA 只用来选入口，渠道是否真的可用仍以后端 /providers 为准。
const isInWechat = /MicroMessenger/i.test(navigator.userAgent);
const wechatProvider = computed<OAuthProvider | "">(() => {
  if (isInWechat) {
    return oauthProviders.wechat_mp ? "wechat_mp" : (oauthProviders.wechat ? "wechat" : "");
  }
  return oauthProviders.wechat ? "wechat" : "";
});

const codeExpireText = computed(() => Math.max(1, Math.round(codeExpireSeconds.value / 60)));

const router = useRouter();
const route = useRoute();
const {setToken, clearToken, loadMemberInfo, resetProfile} = useProfileStore();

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

/** 切换登录/注册：清掉上一模式的提示与错误，避免文案串台 */
const switchMode = (next: "login" | "register") => {
  if (mode.value === next) return;
  mode.value = next;
  notice.value = "";
  codeHint.value = "";
  Object.keys(errors).forEach((key) => {
    (errors as Record<string, string>)[key] = "";
  });
  void nextTick(() => {
    if (next === "register" && !email.value) {
      // 登录失败转注册时若账号本身就是邮箱，直接带过去，少输一次
      if (account.value.includes("@")) {
        email.value = account.value;
      }
      (email.value ? emailCodeInputRef.value : emailInputRef.value)?.focus();
    } else if (next === "login") {
      (account.value ? passwordInputRef.value : accountInputRef.value)?.focus();
    }
  });
};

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

const focusPassword = () => passwordInputRef.value?.focus();
const focusCaptcha = () => captchaInputRef.value?.focus();
const focusEmailInput = () => emailInputRef.value?.focus();
const focusEmailCode = () => emailCodeInputRef.value?.focus();
const focusRegPassword = () => regPasswordInputRef.value?.focus();

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
/** 用户名：中文 / 字母 / 数字 / 下划线 / 短横线，2-20 位；与后端校验保持一致 */
const USERNAME_PATTERN = /^[\u4e00-\u9fa5A-Za-z0-9_-]{2,20}$/;

const validateAccount = () => {
  if (!account.value) {
    errors.account = "请输入用户名";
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

const validateRegUsername = () => {
  if (!regUsername.value) {
    errors.regUsername = "请输入用户名";
    return false;
  }
  if (!USERNAME_PATTERN.test(regUsername.value)) {
    // 邮箱不能当用户名：提示里明确写出可用字符，减少用户反复试错
    errors.regUsername = regUsername.value.includes("@")
        ? "用户名不能是邮箱，请另起一个用户名"
        : "2-20 位，可用中文、字母、数字、下划线或短横线";
    return false;
  }
  errors.regUsername = "";
  return true;
};

const validateEmail = () => {  if (!email.value) {
    errors.email = "请输入邮箱";
    return false;
  }
  if (!EMAIL_PATTERN.test(email.value)) {
    errors.email = "邮箱格式不正确";
    return false;
  }
  errors.email = "";
  return true;
};

const validateEmailCode = () => {
  if (!emailCode.value) {
    errors.emailCode = "请输入邮箱验证码";
    return false;
  }
  if (!/^\d{6}$/.test(emailCode.value)) {
    errors.emailCode = "验证码为 6 位数字";
    return false;
  }
  errors.emailCode = "";
  return true;
};

const validateRegPassword = () => {
  if (!regPassword.value) {
    errors.regPassword = "请设置密码";
    return false;
  }
  if (regPassword.value.length < 6) {
    errors.regPassword = "密码长度不能少于 6 位";
    return false;
  }
  errors.regPassword = "";
  return true;
};

/** 后端验证码为大写字母，输入时统一转大写 */
const onCaptchaInput = () => {
  captcha.value = captcha.value.toUpperCase();
  errors.captcha = "";
};

/** 邮箱验证码只保留数字，避免粘贴整段文字时带上空格 */
const onEmailCodeInput = () => {
  emailCode.value = emailCode.value.replace(/\D/g, "").slice(0, 6);
  errors.emailCode = "";
};

/** 启动重发倒计时；页面卸载时会被清理，避免定时器泄漏 */
const startResendCountdown = (seconds: number) => {
  resendLeft.value = Math.max(0, Math.floor(seconds));
  if (resendTimer !== null) {
    window.clearInterval(resendTimer);
  }
  resendTimer = window.setInterval(() => {
    resendLeft.value -= 1;
    if (resendLeft.value <= 0 && resendTimer !== null) {
      window.clearInterval(resendTimer);
      resendTimer = null;
    }
  }, 1000);
};

/**
 * 发送注册验证码。
 * 本地演示模式下后端没配 SMTP 会把验证码回传（devCode），这里直接帮用户填好并提示，
 * 省掉"去翻服务端日志"这一步；真实发信时 devCode 为空，不影响线上行为。
 */
const handleSendCode = async () => {
  if (codeSending.value || resendLeft.value > 0) return;
  if (!validateEmail()) return;
  codeSending.value = true;
  try {
    const result = await useSendEmailCode(email.value, "register");
    if (result && String(result.code) === "200" && result.data) {
      codeExpireSeconds.value = Number(result.data.expireSeconds) || 300;
      startResendCountdown(Number(result.data.resendSeconds) || 60);
      if (result.data.devCode) {
        emailCode.value = result.data.devCode;
        codeHint.value = `本地演示模式：验证码 ${result.data.devCode} 已自动填入`;
      } else if (result.data.mailSent) {
        codeHint.value = `验证码已发送到 ${result.data.maskedEmail}，请查收邮件`;
      } else {
        codeHint.value = "邮件服务未配置，验证码请查看服务端日志";
      }
      showToast({message: "验证码已发送", position: "top"});
      void nextTick(() => emailCodeInputRef.value?.focus());
    } else {
      showToast({message: result?.message || "验证码发送失败", position: "top"});
    }
  } catch (error: any) {
    showToast({message: error?.message || "网络异常，请稍后重试", position: "top"});
  } finally {
    codeSending.value = false;
  }
};

/** 登录成功后的统一收尾：写登录态、回填记住的账号、按 redirect 跳转 */
const finishLogin = (token: string, message: string, loginAccount?: string) => {
  const accountToRemember = loginAccount || account.value;
  if (rememberAccount.value && accountToRemember) {
    // 记住的是登录用户名（注册成功后把用户名回填到登录框，下次直接输密码即可）
    localStorage.setItem(REMEMBER_KEY, accountToRemember);
  }
  setToken(token);
  // 资料加载失败不阻断登录跳转；失败时页面显示空资料，不会回落到上一个账号的资料
  void loadMemberInfo().catch((error) => console.warn("加载会员信息失败", error));
  showToast({message, position: "top"});

  const redirect = route.query.redirect;
  const target = typeof redirect === "string" && redirect.startsWith("/") ? redirect : "";
  if (target && !target.startsWith("/login")) {
    router.replace(target);
  } else {
    router.replace({name: Pages.recommend});
  }
};

const handleLogin = async () => {
  if (submitting.value) return;
  // 三个都校验，一次把问题都标出来，避免逐项试错
  const ok = validateAccount() && validatePassword() && validateCaptcha();
  if (!ok) return;

  submitting.value = true;
  try {
    // 换账号登录：先清上一个账号的登录态与资料缓存，避免新账号显示旧头像/手机号
    clearToken();
    resetProfile();
    const result = await useLogin(account.value, password.value, captchaUuid.value, captcha.value);
    const resultCode = result ? String(result.code) : "";

    if (resultCode === "200") {
      finishLogin(result.data.token, "登录成功");
      return;
    }

    if (resultCode === CODE_NOT_REGISTERED) {
      // 新账号不再"登录即建号"：引导到注册页完成邮箱验证；输的账号直接带过去当用户名
      mode.value = "register";
      const typedIsEmail = account.value.includes("@");
      regUsername.value = typedIsEmail ? "" : account.value;
      email.value = typedIsEmail ? account.value : "";
      notice.value = "该账号尚未注册，请先完成邮箱验证注册";
      await nextTick();
      if (typedIsEmail) {
        emailInputRef.value?.focus();
      } else if (regUsername.value) {
        emailInputRef.value?.focus();
      } else {
        regUsernameInputRef.value?.focus();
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

const handleRegister = async () => {
  if (registering.value) return;
  const ok = validateRegUsername() && validateEmail() && validateEmailCode() && validateRegPassword();
  if (!ok) return;

  registering.value = true;
  try {
    clearToken();
    resetProfile();
    const inviteCode = typeof route.query.inviteCode === "string" && route.query.inviteCode.trim()
      ? route.query.inviteCode.trim()
      : undefined;
    const result = await useEmailRegister({
      username: regUsername.value,
      email: email.value,
      code: emailCode.value,
      password: regPassword.value,
      inviteCode,
    });
    if (result && String(result.code) === "200" && result.data?.token) {
      // 注册即登录：后端已签发 token，不用再跑一次登录接口；记住的是用户名，不是邮箱
      finishLogin(result.data.token, "注册成功，已为你登录", result.data.username || regUsername.value);
      return;
    }
    const message = (result as unknown as { message?: string })?.message;
    if (message && message.includes("用户名")) {
      // 用户名被占用/格式不合法：错误挂在用户名字段下，用户才知道改哪
      errors.regUsername = message;
      void nextTick(() => regUsernameInputRef.value?.focus());
      return;
    }
    errors.emailCode = message || "注册失败，请稍后重试";
    if (message && message.includes("邮箱")) {
      // 邮箱已被占用：提示直接去登录，不留在注册页反复点
      errors.email = message;
    }
  } catch (error: any) {
    errors.emailCode = error?.message || "网络异常，请稍后重试";
  } finally {
    registering.value = false;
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
  if (account.value) {
    passwordInputRef.value?.focus();
  } else {
    accountInputRef.value?.focus();
  }
});

onBeforeUnmount(() => {
  if (resendTimer !== null) {
    window.clearInterval(resendTimer);
    resendTimer = null;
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
  padding: 28px 18px;
  /* 只裁横向：小屏（如 iPhone SE）内容比视口高时要能纵向滚动，不能把注册表单裁掉 */
  overflow-x: hidden;
  background: linear-gradient(180deg, #fff8f5 0%, #f7f9fc 44%, #eef1f7 100%);
}

/* 背景光晕，纯装饰：制造"浅色分区"的呼吸感 */
.orb {
  position: fixed;
  border-radius: 50%;
  filter: blur(48px);
  pointer-events: none;
}

.orb-brand {
  top: -90px;
  left: -70px;
  width: 270px;
  height: 270px;
  background: rgba(255, 96, 52, 0.2);
}

.orb-warm {
  right: -80px;
  bottom: -100px;
  width: 310px;
  height: 310px;
  background: rgba(255, 137, 89, 0.16);
}

.login-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 404px;
}

.brand {
  margin-bottom: 18px;
  text-align: center;

  .brand-logo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 112px;
    height: 112px;
    margin-bottom: 12px;
    /* 图标自带奶油底，外层不再叠橙色渐变，避免"重色块" */
    background: transparent;
    border-radius: 28px;
    box-shadow: 0 12px 26px rgba(213, 106, 74, 0.18);
    overflow: hidden;

    // 整枚图标入图（浅底 + 橙字），必须铺满容器，否则 img 会按原始尺寸撑爆圆角块
    .brand-mark {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  .brand-title {
    margin: 0;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: 0.5px;
    color: #1f2329;
  }

  .brand-sub {
    margin: 2px 0 0;
    font-size: 13px;
    color: #9aa0aa;
    letter-spacing: 0.5px;
  }
}

.login-card {
  padding: 18px 20px 20px;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 22px;
  box-shadow: 0 18px 44px rgba(17, 24, 39, 0.07), 0 2px 6px rgba(17, 24, 39, 0.03);
  backdrop-filter: blur(8px);
  animation: card-in 0.3s ease both;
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

/* 登录/注册分段控件：滑块用 transform 过渡，避免布局抖动 */
.mode-tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  margin-bottom: 16px;
  background: #f3f5f8;
  border-radius: 14px;

  button {
    position: relative;
    z-index: 1;
    height: 36px;
    font-size: 14px;
    font-weight: 500;
    color: #8a9099;
    background: transparent;
    border: 0;
    border-radius: 11px;
    transition: color 0.18s ease;

    &.active {
      color: #1f2329;
      font-weight: 600;
    }
  }

  .tab-thumb {
    position: absolute;
    top: 4px;
    left: 4px;
    width: calc(50% - 4px);
    height: 36px;
    background: #fff;
    border-radius: 11px;
    box-shadow: 0 2px 8px rgba(17, 24, 39, 0.07);
    transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1);

    &.right {
      transform: translateX(100%);
    }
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

.oauth-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px 0 2px;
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

.field-hint {
  margin: 6px 2px 0;
  font-size: 12px;
  line-height: 16px;
  color: #0f9d58;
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

/* 邮箱验证码行：输入框 + 发送按钮 */
.code-row {
  display: flex;
  gap: 10px;

  .code-field {
    flex: 1;
    min-width: 0;
  }

  .code-btn {
    flex: none;
    width: 110px;
    height: 48px;
    font-size: 13px;
    font-weight: 500;
    color: #ee5b3f;
    background: #fff5f2;
    border: 1px solid #ffe0d7;
    border-radius: 14px;
    transition: opacity 0.16s ease, background 0.16s ease;

    &:active:not(:disabled) {
      background: #ffeee8;
    }

    &:disabled {
      color: #b0b5bf;
      background: #f6f7f9;
      border-color: #eef0f3;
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
  box-shadow: 0 10px 22px rgba(217, 67, 44, 0.22);
  transition: transform 0.12s ease, box-shadow 0.12s ease, opacity 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.99);
    box-shadow: 0 6px 16px rgba(217, 67, 44, 0.18);
  }

  &:disabled {
    opacity: 0.7;
    box-shadow: none;
  }
}

.register-tip {
  margin: 12px 2px 0;
  font-size: 11px;
  line-height: 17px;
  color: #a9aeb8;
}

/* 第三方入口改为与支付宝同级并列：两列等宽，视觉权重一致 */
.oauth-block {
  margin-top: 16px;
}

.oauth-grid {
  /* 用 grid 保证微信 / 支付宝两列严格等宽；只有一个渠道时自动铺满一行 */
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.oauth-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  box-sizing: border-box;
  height: 44px;
  padding: 0 8px;
  font-size: 13px;
  font-weight: 500;
  color: #3a3f47;
  white-space: nowrap;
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
    flex: none;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    line-height: 1;
    border-radius: 50%;

    svg {
      width: 13px;
      height: 13px;
    }

    path {
      fill: #fff;
    }
  }

  &.wechat {
    .oauth-badge {
      background: #07c160;
    }
  }

  &.alipay {
    .oauth-badge {
      background: #1677ff;
    }
  }
}

.footer-tip {
  margin: 16px 0 0;
  font-size: 11px;
  color: #a9aeb8;
  text-align: center;
}
</style>
