<template>
  <div class="bind-page">
    <span class="orb orb-brand"></span>
    <span class="orb orb-green"></span>

    <div class="bind-shell">
      <header class="brand">
        <div class="brand-logo">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9.2 4C5.2 4 2 6.6 2 9.8c0 1.8 1 3.4 2.6 4.5l-.6 2 2.3-1.2c.9.3 1.9.4 2.9.4h.5a6 6 0 0 1-.2-1.6c0-3.4 3.2-6.1 7.1-6.1h.6C16.4 5.6 13.1 4 9.2 4Zm-2.5 3.4a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Zm5 0a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z"/>
            <path d="M22 13.8c0-2.7-2.6-4.9-5.9-4.9s-5.9 2.2-5.9 4.9 2.6 4.9 5.9 4.9c.7 0 1.4-.1 2-.3l1.9 1-.5-1.7c1.5-.9 2.5-2.3 2.5-3.9Zm-7.8-1.5a.8.8 0 1 1 0 1.5.8.8 0 0 1 0-1.5Zm3.9 0a.8.8 0 1 1 0 1.5.8.8 0 0 1 0-1.5Z"/>
          </svg>
        </div>
        <h1 class="brand-title">首次登录，验证你的邮箱</h1>
        <p class="brand-sub">
          已完成{{ providerLabel }}授权{{ nickname ? `（${nickname}）` : "" }}，再验证一次邮箱即可创建并登录
        </p>      </header>

      <section class="bind-card">
        <div v-if="errorMessage" class="error-block">
          <van-icon name="warning-o"/>
          <span>{{ errorMessage }}</span>
        </div>

        <!-- 凭证缺失/失效时不给表单，避免用户白填一遍 -->
        <template v-if="!ticket">
          <p class="empty-tip">登录信息已失效，请重新发起{{ providerLabel }}登录。</p>
          <button class="primary-btn" type="button" @click="goLogin">返回登录页</button>
        </template>

        <form v-else class="bind-form" novalidate @submit.prevent="handleSubmit">
          <div class="form-item">
            <div class="field" :class="{ invalid: errors.username }">
              <van-icon name="user-o" class="field-icon"/>
              <input
                  ref="usernameInputRef"
                  v-model.trim="username"
                  type="text"
                  name="username"
                  autocomplete="username"
                  autocapitalize="off"
                  spellcheck="false"
                  maxlength="20"
                  enterkeyhint="next"
                  placeholder="用户名（登录时使用）"
                  @input="errors.username = ''"
                  @blur="validateUsername"
                  @keydown.enter.prevent="focusEmail"
              />
            </div>
            <p v-if="errors.username" class="field-error">{{ errors.username }}</p>
            <p v-else class="field-tip">邮箱只是验证身份，登录用这里设置的用户名</p>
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
                  @keydown.enter.prevent="focusCode"
              />
            </div>
            <p v-if="errors.email" class="field-error">{{ errors.email }}</p>
            <p v-else class="field-tip">该邮箱已注册过？验证通过后会把{{ providerLabel }}直接绑到原账号上</p>
          </div>

          <div class="form-item">
            <div class="code-row">
              <div class="field code-field" :class="{ invalid: errors.code }">
                <van-icon name="shield-o" class="field-icon"/>
                <input
                    ref="codeInputRef"
                    v-model.trim="code"
                    type="text"
                    name="code"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxlength="6"
                    enterkeyhint="next"
                    placeholder="6 位邮箱验证码"
                    @input="onCodeInput"
                    @keydown.enter.prevent="focusPassword"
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
            <p v-if="errors.code" class="field-error">{{ errors.code }}</p>
            <p v-else-if="codeHint" class="field-hint">{{ codeHint }}</p>
          </div>

          <div class="form-item">
            <div class="field" :class="{ invalid: errors.password }">
              <van-icon name="lock" class="field-icon"/>
              <input
                  ref="passwordInputRef"
                  v-model="password"
                  type="password"
                  name="newPassword"
                  autocomplete="new-password"
                  enterkeyhint="go"
                  placeholder="设置密码（可留空，留空则仅用微信登录）"
                  @input="errors.password = ''"
                  @keydown.enter.prevent="handleSubmit"
              />
            </div>
            <p v-if="errors.password" class="field-error">{{ errors.password }}</p>
          </div>

          <button class="primary-btn" type="submit" :disabled="submitting">
            <van-loading v-if="submitting" size="16" color="#fff"/>
            <span>{{ submitting ? "注册中…" : "验证并登录" }}</span>
          </button>

          <p class="switch-tip">
            已有其他账号？
            <a @click="goLogin">返回登录页</a>
          </p>
        </form>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {useOAuthBindEmail, useSendEmailCode} from "@/api/login/email_api.ts";

