<template>
  <div class="community">
    <HeaderTop go-back="true" head-title="社区中心" go-back-fallback="/member"/>

    <!-- 概览：网点/活动/动态数量都来自后台真实数据 -->
    <section class="hero">
      <div class="hero__glow"/>
      <div class="hero__text">
        <p class="hero__kicker">社区中心</p>
        <h1 class="hero__title">离家最近的同辰空间</h1>
        <p class="hero__desc">报名中心活动、看看邻居们在聊什么</p>
      </div>
      <div class="hero__stats">
        <div class="hero__stat">
          <b>{{ centers.length }}</b>
          <span>营业网点</span>
        </div>
        <div class="hero__stat">
          <b>{{ activities.length }}</b>
          <span>开放活动</span>
        </div>
        <div class="hero__stat">
          <b>{{ posts.length }}</b>
          <span>社区动态</span>
        </div>
      </div>
    </section>

    <!-- 网点筛选：选中网点后活动与动态一起过滤，避免两个列表口径不一致 -->
    <div class="chips">
      <button
          type="button"
          class="chip"
          :class="{'is-active': !currentCenterId}"
          @click="changeCenter('')"
      >
        全部
      </button>
      <button
          v-for="center in centers"
          :key="center.id"
          type="button"
          class="chip"
          :class="{'is-active': String(currentCenterId) === String(center.id)}"
          @click="changeCenter(center.id)"
      >
        {{ center.name }}
      </button>
    </div>

    <van-tabs v-model:active="activeTab" class="tabs" shrink>
      <van-tab title="中心活动" name="activity"/>
      <van-tab title="社区动态" name="post"/>
    </van-tabs>

    <van-loading v-if="loading" class="page-loading" size="18">加载中…</van-loading>

    <!-- 中心活动：名额为 0 表示不限；已报名可取消 -->
    <template v-else-if="activeTab === 'activity'">
      <section v-if="activities.length" class="activity-list">
        <article v-for="activity in activities" :key="activity.id" class="activity">
          <div class="activity__head">
            <p class="activity__title">{{ activity.title }}</p>
            <span class="activity__tag">{{ categoryLabel(activity.category) }}</span>
          </div>
          <p class="activity__meta">
            <van-icon name="shop-o" size="13"/>&nbsp;{{ activity.centerName || '社区中心' }}
          </p>
          <p class="activity__meta">
            <van-icon name="clock-o" size="13"/>&nbsp;{{ formatTime(activity.startTime) }}
          </p>
          <p class="activity__meta">
            <van-icon name="friends-o" size="13"/>&nbsp;
            {{ activity.joinedCount || 0 }}/{{ activity.quota || '不限' }} 人 ·
            {{ activity.lecturer || '社区老师' }} 带场
          </p>
          <div class="activity__foot">
            <span class="activity__state">
              {{ isJoined(activity.id) ? '已报名，记得按时到场' : '名额有限，先到先得' }}
            </span>
            <button
                type="button"
                class="activity__btn"
                :class="{'is-joined': isJoined(activity.id)}"
                :disabled="joiningId === activity.id"
                @click="toggleJoin(activity)"
            >
              {{ isJoined(activity.id) ? '取消报名' : '立即报名' }}
            </button>
          </div>
        </article>
      </section>
      <p v-else class="empty">该网点暂时没有开放的活动</p>
    </template>

    <!-- 社区动态：只展示审核通过且未下架的帖子 -->
    <template v-else>
      <section v-if="posts.length" class="post-list">
        <article v-for="item in posts" :key="item.post.id" class="post">
          <div class="post__head">
            <span class="post__avatar">{{ (item.post.memberName || '同辰')[0] }}</span>
            <div class="post__who">
              <p class="post__name">{{ item.post.memberName || '同辰会员' }}</p>
              <p class="post__meta">
                {{ item.post.centerName || '全站动态' }} · {{ formatTime(item.post.createTime) }}
              </p>
            </div>
          </div>
          <p class="post__content">{{ item.post.content }}</p>
          <div class="post__foot">
            <button
                type="button"
                class="post__like"
                :class="{'is-liked': item.liked}"
                @click="toggleLike(item)"
            >
              <van-icon :name="item.liked ? 'like' : 'like-o'" size="13"/>
              <span>{{ item.post.likeCount || 0 }}</span>
            </button>
            <span class="post__comment">
              <van-icon name="comment-o" size="12"/>
              <span>{{ item.post.commentCount || 0 }}</span>
            </span>
          </div>
        </article>
      </section>
      <p v-else class="empty">还没有已审核的动态，来发第一条吧</p>
    </template>

    <!-- 发布入口：内容进审核队列，通过后才展示 -->
    <button type="button" class="fab" @click="openPublish">
      <van-icon name="edit" size="16"/>
      <span>发布</span>
    </button>

    <van-popup v-model:show="publishVisible" position="bottom" round :style="{padding: '20px 16px'}">
      <h3 class="publish__title">发布社区动态</h3>
      <p class="publish__hint">发布后进入审核队列，审核通过才会展示给其他会员</p>
      <div class="publish__chips">
        <button
            type="button"
            class="chip"
            :class="{'is-active': !publishCenterId}"
            @click="publishCenterId = ''"
        >
          全站动态
        </button>
        <button
            v-for="center in centers"
            :key="center.id"
            type="button"
            class="chip"
            :class="{'is-active': String(publishCenterId) === String(center.id)}"
            @click="publishCenterId = center.id"
        >
          {{ center.name }}
        </button>
      </div>
      <van-field
          v-model="publishContent"
          type="textarea"
          rows="4"
          maxlength="1000"
          show-word-limit
          placeholder="聊聊今天的社区活动、手作技巧或者邻居故事…"
      />
      <button
          type="button"
          class="publish__btn"
          :disabled="publishing"
          @click="submitPublish"
      >
        {{ publishing ? '提交中…' : '提交审核' }}
      </button>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import {showConfirmDialog, showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  zoneCommunityCancelJoin,
  zoneCommunityHome,
  zoneCommunityJoin,
  zoneCommunityLike,
  zoneCommunityPublishPost,
  type ZoneCenter,
  type ZoneCommunityActivity,
  type ZoneCommunityPost,
} from "@/api/member/member_zone_api.ts";

