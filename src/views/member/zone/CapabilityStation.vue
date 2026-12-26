<template>
  <div class="capability">
    <HeaderTop go-back="true" head-title="能力加油站" go-back-fallback="/member"/>

    <!-- 我的成长概览：学时/完课/积分都来自 ums_capability_learn_record 与会员积分账户 -->
    <section class="hero">
      <div class="hero__glow"/>
      <div class="hero__text">
        <p class="hero__kicker">我的成长</p>
        <h1 class="hero__title">把想学的能力，一点点补上</h1>
        <p class="hero__desc">课程完课与任务打卡都会发放积分，积分可在积分商城兑换</p>
      </div>
      <div class="hero__stats">
        <button type="button" class="hero__stat" @click="go('/points')">
          <b>{{ summary.learnMinutes }}</b>
          <span>累计学时(分)</span>
        </button>
        <button type="button" class="hero__stat" @click="go('/points')">
          <b>{{ summary.finishedCount }}</b>
          <span>完课数</span>
        </button>
        <button type="button" class="hero__stat" @click="go('/points')">
          <b>{{ summary.points }}</b>
          <span>可用积分</span>
        </button>
      </div>
    </section>

    <van-tabs v-model:active="activeTab" class="tabs" shrink @change="onTabChange">
      <van-tab title="课程" name="course"/>
      <van-tab title="任务" name="task"/>
      <van-tab title="我的学习" name="record"/>
    </van-tabs>

    <van-loading v-if="loading" class="page-loading" size="18">加载中…</van-loading>

    <!-- 课程：分类筛选 + 课程卡（点「开始/继续学习」按 20% 递进上报，完课发积分） -->
    <template v-else-if="activeTab === 'course'">
      <div class="chips">
        <button
            v-for="item in categoryOptions"
            :key="item.value"
            type="button"
            class="chip"
            :class="{'is-active': category === item.value}"
            @click="changeCategory(item.value)"
        >
          {{ item.label }}
        </button>
      </div>

      <section v-if="courses.length" class="course-list">
        <article v-for="course in courses" :key="course.id" class="course">
          <div class="course__cover" :style="{background: coverBg(course.coverTheme)}">
            <span class="course__cover-tag">{{ categoryLabel(course.category) }}</span>
            <b class="course__cover-points">完课 +{{ course.pointsReward || 0 }}</b>
          </div>
          <div class="course__main">
            <p class="course__title">{{ course.title }}</p>
            <p class="course__meta">
              {{ course.lecturer || '同辰讲师' }} · {{ course.lessonCount || 0 }} 课时 ·
              {{ course.durationMin || 0 }} 分钟
            </p>
            <p class="course__intro">{{ course.intro || '暂无简介' }}</p>
            <div class="course__foot">
              <div class="course__progress">
                <span class="course__progress-bar">
                  <i :style="{width: progressOf(course.id) + '%'}"/>
                </span>
                <span class="course__progress-text">
                  {{ progressOf(course.id) }}% · {{ course.learnCount || course.enrollCount || 0 }} 人在学
                </span>
              </div>
              <button
                  type="button"
                  class="course__btn"
                  :class="{'is-done': progressOf(course.id) >= 100}"
                  :disabled="learningId === course.id"
                  @click="onLearn(course)"
              >
                {{ learnButtonText(course.id) }}
              </button>
            </div>
          </div>
        </article>
      </section>
      <p v-else class="empty">该分类下还没有课程，换个分类看看</p>
    </template>

    <!-- 任务：一次性/每日/每周任务，同一周期只能领一次积分 -->
    <template v-else-if="activeTab === 'task'">
      <section v-if="tasks.length" class="task-list">
        <article v-for="task in tasks" :key="task.id" class="task">
          <span class="task__icon" :class="'type-' + task.taskType">
            <van-icon :name="taskIcon(task.taskType)" size="16"/>
          </span>
          <div class="task__main">
            <p class="task__title">{{ task.title }}</p>
            <p class="task__desc">{{ task.description || '完成任务即可领取积分' }}</p>
            <span class="task__cycle">{{ cycleLabel(task.cycle) }}</span>
          </div>
          <button
              type="button"
              class="task__btn"
              :class="{'is-done': task.done}"
              :disabled="task.done || taskLoadingId === task.id"
              @click="onCompleteTask(task)"
          >
            {{ task.done ? '已完成' : `+${task.points}` }}
          </button>
        </article>
      </section>
      <p v-else class="empty">暂时没有可做的任务</p>
    </template>

    <!-- 学习记录：来自 ums_capability_learn_record，进度只增不减 -->
    <template v-else>
      <section v-if="records.length" class="record-list">
        <article v-for="record in records" :key="record.id" class="record">
          <div class="record__head">
            <p class="record__title">{{ record.courseTitle || '课程已删除' }}</p>
            <span class="record__state" :class="{'is-finished': record.finished === 1}">
              {{ record.finished === 1 ? '已完课' : '学习中' }}
            </span>
          </div>
          <div class="record__bar"><i :style="{width: (record.progress || 0) + '%'}"/></div>
          <p class="record__meta">
            进度 {{ record.progress || 0 }}% · 累计 {{ Math.round((record.learnSeconds || 0) / 60) }} 分钟 ·
            {{ record.lastLearnTime || '' }}
          </p>
        </article>
      </section>
      <p v-else class="empty">还没有学习记录，先去挑一门课</p>
    </template>

    <p class="foot-note">
      学时按实际上报累计；课程进度只增不减，完课积分每门课只发一次。
    </p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  zoneCapabilityCompleteTask,
  zoneCapabilityHome,
  zoneCapabilityLearn,
  zoneCapabilityRecords,
  type ZoneCapabilitySummary,
  type ZoneCourse,
  type ZoneLearnRecord,
  type ZoneTask,
} from "@/api/member/member_zone_api.ts";

