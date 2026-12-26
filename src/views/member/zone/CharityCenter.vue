<template>
  <div class="charity">
    <HeaderTop go-back="true" head-title="同辰公益" go-back-fallback="/member"/>

    <!-- 公益概览：参与场次 / 志愿时长 / 助力金额，数据来自报名表与助力流水 -->
    <section class="hero">
      <div class="hero__glow"/>
      <div class="hero__text">
        <p class="hero__kicker">同辰公益</p>
        <h1 class="hero__title">把时间与积分，给到真正需要的地方</h1>
        <p class="hero__desc">积分助力 100 积分 = 1 元，全部计入项目筹款进度</p>
      </div>
      <div class="hero__stats">
        <div class="hero__stat">
          <b>{{ summary.joinCount }}</b>
          <span>参与活动</span>
        </div>
        <div class="hero__stat">
          <b>{{ formatHours(summary.volunteerHours) }}</b>
          <span>志愿时长(小时)</span>
        </div>
        <div class="hero__stat" @click="go('/points')">
          <b>{{ formatMoney(summary.donateAmount) }}</b>
          <span>我的助力(元)</span>
        </div>
      </div>
    </section>

    <van-tabs v-model:active="activeTab" class="tabs" shrink>
      <van-tab title="公益项目" name="project"/>
      <van-tab title="志愿活动" name="activity"/>
      <van-tab title="我的报名" name="mine"/>
    </van-tabs>

    <van-loading v-if="loading" class="page-loading" size="18">加载中…</van-loading>

    <!-- 公益项目：筹款进度实时来自后台回写，助力用积分 -->
    <template v-else-if="activeTab === 'project'">
      <section v-if="projects.length" class="project-list">
        <article v-for="project in projects" :key="project.id" class="project">
          <div class="project__head">
            <p class="project__name">{{ project.name }}</p>
            <span class="project__tag">{{ categoryLabel(project.category) }}</span>
          </div>
          <p class="project__intro">{{ project.intro || '项目详情请咨询社区中心工作人员' }}</p>
          <div class="project__bar">
            <i :style="{width: percentOf(project) + '%'}"/>
          </div>
          <div class="project__amount">
            <span class="project__raised">￥{{ formatMoney(project.raisedAmount) }}</span>
            <span class="project__goal">目标 ￥{{ formatMoney(project.goalAmount) }} · {{ percentOf(project) }}%</span>
          </div>
          <div class="project__foot">
            <span class="project__donor">{{ project.donorCount || 0 }} 人次已支持</span>
            <button type="button" class="project__btn" @click="openDonate(project)">积分助力</button>
          </div>
        </article>
      </section>
      <p v-else class="empty">暂时没有进行中的项目</p>
    </template>

    <!-- 志愿活动：报名进待审核，审核通过后按时到场签到累计时长 -->
    <template v-else-if="activeTab === 'activity'">
      <section v-if="activities.length" class="activity-list">
        <article v-for="activity in activities" :key="activity.id" class="activity">
          <div class="activity__head">
            <p class="activity__title">{{ activity.title }}</p>
            <span class="activity__state">{{ signupStateOf(activity.id) }}</span>
          </div>
          <p class="activity__meta">
            <van-icon name="clock-o" size="13"/>&nbsp;{{ formatTime(activity.startTime) }}
          </p>
          <p class="activity__meta">
            <van-icon name="location-o" size="13"/>&nbsp;{{ activity.address || '地点待通知' }}
          </p>
          <p class="activity__meta">
            <van-icon name="friends-o" size="13"/>&nbsp;
            {{ activity.joinedCount || 0 }}/{{ activity.quota || '不限' }} 人 ·
            {{ formatHours(activity.volunteerHours) }} 小时志愿时长
          </p>
          <div class="activity__foot">
            <span class="activity__project">{{ activity.projectName || '同辰公益' }}</span>
            <button
                type="button"
                class="activity__btn"
                :disabled="!!signupOf(activity.id) || signingId === activity.id"
                @click="onSignup(activity)"
            >
              {{ signupOf(activity.id) ? '已报名' : '立即报名' }}
            </button>
          </div>
        </article>
      </section>
      <p v-else class="empty">暂时没有招募中的活动</p>
    </template>

    <!-- 我的报名：审核状态与签到结果都以后端为准 -->
    <template v-else>
      <section v-if="mySignups.length" class="signup-list">
        <article v-for="signup in mySignups" :key="signup.id" class="signup">
          <div class="signup__head">
            <p class="signup__title">{{ signup.activityTitle || '活动已结束' }}</p>
            <span class="signup__audit" :class="auditClass(signup.auditStatus)">
              {{ auditLabel(signup.auditStatus) }}
            </span>
          </div>
          <p class="signup__meta">
            报名时间 {{ signup.createTime || '-' }} ·
            {{ signup.checkinStatus === 1 ? `已签到 ${formatHours(signup.volunteerHours)} 小时` : '未签到' }}
          </p>
          <p v-if="signup.remark" class="signup__remark">备注：{{ signup.remark }}</p>
          <div v-if="signup.auditStatus === 0" class="signup__foot">
            <button type="button" class="signup__cancel" @click="onCancelSignup(signup)">取消报名</button>
          </div>
        </article>
      </section>
      <p v-else class="empty">还没有报名记录，去「志愿活动」看看</p>
    </template>

    <!-- 助力积分档位：固定 100/500/1000，避免用户手输出现非整数金额 -->
    <van-action-sheet
        v-model:show="donateVisible"
        :actions="donateActions"
        cancel-text="取消"
        :description="donateTitle"
        close-on-click-action
        @select="onSelectDonate"
    />

    <p class="foot-note">
      积分助力会把积分折算成金额累加到项目筹款进度；报名审核、签到核销由社区工作人员在后台处理。
    </p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {showConfirmDialog, showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  zoneWelfareCancelSignup,
  zoneWelfareDonate,
  zoneWelfareHome,
  zoneWelfareSignup,
  type ZoneWelfareActivity,
  type ZoneWelfareProject,
  type ZoneWelfareSignup,
  type ZoneWelfareSummary,
} from "@/api/member/member_zone_api.ts";