const CATEGORY_LABEL: Record<string, string> = {
  parenting: "亲子",
  health: "健康",
  reading: "阅读",
  handcraft: "手工",
  welfare: "公益",
};

const activeTab = ref("activity");
const loading = ref(false);
const centers = ref<ZoneCenter[]>([]);
const activities = ref<ZoneCommunityActivity[]>([]);
const posts = ref<{ post: ZoneCommunityPost; liked: boolean }[]>([]);
const joinedIds = ref<(string | number)[]>([]);
const currentCenterId = ref<string | number>("");
const joiningId = ref<string>("");

const publishVisible = ref(false);
const publishContent = ref("");
const publishCenterId = ref<string | number>("");
const publishing = ref(false);

function categoryLabel(code?: string) {
  return CATEGORY_LABEL[code || ""] || "活动";
}

function formatTime(value?: string) {
  if (!value) return "时间待定";
  return value.slice(0, 16);
}

function isJoined(activityId: string | number) {
  return joinedIds.value.some((id) => String(id) === String(activityId));
}

async function loadHome() {
  loading.value = true;
  try {
    const res = await zoneCommunityHome(currentCenterId.value || undefined);
    if (String(res.code) !== "200") {
      showToast(res.message || "加载失败");
      return;
    }
    centers.value = res.data.centers || [];
    activities.value = res.data.activities || [];
    posts.value = res.data.posts || [];
    joinedIds.value = res.data.joinedActivityIds || [];
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    loading.value = false;
  }
}

function changeCenter(centerId: string | number) {
  if (String(currentCenterId.value) === String(centerId)) return;
  currentCenterId.value = centerId;
  loadHome();
}