/** 课程分类：与后台维护的 category 编码一一对应 */
const categoryOptions = [
  {label: "全部", value: ""},
  {label: "沟通表达", value: "communication"},
  {label: "情绪管理", value: "emotion"},
  {label: "职场进阶", value: "career"},
  {label: "亲子教育", value: "parenting"},
  {label: "健康生活", value: "health"},
];

/** 分类中文名，列表里用文字而不是色块表达分类，避免与封面色混淆 */
const CATEGORY_LABEL: Record<string, string> = {
  communication: "沟通表达",
  emotion: "情绪管理",
  career: "职场进阶",
  parenting: "亲子教育",
  health: "健康生活",
};

/** 封面色：后台只存主题名，渐变在前端拼，换肤时不用改数据 */
const COVER_BG: Record<string, string> = {
  blue: "linear-gradient(135deg,#7fb2f0,#3a7bd5)",
  purple: "linear-gradient(135deg,#b39ddb,#7e57c2)",
  teal: "linear-gradient(135deg,#63d2c9,#1f9d94)",
  orange: "linear-gradient(135deg,#ffb347,#ff8a00)",
  green: "linear-gradient(135deg,#6ee7b7,#10b981)",
};

const router = useRouter();
const activeTab = ref("course");
const category = ref("");
const loading = ref(false);
const learningId = ref<string>("");
const taskLoadingId = ref<string>("");

const summary = ref<ZoneCapabilitySummary>({
  courseCount: 0,
  finishedCount: 0,
  learnMinutes: 0,
  taskDoneCount: 0,
  points: 0,
});
const courses = ref<ZoneCourse[]>([]);
const tasks = ref<ZoneTask[]>([]);
const records = ref<ZoneLearnRecord[]>([]);

/** 课程 → 我的进度，课程卡与按钮文案都基于它 */
const progressMap = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {};
  records.value.forEach((record) => {
    map[String(record.courseId)] = Number(record.progress || 0);
  });
  return map;
});

function progressOf(courseId: string | number) {
  return progressMap.value[String(courseId)] || 0;
}

function learnButtonText(courseId: string | number) {
  const progress = progressOf(courseId);
  if (progress >= 100) return "已完成";
  return progress > 0 ? `继续学习 ${progress}%` : "开始学习";
}

function categoryLabel(code?: string) {
  return CATEGORY_LABEL[code || ""] || "自我成长";
}

function coverBg(theme?: string) {
  return COVER_BG[theme || "blue"] || COVER_BG.blue;
}