const CATEGORY_LABEL: Record<string, string> = {
  education: "助学",
  elderly: "助老",
  environment: "环保",
  community: "社区共建",
  emergency: "应急救助",
};

const router = useRouter();
const activeTab = ref("project");
const loading = ref(false);
const signingId = ref<string>("");
const mySignups = ref<ZoneWelfareSignup[]>([]);
const projects = ref<ZoneWelfareProject[]>([]);
const activities = ref<ZoneWelfareActivity[]>([]);
const summary = reactive<ZoneWelfareSummary>({
  joinCount: 0,
  volunteerHours: 0,
  donatePoints: 0,
  donateAmount: 0,
  points: 0,
});

const donateVisible = ref(false);
const donateTarget = ref<ZoneWelfareProject | null>(null);
const donateTitle = computed(() =>
    donateTarget.value ? `为「${donateTarget.value.name}」助力` : "选择助力积分");

/** 助力档位：100 积分 = 1 元，档位文案直接写清折算金额 */
const donateActions = [
  {name: "助力 100 积分（1 元）", points: 100},
  {name: "助力 500 积分（5 元）", points: 500},
  {name: "助力 1000 积分（10 元）", points: 1000},
];

function categoryLabel(code?: string) {
  return CATEGORY_LABEL[code || ""] || "公益";
}

function formatMoney(value?: number) {
  const num = Number(value || 0);
  return num.toLocaleString("zh-CN", {minimumFractionDigits: 0, maximumFractionDigits: 2});
}