/**
 * 第三方首登落地页：渠道已确认"你是谁"，但按产品口径首注必须过邮箱验证，
 * 所以这一步既完成验证，也决定是"新建账号"还是"绑定到已有邮箱账号"。
 */
const route = useRoute();
const router = useRouter();
const {setToken, clearToken, loadMemberInfo, resetProfile} = useProfileStore();

// 凭证由后端回调 302 带过来，一次性且短时效；前端只做透传，不解析内容
const ticket = ref(typeof route.query.ticket === "string" ? route.query.ticket : "");
const provider = ref(typeof route.query.provider === "string" ? route.query.provider : "wechat");
const nickname = ref(typeof route.query.nickname === "string" ? route.query.nickname : "");

const providerLabel = computed(() => {
  if (provider.value === "alipay") return "支付宝";
  if (provider.value === "wechat_mp") return "微信";
  return "微信";
});

const username = ref("");
const email = ref("");
const code = ref("");
const password = ref("");

const submitting = ref(false);
const codeSending = ref(false);
const resendLeft = ref(0);
const codeHint = ref("");
const errorMessage = ref("");
let resendTimer: number | null = null;

const usernameInputRef = ref<HTMLInputElement | null>(null);
const emailInputRef = ref<HTMLInputElement | null>(null);
const codeInputRef = ref<HTMLInputElement | null>(null);
const passwordInputRef = ref<HTMLInputElement | null>(null);

const errors = reactive({username: "", email: "", code: "", password: ""});

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
/** 用户名规则与登录页/后端保持一致：中文、字母、数字、下划线、短横线，2-20 位 */
const USERNAME_PATTERN = /^[\u4e00-\u9fa5A-Za-z0-9_-]{2,20}$/;

const focusEmail = () => emailInputRef.value?.focus();
const focusCode = () => codeInputRef.value?.focus();
const focusPassword = () => passwordInputRef.value?.focus();

const validateUsername = () => {
  if (!username.value) {
    errors.username = "请输入用户名";
    return false;
  }
  if (!USERNAME_PATTERN.test(username.value)) {
    errors.username = username.value.includes("@")
        ? "用户名不能是邮箱，请另起一个用户名"
        : "2-20 位，可用中文、字母、数字、下划线或短横线";
    return false;
  }
  errors.username = "";
  return true;
};