function taskIcon(taskType: number) {
  const map: Record<number, string> = {1: "calendar-o", 2: "records-o", 3: "share-o", 4: "like-o"};
  return map[taskType] || "star-o";
}

function cycleLabel(cycle: number) {
  const map: Record<number, string> = {1: "一次性任务", 2: "每日可做", 3: "每周可做"};
  return map[cycle] || "一次性任务";
}

function go(path: string) {
  router.push(path);
}

/** 拉首页聚合数据：概览 + 课程 + 任务 */
async function loadHome() {
  loading.value = true;
  try {
    const res = await zoneCapabilityHome(category.value || undefined);
    if (String(res.code) !== "200") {
      showToast(res.message || "加载失败");
      return;
    }
    summary.value = res.data.summary || summary.value;
    courses.value = res.data.courses || [];
    tasks.value = res.data.tasks || [];
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    loading.value = false;
  }
}

/** 拉我的学习记录（用于课程进度与「我的学习」tab） */
async function loadRecords() {
  try {
    const res = await zoneCapabilityRecords(1, 50);
    if (String(res.code) === "200") {
      records.value = res.data.items || [];
    }
  } catch (e) {
    // 记录拉不到不影响课程浏览，静默失败即可
  }
}

function changeCategory(value: string) {
  if (category.value === value) return;
  category.value = value;
  loadHome();
}

function onTabChange() {
  if (activeTab.value === "record") {
    loadRecords();
  }
}

/**
 * 上报学习：每次点击推进 20%，学时按 10 分钟计。
 * 后端保证进度只增不减、完课积分只发一次，所以这里直接按当前进度 +20 上报。
 */
async function onLearn(course: ZoneCourse) {
  if (progressOf(course.id) >= 100) {
    showToast("这门课已经学完了");
    return;
  }
  learningId.value = String(course.id);
  try {
    const next = Math.min(100, progressOf(course.id) + 20);
    const res = await zoneCapabilityLearn(course.id, next, 600);
    if (String(res.code) !== "200") {
      showToast(res.message || "上报失败");
      return;
    }
    const awarded = Number(res.data.awardedPoints || 0);
    summary.value = res.data.summary || summary.value;
    showToast(awarded > 0 ? `完课啦，+${awarded} 积分` : `进度已记录：${next}%`);
    await loadRecords();
    await loadHome();
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    learningId.value = "";
  }
}

/** 完成任务打卡：同一周期重复点击会被后端拒绝，这里按返回文案提示 */
async function onCompleteTask(task: ZoneTask) {
  if (task.done) return;
  taskLoadingId.value = String(task.id);
  try {
    const res = await zoneCapabilityCompleteTask(task.id);
    if (String(res.code) !== "200") {
      showToast(res.message || "打卡失败");
      return;
    }
    tasks.value = res.data.tasks || tasks.value;
    summary.value = res.data.summary || summary.value;
    showToast(`打卡成功，+${res.data.awardedPoints || 0} 积分`);
  } catch (e: any) {
    showToast(e?.message || "网络异常，请稍后再试");
  } finally {
    taskLoadingId.value = "";
  }
}

onMounted(async () => {
  await loadHome();
  await loadRecords();
});
</script>

<style lang="scss" scoped>
/* 说明：本项目 1rem = 16px（无 rem 基准脚本），因此这里统一用 px，
   按移动端可读性取值：标题 15~17px、正文 13px、辅助 11~12px。 */
.capability {
  min-height: 100vh;
  padding: 0 0 24px;
  background: #f5f7fa;
}

/* 顶部概览卡 */
.hero {
  position: relative;
  margin: 12px 12px 0;
  padding: 18px 16px 16px;
  border-radius: 16px;
  overflow: hidden;
  background: linear-gradient(148deg, #3f7fe0 0%, #4f8ef7 52%, #74b0ff 100%);
  box-shadow: 0 8px 20px rgba(58, 123, 213, 0.22);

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
    color: rgba(255, 255, 255, 0.85);
  }

  &__title {
    margin: 6px 0 0;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.4;
    color: #fff;
  }

  &__desc {
    margin: 8px 0 0;
    font-size: 13px;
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

    &:active {
      background: rgba(255, 255, 255, 0.3);
    }
  }
}