/** 报名 / 取消报名：取消后名额立即回退，其他地方就能报上 */
async function toggleJoin(activity: ZoneCommunityActivity) {
  const joined = isJoined(activity.id);
  if (joined) {
    try {
      await showConfirmDialog({
        title: "取消报名",
        message: "取消后名额会释放给其他会员，确定取消吗？",
      });
    } catch {
      return;
    }
  }
  joiningId.value = String(activity.id);
  try {
    const res = joined
        ? await zoneCommunityCancelJoin(activity.id)
        : await zoneCommunityJoin(activity.id);
    if (String(res.code) !== "200") {
      showToast(res.message || "操作失败");
      return;
    }
    showToast(joined ? "已取消报名" : "报名成功，记得按时到场");
    await loadHome();
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    joiningId.value = "";
  }
}

/** 点赞走服务端唯一键，前端只负责把最新点赞态与计数贴回列表 */
async function toggleLike(item: { post: ZoneCommunityPost; liked: boolean }) {
  try {
    const res = await zoneCommunityLike(item.post.id, !item.liked);
    if (String(res.code) !== "200") {
      showToast(res.message || "操作失败");
      return;
    }
    item.liked = res.data.liked;
    item.post.likeCount = Number(res.data.likeCount || 0);
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  }
}

function openPublish() {
  publishContent.value = "";
  publishCenterId.value = currentCenterId.value || "";
  publishVisible.value = true;
}

async function submitPublish() {
  const content = publishContent.value.trim();
  if (!content) {
    showToast("说点什么再发布吧");
    return;
  }
  publishing.value = true;
  try {
    const res = await zoneCommunityPublishPost(content, publishCenterId.value || undefined);
    if (String(res.code) !== "200") {
      showToast(res.message || "发布失败");
      return;
    }
    showToast(res.data.auditTip || "已提交审核");
    publishVisible.value = false;
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    publishing.value = false;
  }
}

onMounted(loadHome);
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，故统一用 px：标题 15~17px、正文 13px、辅助 11~12px */
.community {
  min-height: 100vh;
  padding: 0 0 28px;
  background: #f5f7fa;
}

.hero {
  position: relative;
  margin: 12px 12px 0;
  padding: 18px 16px 16px;
  border-radius: 16px;
  overflow: hidden;
  background: linear-gradient(148deg, #5a49c4 0%, #6a5acd 52%, #9384ea 100%);
  box-shadow: 0 8px 20px rgba(106, 90, 205, 0.22);

  &::after {
    content: "";
    position: absolute;
    left: -35%;
    bottom: -70%;
    width: 170%;
    height: 130%;
    background: radial-gradient(closest-side, rgba(255, 255, 255, 0.18), transparent);
    pointer-events: none;
  }

  &__glow {
    position: absolute;
    top: -42px;
    right: -30px;
    width: 96px;
    height: 96px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.16);
  }

  &__text {
    position: relative;
    z-index: 1;
  }

  &__kicker {
    margin: 0;
    font-size: 11px;
    letter-spacing: 1px;
    color: rgba(255, 255, 255, 0.86);
  }

  &__title {
    margin: 6px 0 0;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.42;
    color: #fff;
  }

  &__desc {
    margin: 8px 0 0;
    font-size: 12.5px;
    line-height: 1.6;
    color: rgba(255, 255, 255, 0.9);
  }

  &__stats {
    position: relative;
    z-index: 1;
    display: flex;
    gap: 8px;
    margin-top: 14px;
  }

  &__stat {
    flex: 1;
    padding: 10px 4px;
    border: 1px solid rgba(255, 255, 255, 0.24);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.18);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;

    b {
      font-size: 19px;
      font-weight: 700;
      color: #fff;
      line-height: 1.15;
    }

    span {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.9);
    }
  }
}