function formatHours(value?: number) {
  const num = Number(value || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function formatTime(value?: string) {
  if (!value) return "时间待定";
  // 后端下发 yyyy-MM-dd HH:mm:ss，移动端只展示到分钟
  return value.slice(0, 16);
}

function percentOf(project: ZoneWelfareProject) {
  const goal = Number(project.goalAmount || 0);
  const raised = Number(project.raisedAmount || 0);
  if (goal <= 0) return 0;
  return Math.min(100, Math.round((raised / goal) * 100));
}

function signupOf(activityId: string | number) {
  return mySignups.value.find((item) => String(item.activityId) === String(activityId));
}

function signupStateOf(activityId: string | number) {
  const signup = signupOf(activityId);
  if (!signup) return "招募中";
  return signup.auditStatus === 1 ? "已通过" : signup.auditStatus === 2 ? "未通过" : "待审核";
}

function auditLabel(status: number) {
  const map: Record<number, string> = {0: "待审核", 1: "已通过", 2: "已拒绝"};
  return map[status] || "待审核";
}

function auditClass(status: number) {
  return status === 1 ? "is-pass" : status === 2 ? "is-reject" : "is-pending";
}

function go(path: string) {
  router.push(path);
}

async function loadHome() {
  loading.value = true;
  try {
    const res = await zoneWelfareHome();
    if (String(res.code) !== "200") {
      showToast(res.message || "加载失败");
      return;
    }
    const data = res.data;
    Object.assign(summary, data.summary || {});
    projects.value = data.projects || [];
    activities.value = data.activities || [];
    mySignups.value = data.mySignups || [];
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    loading.value = false;
  }
}

/** 报名：手机号留空由后端取会员资料里的手机号 */
async function onSignup(activity: ZoneWelfareActivity) {
  if (signupOf(activity.id)) return;
  signingId.value = String(activity.id);
  try {
    const res = await zoneWelfareSignup(activity.id);
    if (String(res.code) !== "200") {
      showToast(res.message || "报名失败");
      return;
    }
    showToast("报名已提交，等待工作人员审核");
    await loadHome();
    activeTab.value = "mine";
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    signingId.value = "";
  }
}

async function onCancelSignup(signup: ZoneWelfareSignup) {
  try {
    await showConfirmDialog({
      title: "取消报名",
      message: "取消后需要重新报名并再次等待审核，确定取消吗？",
    });
  } catch {
    return;
  }
  try {
    const res = await zoneWelfareCancelSignup(signup.activityId);
    if (String(res.code) !== "200") {
      showToast(res.message || "取消失败");
      return;
    }
    showToast("已取消报名");
    await loadHome();
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  }
}

function openDonate(project: ZoneWelfareProject) {
  donateTarget.value = project;
  donateVisible.value = true;
}

async function onSelectDonate(action: { points: number }) {
  const project = donateTarget.value;
  if (!project) return;
  try {
    const res = await zoneWelfareDonate(project.id, action.points);
    if (String(res.code) !== "200") {
      showToast(res.message || "助力失败");
      return;
    }
    showToast(`助力成功，项目已筹 ￥${formatMoney(res.data.project.raisedAmount)}`);
    Object.assign(summary, res.data.summary || summary);
    await loadHome();
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    donateVisible.value = false;
    donateTarget.value = null;
  }
}

onMounted(loadHome);
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，故统一用 px：标题 15~17px、正文 13px、辅助 11~12px */
.charity {
  min-height: 100vh;
  padding: 0 0 24px;
  background: #f5f7fa;
}

.hero {
  position: relative;
  margin: 12px 12px 0;
  padding: 18px 16px 16px;
  border-radius: 16px;
  overflow: hidden;
  background: linear-gradient(148deg, #0fa968 0%, #12b76a 52%, #4fd39a 100%);
  box-shadow: 0 8px 20px rgba(18, 183, 106, 0.22);

  &::after {
    content: "";
    position: absolute;
    left: -35%;
    bottom: -70%;
    width: 170%;
    height: 130%;
    background: radial-gradient(closest-side, rgba(255, 255, 255, 0.16), transparent);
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

.tabs {
  margin-top: 10px;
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
    background: #12b76a;
  }
}

.page-loading {
  padding: 36px 0;
  text-align: center;
  font-size: 13px;
  color: #8b929e;
}

.project-list,
.activity-list,
.signup-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 0;
}

/* 项目卡：标题 → 简介 → 进度 → 金额/人次 → 助力按钮，自上而下的阅读顺序 */
.project {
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

  &__name {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.45;
    color: #1f2329;
  }

  &__tag {
    flex: 0 0 auto;
    padding: 3px 8px;
    border-radius: 6px;
    background: rgba(18, 183, 106, 0.12);
    font-size: 11px;
    font-weight: 600;
    color: #0e9f5d;
  }

  &__intro {
    margin: 8px 0 0;
    font-size: 13px;
    line-height: 1.65;
    color: #4e5461;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__bar {
    margin-top: 12px;
    height: 6px;
    border-radius: 999px;
    background: #edf2ef;
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #4fd39a, #12b76a);
    }
  }

  &__amount {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
  }

  &__raised {
    font-size: 19px;
    font-weight: 700;
    color: #0e9f5d;
    letter-spacing: 0.2px;
  }

  &__goal {
    font-size: 12px;
    color: #8b929e;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 12px;
  }

  &__donor {
    font-size: 12px;
    color: #8b929e;
  }

  &__btn {
    padding: 8px 18px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #22c980, #0fa968);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(18, 183, 106, 0.26);
  }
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

  &__state {
    flex: 0 0 auto;
    padding: 3px 8px;
    border-radius: 6px;
    background: #fff5f1;
    font-size: 11px;
    font-weight: 600;
    color: #ee5b3f;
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

  &__project {
    font-size: 12px;
    color: #8b929e;
  }

  &__btn {
    padding: 8px 18px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.24);

    &:disabled {
      background: #f2f3f5;
      color: #9aa0aa;
      box-shadow: none;
    }
  }
}

.signup {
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

  &__audit {
    flex: 0 0 auto;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;

    &.is-pending {
      background: rgba(247, 144, 9, 0.14);
      color: #d97706;
    }

    &.is-pass {
      background: rgba(18, 183, 106, 0.14);
      color: #0e9f5d;
    }

    &.is-reject {
      background: rgba(240, 68, 56, 0.14);
      color: #d92d20;
    }
  }

  &__meta {
    margin: 9px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: #6b7280;
  }

  &__remark {
    margin: 6px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: #9aa0aa;
  }

  &__foot {
    margin-top: 12px;
    text-align: right;
  }

  &__cancel {
    padding: 7px 16px;
    border: 1px solid #e6e8ec;
    border-radius: 999px;
    background: #fff;
    font-size: 12px;
    color: #4e5461;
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

.foot-note {
  margin: 14px 16px 0;
  font-size: 11px;
  line-height: 1.7;
  color: #a0a6b1;
  text-align: center;
}
</style>
