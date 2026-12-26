<template>
  <div class="member-card">
    <HeaderTop head-title="名片" go-back="true" go-back-fallback="/member"></HeaderTop>

    <section v-if="loading" class="card card--state">
      <van-loading size="22">名片加载中…</van-loading>
    </section>

    <section v-else-if="!member" class="card card--state">
      <van-icon name="warning-o" size="28" color="#c8c9cc"/>
      <p class="state__text">{{ errorText || '名片不存在或已注销' }}</p>
      <van-button v-if="needLogin" size="small" round type="primary" @click="goLogin">去登录</van-button>
      <van-button v-else size="small" round type="primary" @click="load">重新加载</van-button>
    </section>

    <template v-else>
      <section class="card">
        <div class="card__avatar">
          <van-image :src="member.avatarUrl" round width="72" height="72"/>
        </div>
        <h2 class="card__nick">{{ member.nickname || member.username }}</h2>
        <p class="card__sig">{{ member.personalizedSignature || '这个人很神秘，什么都没写' }}</p>
        <p class="card__uid">UID {{ member.uid || member.id }}</p>

        <ul class="card__stats">
          <li><b>{{ stats?.attendCount || 0 }}</b><span>关注</span></li>
          <li><b>{{ stats?.fansCount || 0 }}</b><span>粉丝</span></li>
          <li><b>{{ stats?.praisedCount || 0 }}</b><span>获赞</span></li>
          <li><b>{{ stats?.worksCount || 0 }}</b><span>作品</span></li>
        </ul>

        <van-button
            v-if="!isSelf"
            class="card__follow"
            :type="followed ? 'default' : 'primary'"
            round
            block
            :loading="followLoading"
            @click="toggleFollow"
        >
          {{ followed ? '已关注' : '关注 TA' }}
        </van-button>
      </section>

      <p class="card__tip">扫码即可看到这张名片，分享给你的朋友吧</p>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * 会员二维码名片落地页。
 *
 * 二维码内容由后端 talk.member.indexPre + memberId 拼成（.../#/member/card/{id}），
 * 扫码后必须有一个真实可打开的页面，否则名片等于一张死链。
 */
import {onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useAddMemberFollowed, useDeleteMemberFollowed, useIsMemberFollowed, useMemberById, useMemberStatisticsInfoById} from "@/api/member/member_api.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import type {UmsMember} from "@/models/member.ts";
import {showToast} from "vant";

const route = useRoute();
const router = useRouter();
const profileStore = useProfileStore();

const memberId = String(route.params.memberId || "");
const member = ref<UmsMember | null>(null);
const stats = ref<any>(null);
const loading = ref(true);
const errorText = ref("");
const followed = ref(false);
const followLoading = ref(false);
const isSelf = ref(false);
const needLogin = ref(false);

/** 未登录扫码时直接引导登录，不要让用户以为"名片坏了" */
const goLogin = () => {
  router.push({name: 'login', query: {redirect: route.fullPath}});
};

/**
 * 给请求加超时兜底：网关/代理在未登录等异常路径上偶尔不返回，
 * 没有兜底时页面会永远停在"加载中"，用户只会认为名片坏了。
 */
const withTimeout = (promise: Promise<any>, ms = 8000) =>
    Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
    ]);

const load = async () => {
  loading.value = true;
  errorText.value = "";
  needLogin.value = false;
  try {
    const res: any = await withTimeout(useMemberById(memberId, {skipAuthRedirect: true}));
    member.value = res?.data || null;
    if (!member.value) {
      errorText.value = "名片不存在或已注销";
      return;
    }
    isSelf.value = String(profileStore.memberInfo?.id || "") === memberId;
    // 统计与关注态都需要登录态：未登录时直接跳过，避免 401 把访客甩到登录页
    if (profileStore.token) {
      useMemberStatisticsInfoById(memberId)
          .then((r) => (stats.value = r?.data ?? null))
          .catch(() => {});
      if (!isSelf.value) {
        useIsMemberFollowed(memberId)
            .then((r) => (followed.value = !!r?.data))
            .catch(() => {});
      }
    }
  } catch (e: any) {
    if (e?.response?.status === 401) {
      needLogin.value = true;
      errorText.value = "登录后查看 TA 的名片";
    } else {
      errorText.value = "名片加载失败";
    }
  } finally {
    loading.value = false;
  }
};

const toggleFollow = async () => {
  if (followLoading.value) return;
  followLoading.value = true;
  try {
    if (followed.value) {
      await useDeleteMemberFollowed(memberId);
      followed.value = false;
      showToast("已取消关注");
    } else {
      await useAddMemberFollowed(memberId);
      followed.value = true;
      showToast("已关注");
    }
  } catch (e) {
    showToast("操作失败，请稍后再试");
  } finally {
    followLoading.value = false;
  }
};

onMounted(load);
</script>

<style lang="scss" scoped>
.member-card {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow-y: auto;
  padding: 0.6rem 0.16rem 1.2rem;
  background: linear-gradient(180deg, #eef3ff 0%, #f5f6f8 34%, #f5f6f8 100%);
}

.card {
  background: #fff;
  border-radius: 0.16rem;
  padding: 0.28rem 0.2rem 0.22rem;
  box-shadow: 0 4px 16px rgba(31, 45, 61, 0.06);
  text-align: center;

  &--state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.12rem;
    min-height: 2rem;
    padding: 0.5rem 0.2rem;
  }

  &__avatar {
    display: flex;
    justify-content: center;
    margin-bottom: 0.12rem;
  }

  &__nick {
    margin: 0;
    font-size: 0.2rem;
    font-weight: 600;
    color: #1f2d3d;
  }

  &__sig {
    margin: 0.08rem 0 0;
    font-size: 0.13rem;
    color: #7a8699;
    line-height: 1.5;
    min-height: 0.36rem;
  }

  &__uid {
    margin: 0.06rem 0 0;
    font-size: 0.12rem;
    color: #a8b1c0;
  }

  &__stats {
    display: flex;
    margin: 0.2rem 0 0;
    padding: 0.14rem 0;
    list-style: none;
    border-top: 1px solid #f0f2f5;
    border-bottom: 1px solid #f0f2f5;

    li {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 0.04rem;

      b {
        font-size: 0.17rem;
        color: #1f2d3d;
      }

      span {
        font-size: 0.12rem;
        color: #98a2b3;
      }
    }
  }

  &__follow {
    margin-top: 0.2rem;
    height: 0.42rem;
  }
}

.card__tip {
  margin: 0.16rem 0 0;
  text-align: center;
  font-size: 0.12rem;
  color: #98a2b3;
}

.state__text {
  margin: 0;
  font-size: 0.14rem;
  color: #7a8699;
}
</style>