.chips {
  display: flex;
  gap: 8px;
  padding: 12px 12px 8px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.chip {
  flex: 0 0 auto;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid #e6e8ec;
  background: #fff;
  font-size: 13px;
  color: #4e5461;
  transition: all 0.2s ease;

  &.is-active {
    border-color: transparent;
    background: linear-gradient(135deg, #7c6ce0, #5a49c4);
    color: #fff;
    font-weight: 600;
    box-shadow: 0 4px 10px rgba(106, 90, 205, 0.28);
  }
}

.tabs {
  background: #fff;

  :deep(.van-tab) {
    font-size: 14px;
    color: #6b7280;
  }

  :deep(.van-tab--active) {
    font-weight: 600;
    color: #1f2329;
  }

  :deep(.van-tabs__line) {
    width: 18px;
    height: 3px;
    border-radius: 999px;
    background: #6a5acd;
  }
}

.page-loading {
  padding: 36px 0;
  text-align: center;
  font-size: 13px;
  color: #8b929e;
}

.activity-list,
.post-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 0;
}

.activity {
  padding: 14px 12px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 8px rgba(17, 35, 60, 0.05);

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.45;
    color: #1f2329;
  }

  &__tag {
    flex: 0 0 auto;
    padding: 3px 8px;
    border-radius: 6px;
    background: #f2f0ff;
    font-size: 11px;
    font-weight: 600;
    color: #5a49c4;
  }

  &__meta {
    display: flex;
    align-items: center;
    margin: 9px 0 0;
    font-size: 13px;
    line-height: 1.5;
    color: #6b7280;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #f0f1f4;
  }

  &__state {
    font-size: 12px;
    color: #8b929e;
  }

  &__btn {
    flex: 0 0 auto;
    padding: 8px 18px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #7c6ce0, #5a49c4);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(106, 90, 205, 0.26);

    &.is-joined {
      background: #f5f6f8;
      color: #4e5461;
      box-shadow: none;
    }

    &:disabled {
      opacity: 0.6;
    }
  }
}

/* 动态卡：头像/昵称/时间一行，正文 13px，点赞做成浅底药丸 */
.post {
  padding: 14px 12px 12px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 8px rgba(17, 35, 60, 0.05);

  &__head {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  &__avatar {
    flex: 0 0 34px;
    height: 34px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #9384ea, #5a49c4);
    color: #fff;
    font-size: 14px;
    font-weight: 700;
  }

  &__who {
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: #1f2329;
  }

  &__meta {
    margin: 3px 0 0;
    font-size: 11px;
    color: #9aa0aa;
  }

  &__content {
    margin: 10px 0 0;
    font-size: 13.5px;
    line-height: 1.7;
    color: #3b4250;
    word-break: break-word;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
  }

  &__like {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 12px;
    border: none;
    border-radius: 999px;
    background: #f5f6f8;
    font-size: 12px;
    color: #6b7280;
    transition: all 0.2s ease;

    &.is-liked {
      background: #fff5f1;
      color: #ee5b3f;
      font-weight: 600;
    }
  }

  &__comment {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    color: #9aa0aa;
  }
}

.fab {
  position: fixed;
  right: 14px;
  bottom: 22px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 11px 18px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #7c6ce0, #5a49c4);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 8px 20px rgba(106, 90, 205, 0.34);
  z-index: 9;

  &:active {
    transform: scale(0.97);
  }
}

.publish {
  &__title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: #1f2329;
  }

  &__hint {
    margin: 6px 0 14px;
    font-size: 12px;
    line-height: 1.6;
    color: #9aa0aa;
  }

  &__chips {
    display: flex;
    gap: 8px;
    margin-bottom: 14px;
    overflow-x: auto;
    padding: 0;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__btn {
    width: 100%;
    margin-top: 18px;
    padding: 13px 0;
    border: none;
    border-radius: 12px;
    background: linear-gradient(135deg, #7c6ce0, #5a49c4);
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    box-shadow: 0 6px 16px rgba(106, 90, 205, 0.26);

    &:disabled {
      opacity: 0.6;
    }
  }
}

.empty {
  margin: 12px;
  padding: 32px 16px;
  border-radius: 14px;
  border: 1px dashed #e6e8ec;
  background: #fff;
  text-align: center;
  font-size: 13px;
  color: #9aa0aa;
}
</style>