.tabs {
  margin-top: 10px;
  background: #fff;

  :deep(.van-tabs__nav) {
    background: #fff;
  }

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
    background: #3f7fe0;
  }
}

.page-loading {
  padding: 36px 0;
  text-align: center;
  font-size: 13px;
  color: #8b929e;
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
    background: linear-gradient(135deg, #4f8ef7, #3f7fe0);
    color: #fff;
    font-weight: 600;
    box-shadow: 0 4px 10px rgba(63, 127, 224, 0.28);
  }
}

.course-list,
.task-list,
.record-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 4px 12px 0;
}

/* 课程卡：左封面 + 右侧信息，标题与按钮是主要视觉锚点 */
.course {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 8px rgba(17, 35, 60, 0.05);

  &__cover {
    position: relative;
    flex: 0 0 84px;
    height: 104px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 8px;
    color: #fff;
    overflow: hidden;
    box-shadow: 0 6px 14px rgba(31, 35, 41, 0.16);
  }

  &__cover-tag {
    align-self: flex-start;
    padding: 2px 6px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.28);
    font-size: 10px;
    font-weight: 600;
  }

  &__cover-points {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.3px;
  }

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.45;
    color: #1f2329;
  }

  &__meta {
    margin: 5px 0 0;
    font-size: 12px;
    color: #8b929e;
  }

  &__intro {
    margin: 6px 0 0;
    font-size: 13px;
    line-height: 1.6;
    color: #4e5461;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__foot {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    margin-top: auto;
    padding-top: 10px;
  }

  &__progress {
    flex: 1;
    min-width: 0;
  }

  &__progress-bar {
    display: block;
    height: 5px;
    border-radius: 999px;
    background: #eef1f6;
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #8fbcf5, #3f7fe0);
    }
  }

  &__progress-text {
    display: block;
    margin-top: 5px;
    font-size: 11px;
    color: #8b929e;
  }

  &__btn {
    flex: 0 0 auto;
    padding: 8px 16px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.28);

    &.is-done {
      background: #f2f3f5;
      color: #9aa0aa;
      box-shadow: none;
    }

    &:disabled {
      opacity: 0.6;
    }
  }
}

.task {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 12px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 8px rgba(17, 35, 60, 0.05);

  &__icon {
    flex: 0 0 34px;
    height: 34px;
    border-radius: 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 16px;

    &.type-1 {
      background: linear-gradient(135deg, #ffc266, #ff8a00);
    }

    &.type-2 {
      background: linear-gradient(135deg, #8fbcf5, #3f7fe0);
    }

    &.type-3 {
      background: linear-gradient(135deg, #c3aef0, #7e57c2);
    }

    &.type-4 {
      background: linear-gradient(135deg, #7ee8bf, #10b981);
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #1f2329;
  }

  &__desc {
    margin: 5px 0 0;
    font-size: 13px;
    line-height: 1.55;
    color: #6b7280;
  }

  &__cycle {
    display: inline-block;
    margin-top: 7px;
    padding: 2px 8px;
    border-radius: 6px;
    background: #f5f7fa;
    font-size: 11px;
    color: #8b929e;
  }

  &__btn {
    flex: 0 0 auto;
    min-width: 68px;
    padding: 8px 10px;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(238, 91, 63, 0.26);

    &.is-done {
      background: #f2f3f5;
      color: #9aa0aa;
      box-shadow: none;
    }
  }
}

.record {
  padding: 14px 12px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 8px rgba(17, 35, 60, 0.05);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #1f2329;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__state {
    flex: 0 0 auto;
    padding: 3px 8px;
    border-radius: 6px;
    background: #f5f7fa;
    font-size: 11px;
    color: #8b929e;

    &.is-finished {
      background: rgba(18, 183, 106, 0.12);
      color: #0e9f5d;
      font-weight: 600;
    }
  }

  &__bar {
    margin-top: 10px;
    height: 5px;
    border-radius: 999px;
    background: #eef1f6;
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #8fbcf5, #3f7fe0);
    }
  }

  &__meta {
    margin: 8px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: #8b929e;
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
