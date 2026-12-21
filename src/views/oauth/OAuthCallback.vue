<template>
  <div class="oauth-callback-page">
    <span class="orb orb-brand"></span>
    <span class="orb orb-warm"></span>

    <div class="callback-card">
      <!-- 换取 token 中 -->
      <template v-if="status === 'loading'">
        <van-loading size="30" color="#ee5b3f"/>
        <p class="callback-title">正在完成登录…</p>
        <p class="callback-sub">请稍候，不要关闭当前页面</p>
      </template>

      <!-- 换票成功，短暂停留后跳转 -->
      <template v-else-if="status === 'success'">
        <van-icon name="passed" class="callback-icon ok"/>
        <p class="callback-title">登录成功</p>
        <p class="callback-sub">正在进入 {{ nickname || "TcTalk" }}</p>
      </template>

      <!-- 失败：给出原因和明确出口 -->
      <template v-else>
        <van-icon name="warning-o" class="callback-icon fail"/>
        <p class="callback-title">登录失败</p>
        <p class="callback-sub">{{ errorMessage }}</p>
        <van-button class="callback-action" type="primary" block round @click="goLogin">
          返回登录页
        </van-button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {Pages} from "@/router/pages.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {useOAuthExchangeTicket} from "@/api/login/oauth_api.ts";

const router = useRouter();
const route = useRoute();
const {setToken, clearToken, loadMemberInfo, resetProfile} = useProfileStore();

const status = ref<"loading" | "success" | "failed">("loading");
const errorMessage = ref("");
const nickname = ref("");

/** 站内相对路径才认，防止被构造成外站跳转 */
const readRedirect = () => {
  const redirect = route.query.redirect;
  if (typeof redirect !== "string") return "";
  return redirect.startsWith("/") && !redirect.startsWith("//") && !redirect.startsWith("/login") ? redirect : "";
};

/** 失败统一回登录页，并带上原因，避免用户不知道发生了什么 */
const goLogin = () => {
  router.replace({name: Pages.login, query: {reason: "oauth_failed"}});
};

/**
 * 后端把授权结果 302 回本页：
 * - 带 error：渠道侧拒绝授权或校验失败，直接展示；
 * - 带 ticket：用它换 token，ticket 一次性且短时效。
 */
const finishLogin = async () => {
  const rawError = route.query.error;
  if (typeof rawError === "string" && rawError) {
    // 后端用 URLEncoder 编码，hash query 解析后 "+" 可能残留，这里还原成空格；
    // 解析器可能已经 decode 过一次，再 decode 失败时直接用原值，避免因为一个百分号白屏
    const normalized = rawError.replace(/\+/g, " ");
    try {
      errorMessage.value = decodeURIComponent(normalized) || "授权失败，请重试";
    } catch {
      errorMessage.value = normalized || "授权失败，请重试";
    }
    status.value = "failed";
    return;
  }

  const ticket = route.query.ticket;
  if (typeof ticket !== "string" || !ticket) {
    errorMessage.value = "授权信息不完整，请重新登录";
    status.value = "failed";
    return;
  }

  try {
    const result = await useOAuthExchangeTicket(ticket);
    if (!result || String(result.code) !== "200" || !result.data?.token) {
      errorMessage.value = result?.message || "登录凭证已失效，请重新登录";
      status.value = "failed";
      return;
    }

    // 与账号密码登录口径一致：先清旧登录态（含上一个账号的资料缓存），再写入新 token
    clearToken();
    resetProfile();
    setToken(result.data.token);
    nickname.value = result.data.nickname || "";
    status.value = "success";
    showToast({message: "登录成功", position: "top"});

    // 会员资料失败不阻断跳转，页面侧会各自兜底
    void loadMemberInfo().catch((error) => console.warn("加载会员信息失败", error));

    const target = readRedirect();
    // 留一点时间让"登录成功"反馈可见，避免闪屏
    window.setTimeout(() => {
      router.replace(target || {name: Pages.recommend});
    }, 600);
  } catch (error: any) {
    errorMessage.value = error?.message || "网络异常，请稍后重试";
    status.value = "failed";
  }
};

onMounted(() => {
  void finishLogin();
});
</script>

<style lang="scss" scoped>
.oauth-callback-page {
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

/* 背景光晕，与登录页保持一致的视觉语言 */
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

.callback-card {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 360px;
  padding: 34px 24px 26px;
  text-align: center;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 22px;
  box-shadow: 0 18px 44px rgba(17, 24, 39, 0.08), 0 2px 6px rgba(17, 24, 39, 0.03);
  backdrop-filter: blur(8px);
}

.callback-icon {
  font-size: 44px;

  &.ok {
    color: #22c55e;
  }

  &.fail {
    color: #f04438;
  }
}

.callback-title {
  margin: 14px 0 0;
  font-size: 17px;
  font-weight: 600;
  color: #1f2329;
}

.callback-sub {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: #9aa0aa;
}

.callback-action {
  margin-top: 20px;
  background: linear-gradient(135deg, #ee5b3f 0%, #d9432c 100%);
  border: 0;
}

/* Vant button 主题色覆盖：与登录按钮保持同一渐变 */
:deep(.van-button--primary) {
  background: linear-gradient(135deg, #ee5b3f 0%, #d9432c 100%);
  border: 0;
}
</style>