const validateEmail = () => {
  if (!email.value) {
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

const onCodeInput = () => {
  code.value = code.value.replace(/\D/g, "").slice(0, 6);
  errors.code = "";
};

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

const handleSendCode = async () => {
  if (codeSending.value || resendLeft.value > 0) return;
  if (!validateEmail()) return;
  codeSending.value = true;
  try {
    // scene=bind：允许给"已注册邮箱"发码（老用户确认本人后绑定微信），与注册场景口径不同
    const result = await useSendEmailCode(email.value, "bind");
    if (result && String(result.code) === "200" && result.data) {
      startResendCountdown(Number(result.data.resendSeconds) || 60);
      if (result.data.devCode) {
        code.value = result.data.devCode;
        codeHint.value = `本地演示模式：验证码 ${result.data.devCode} 已自动填入`;
      } else if (result.data.mailSent) {
        codeHint.value = `验证码已发送到 ${result.data.maskedEmail}`;
      } else {
        codeHint.value = "邮件服务未配置，验证码请查看服务端日志";
      }
      showToast({message: "验证码已发送", position: "top"});
      void nextTick(() => codeInputRef.value?.focus());
    } else {
      errorMessage.value = result?.message || "验证码发送失败";
    }
  } catch (error: any) {
    errorMessage.value = error?.message || "网络异常，请稍后重试";
  } finally {
    codeSending.value = false;
  }
};

const goLogin = () => {
  router.replace({name: Pages.login});
};

const handleSubmit = async () => {
  if (submitting.value) return;
  const usernameOk = validateUsername();
  const emailOk = validateEmail();
  if (!code.value || !/^\d{6}$/.test(code.value)) {
    errors.code = "请输入 6 位邮箱验证码";
  }
  if (password.value && password.value.length < 6) {
    errors.password = "密码长度不能少于 6 位";
  }
  if (!usernameOk || !emailOk || errors.code || errors.password) return;

  submitting.value = true;
  errorMessage.value = "";
  try {
    clearToken();
    resetProfile();
    const result = await useOAuthBindEmail({
      ticket: ticket.value,
      // 邮箱已绑过账号时后端会忽略 username，直接绑到原账号，所以这里始终传也不会误建号
      username: username.value,
      email: email.value,
      code: code.value,
      // 密码留空交给后端落随机占位：用户后续可在设置里补，不影响本次登录
      password: password.value || undefined,
      nickname: nickname.value || undefined,
    });
    if (result && String(result.code) === "200" && result.data?.token) {
      setToken(result.data.token);
      void loadMemberInfo().catch((error) => console.warn("加载会员信息失败", error));
      showToast({message: "注册成功，已为你登录", position: "top"});
      // 与账号登录保持同口径：优先回到业务页，否则进推荐页
      const redirect = route.query.redirect;
      const target = typeof redirect === "string" && redirect.startsWith("/") ? redirect : "";
      window.setTimeout(() => {
        router.replace(target && !target.startsWith("/login") ? target : {name: Pages.recommend});
      }, 500);
      return;
    }
    errorMessage.value = result?.message || "注册失败，请稍后重试";
  } catch (error: any) {
    errorMessage.value = error?.message || "网络异常，请稍后重试";
  } finally {
    submitting.value = false;
  }
};

onMounted(async () => {
  if (!ticket.value) {
    errorMessage.value = "登录信息不完整，请重新发起登录";
    return;
  }
  await nextTick();
  // 首注要用户自己起名，所以默认聚焦用户名而不是邮箱
  usernameInputRef.value?.focus();
});

onBeforeUnmount(() => {
  if (resendTimer !== null) {
    window.clearInterval(resendTimer);
    resendTimer = null;
  }
});
</script>

<style lang="scss" scoped>
.bind-page {
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 28px 18px;
  /* 只裁横向：小屏内容更高时要能纵向滚动，避免"验证并登录"按钮被裁掉 */
  overflow-x: hidden;
  background: linear-gradient(180deg, #f3fdf7 0%, #f7f9fc 48%, #eef1f7 100%);
}

.orb {
  position: fixed;
  border-radius: 50%;
  filter: blur(48px);
  pointer-events: none;
}

.orb-brand {
  top: -90px;
  left: -70px;
  width: 260px;
  height: 260px;
  background: rgba(23, 206, 108, 0.18);
}

.orb-green {
  right: -80px;
  bottom: -100px;
  width: 300px;
  height: 300px;
  background: rgba(255, 137, 89, 0.14);
}

.bind-shell {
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
    width: 54px;
    height: 54px;
    margin-bottom: 10px;
    color: #fff;
    background: linear-gradient(135deg, #17ce6c 0%, #07a551 100%);
    border-radius: 17px;
    box-shadow: 0 10px 24px rgba(7, 165, 81, 0.22);

    svg {
      width: 28px;
      height: 28px;
    }

    path {
      fill: #fff;
    }
  }

  .brand-title {
    margin: 0;
    font-size: 19px;
    font-weight: 700;
    color: #1f2329;
  }

  .brand-sub {
    margin: 6px 0 0;
    padding: 0 8px;
    font-size: 12px;
    line-height: 18px;
    color: #9aa0aa;
  }
}

.bind-card {
  padding: 20px;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 22px;
  box-shadow: 0 18px 44px rgba(17, 24, 39, 0.07), 0 2px 6px rgba(17, 24, 39, 0.03);
  backdrop-filter: blur(8px);
}

.error-block {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 12px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 17px;
  color: #c2410c;
  background: #fff4ec;
  border: 1px solid #ffe2cf;
  border-radius: 10px;
}

.empty-tip {
  margin: 0 0 4px;
  font-size: 13px;
  line-height: 20px;
  color: #8a9099;
  text-align: center;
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
    border-color: #b7ebcd;
    box-shadow: 0 0 0 3px rgba(23, 206, 108, 0.1);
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
    color: #07a551;
  }

  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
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

.field-tip {
  margin: 6px 2px 0;
  font-size: 11px;
  line-height: 16px;
  color: #a9aeb8;
}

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
    color: #07a551;
    background: #f0fdf5;
    border: 1px solid #cdf0dc;
    border-radius: 14px;

    &:active:not(:disabled) {
      background: #e6fbee;
    }

    &:disabled {
      color: #b0b5bf;
      background: #f6f7f9;
      border-color: #eef0f3;
    }
  }
}

.primary-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 48px;
  margin-top: 18px;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #17ce6c 0%, #07a551 100%);
  border: 0;
  border-radius: 14px;
  box-shadow: 0 10px 22px rgba(7, 165, 81, 0.22);

  &:active:not(:disabled) {
    transform: scale(0.99);
  }

  &:disabled {
    opacity: 0.7;
    box-shadow: none;
  }
}

.switch-tip {
  margin: 12px 0 0;
  font-size: 12px;
  color: #a9aeb8;
  text-align: center;

  a {
    color: #ee5b3f;
    cursor: pointer;
  }
}
</style>
